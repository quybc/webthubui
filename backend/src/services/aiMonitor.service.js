const { Op } = require("sequelize");
const {
  Order,
  OrderItem,
  Product,
  Discount,
  CustomerMaster,
  ZaloTriggerLog,
  SecurityEvent,
  SystemErrorLog,
  AiApprovalProposal,
  DailyReportLog,
} = require("../models");
const AppError = require("../utils/appError");
const zaloService = require("./zalo.service");
const zaloCampaignService = require("./zaloCampaign.service");
const chatService = require("./chat.service");
const zaloBotService = require("./zaloBot.service");
const { recordSystemError } = require("./errorLog.service");

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const PROPOSAL_TTL_MS = 24 * 60 * 60 * 1000;

const getVnNowParts = (now = new Date()) => {
  const vnDate = new Date(now.getTime() + VN_OFFSET_MS);
  const iso = vnDate.toISOString();
  return {
    date: iso.slice(0, 10),
    time: iso.slice(11, 16),
  };
};

const formatVnd = (amount) => `${Math.round(Number(amount || 0)).toLocaleString("vi-VN")}đ`;

const parseJsonSafe = (raw, fallback = {}) => {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

class AiMonitorService {
  constructor() {
    this._schedulerStarted = false;
    this._isRunningDaily = false;
  }

  async collectDailySnapshot() {
    const now = new Date();
    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const sixHoursAgo = new Date(now.getTime() - 6 * 60 * 60 * 1000);
    const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [
      recentOrders,
      stalePendingCount,
      lowStockProducts,
      outOfStockProducts,
      highStockProducts,
      recentOrderItems,
      dormantCustomerCount,
      recentErrors,
      recentZnsLogs,
      recentSecurityWarnings,
      zaloConfig,
    ] = await Promise.all([
      Order.findAll({
        where: { createdAt: { [Op.gte]: last24h }, deleted_at: null },
        attributes: ["id", "status", "total_amount", "payment_status", "createdAt"],
      }),
      Order.count({
        where: {
          status: "pending",
          deleted_at: null,
          createdAt: { [Op.lt]: sixHoursAgo },
        },
      }),
      Product.findAll({
        where: { is_active: true, stock: { [Op.gt]: 0, [Op.lte]: 3 } },
        attributes: ["id", "name", "stock"],
        order: [["stock", "ASC"]],
        limit: 5,
      }),
      Product.findAll({
        where: { is_active: true, stock: { [Op.lte]: 0 } },
        attributes: ["id", "name", "stock"],
        limit: 20,
      }),
      Product.findAll({
        where: { is_active: true, stock: { [Op.gte]: 15 } },
        attributes: ["id", "name", "stock", "price_retail"],
        order: [["stock", "DESC"]],
        limit: 15,
      }),
      OrderItem.findAll({
        where: { createdAt: { [Op.gte]: fourteenDaysAgo } },
        attributes: ["product_id"],
      }),
      CustomerMaster.count({
        where: {
          is_active: true,
          can_receive_zalo_campaign: true,
          do_not_contact: false,
          last_order_at: { [Op.lt]: thirtyDaysAgo },
        },
      }),
      SystemErrorLog.findAll({
        where: { occurred_at: { [Op.gte]: last24h } },
        order: [["occurred_at", "DESC"]],
        limit: 30,
      }),
      ZaloTriggerLog.findAll({
        where: { createdAt: { [Op.gte]: last24h } },
        attributes: ["id", "status", "error_message"],
      }),
      SecurityEvent.count({
        where: {
          occurred_at: { [Op.gte]: last24h },
          severity: { [Op.in]: ["warning", "critical"] },
        },
      }),
      zaloService.getZaloConfig(),
    ]);

    const soldIds = new Set(recentOrderItems.map((i) => Number(i.product_id)));
    const slowMovingProducts = highStockProducts
      .filter((p) => !soldIds.has(Number(p.id)))
      .slice(0, 5)
      .map((p) => ({ id: p.id, name: p.name, stock: p.stock, price_retail: Number(p.price_retail || 0) }));

    const nonCancelledOrders = recentOrders.filter((o) => o.status !== "cancelled");
    const revenue24h = nonCancelledOrders.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

    const errorBySource = {};
    for (const err of recentErrors) {
      errorBySource[err.source] = (errorBySource[err.source] || 0) + 1;
    }

    const znsStats = {
      total: recentZnsLogs.length,
      sent: recentZnsLogs.filter((l) => ["sent", "delivered"].includes(l.status)).length,
      failed: recentZnsLogs.filter((l) => ["failed", "blocked"].includes(l.status)).length,
      stub: recentZnsLogs.filter((l) => l.status === "stub").length,
    };

    const expiresAtMs = Number(zaloConfig.ZALO_TOKEN_EXPIRES_AT || 0);
    const hasAccessToken = Boolean(zaloConfig.ZALO_ACCESS_TOKEN);
    const hasRefreshToken = Boolean(zaloConfig.ZALO_REFRESH_TOKEN);
    let zaloTokenStatus = "missing";
    let zaloTokenError = null;
    let hoursLeft = null;
    if (hasAccessToken) {
      if (!expiresAtMs) {
        zaloTokenStatus = "unknown_expiry";
      } else {
        hoursLeft = Math.round(((expiresAtMs - Date.now()) / (60 * 60 * 1000)) * 10) / 10;
        if (hoursLeft <= 0) zaloTokenStatus = "expired";
        else if (hoursLeft < 12) zaloTokenStatus = "expiring_soon";
        else zaloTokenStatus = "ok";
      }
      try {
        await zaloService.getTemplates();
      } catch (err) {
        zaloTokenStatus = "invalid";
        zaloTokenError = err?.message || "Access token invalid";
      }
    }

    const latestErrorsList = await SystemErrorLog.findAll({
      where: { occurred_at: { [Op.gte]: last24h } },
      order: [["occurred_at", "DESC"]],
      limit: 30,
    });
    const refreshedErrorBySource = {};
    for (const err of latestErrorsList) {
      refreshedErrorBySource[err.source] = (refreshedErrorBySource[err.source] || 0) + 1;
    }

    return {
      reportDate: getVnNowParts(now).date,
      orders: {
        newCount: recentOrders.length,
        activeCount: nonCancelledOrders.length,
        cancelledCount: recentOrders.length - nonCancelledOrders.length,
        revenue24h,
        stalePendingCount,
      },
      inventory: {
        lowStockProducts: lowStockProducts.map((p) => ({ id: p.id, name: p.name, stock: p.stock })),
        outOfStockProducts: outOfStockProducts.map((p) => ({ id: p.id, name: p.name })),
        slowMovingProducts,
      },
      marketing: {
        dormantCustomerCount,
      },
      system: {
        errorCount24h: latestErrorsList.length,
        errorBySource: refreshedErrorBySource,
        latestErrors: latestErrorsList.slice(0, 5).map((e) => ({
          source: e.source,
          severity: e.severity,
          route: e.route,
          message: String(e.message || "").slice(0, 140),
        })),
        znsStats,
        zaloToken: {
          status: zaloTokenStatus,
          errorMessage: zaloTokenError,
          hoursLeft,
          hasRefreshToken,
          mode: zaloConfig.ZALO_MODE_DEVELOPMENT === "false" ? "production" : "development",
        },
        securityWarnings24h: recentSecurityWarnings,
      },
    };
  }

  buildDeterministicProposals(snapshot) {
    const proposals = [];
    const { zaloToken, znsStats } = snapshot.system;

    if (["expired", "expiring_soon", "invalid"].includes(zaloToken.status) && zaloToken.hasRefreshToken) {
      proposals.push({
        category: "system",
        title: "Làm mới Zalo OA Access Token ngay",
        summary: `Zalo ZNS Token đang ở trạng thái ${zaloToken.status} (${zaloToken.hoursLeft ?? "?"}h còn lại). Duyệt để hệ thống refresh token ngay.`,
        action_type: "system_refresh_zalo_token",
        action_payload: {},
        risk_level: "low",
      });
    }

    if (snapshot.inventory.outOfStockProducts.length > 0) {
      const names = snapshot.inventory.outOfStockProducts
        .slice(0, 3)
        .map((p) => p.name)
        .join(", ");
      proposals.push({
        category: "system",
        title: `Tạm ẩn ${snapshot.inventory.outOfStockProducts.length} sản phẩm đã hết sạch tồn kho`,
        summary: `Các SP đang tồn = 0 (${names}${snapshot.inventory.outOfStockProducts.length > 3 ? "..." : ""}). Duyệt để chuyển trạng thái tạm ẩn.`,
        action_type: "inventory_hide_out_of_stock",
        action_payload: {
          productIds: snapshot.inventory.outOfStockProducts.map((p) => p.id),
        },
        risk_level: "medium",
      });
    }

    if (snapshot.marketing.dormantCustomerCount > 0) {
      const code = `WELCOME${snapshot.reportDate.replace(/-/g, "").slice(4)}`;
      proposals.push({
        category: "marketing",
        title: `Tạo bản nháp Voucher kéo ${snapshot.marketing.dormantCustomerCount} khách >30 ngày chưa mua`,
        summary: `Đề xuất tạo mã nháp ${code} (giảm 20.000đ đơn từ 299.000đ) ở trạng thái DRAFT để bạn kiểm tra lại trong Khuyến mãi trước khi bật.`,
        action_type: "marketing_create_voucher_draft",
        action_payload: {
          code,
          name: `AI Đề xuất - Chăm sóc khách cũ (${snapshot.reportDate})`,
          discount_type: "fixed",
          discount_value: 20000,
          min_order_amount: 299000,
          promotion_type: "coupon",
        },
        risk_level: "low",
      });
    }

    if (snapshot.inventory.slowMovingProducts.length > 0) {
      const topSlow = snapshot.inventory.slowMovingProducts;
      const code = `SALE${snapshot.reportDate.replace(/-/g, "").slice(4)}`;
      proposals.push({
        category: "marketing",
        title: `Tạo bản nháp đẩy tồn cho ${topSlow.length} sản phẩm bán chậm`,
        summary: `SP tồn cao chưa có đơn 14 ngày (${topSlow.map((p) => p.name).slice(0, 2).join(", ")}). Duyệt để tạo chương trình nháp giảm 10% (${code}).`,
        action_type: "marketing_create_voucher_draft",
        action_payload: {
          code,
          name: `AI Đề xuất - Xả tồn nhẹ (${snapshot.reportDate})`,
          discount_type: "percentage",
          discount_value: 10,
          min_order_amount: 0,
          max_discount_amount: 50000,
          promotion_type: "flash_sale",
        },
        risk_level: "low",
      });
    }

    if (znsStats.failed > 0) {
      proposals.push({
        category: "system",
        title: "Chạy kiểm tra Dry-Run luồng ZNS chăm sóc khách",
        summary: `24h qua có ${znsStats.failed} tin ZNS bị lỗi/chặn. Duyệt để xem lại danh sách khách đủ điều kiện nhận ZNS (chỉ preview, không gửi tin thật).`,
        action_type: "marketing_zns_campaign_dry_run",
        action_payload: { limit: 10 },
        risk_level: "low",
      });
    }

    return proposals;
  }

  async generateAiBrief(snapshot) {
    try {
      const cfg = await chatService.getChatbotConfig();
      if (!cfg?.apiKey) {
        return { aiProvider: null, systemNote: "", marketingIdeas: [] };
      }

      // Only pass aggregated metrics & product names — never PII or secrets.
      const safeContext = {
        date: snapshot.reportDate,
        orders: snapshot.orders,
        lowStockNames: snapshot.inventory.lowStockProducts.map((p) => `${p.name} (còn ${p.stock})`),
        slowMovingNames: snapshot.inventory.slowMovingProducts.map((p) => `${p.name} (tồn ${p.stock})`),
        dormantCustomerCount: snapshot.marketing.dormantCustomerCount,
        errorCount24h: snapshot.system.errorCount24h,
        errorBySource: snapshot.system.errorBySource,
        zaloTokenStatus: snapshot.system.zaloToken.status,
      };

      const raw = await chatService.callChatbotAI({
        ...cfg,
        systemInstruction:
          "Bạn là cố vấn chiến lược E-commerce và kỹ thuật cho Shop Thu Bùi (mỹ phẩm & gia dụng). Chỉ trả về JSON hợp lệ theo schema: {\"system_note\":\"...\",\"marketing_ideas\":[{\"title\":\"...\",\"summary\":\"...\"}]}. Tối đa 2 ý tưởng marketing ngắn gọn, thực tế, bằng tiếng Việt.",
        prompt: `Dữ liệu tổng hợp 24h qua:\n${JSON.stringify(safeContext)}\nHãy nhận xét ngắn 1 câu về sức khỏe hệ thống và đề xuất 1-2 ý tưởng nội dung/chiến lược marketing hôm nay.`,
      });

      const cleaned = String(raw || "")
        .trim()
        .replace(/^```json\s*/i, "")
        .replace(/```$/, "")
        .trim();
      const parsed = JSON.parse(cleaned);
      const ideas = Array.isArray(parsed?.marketing_ideas) ? parsed.marketing_ideas.slice(0, 2) : [];
      return {
        aiProvider: cfg.provider,
        systemNote: String(parsed?.system_note || "").slice(0, 300),
        marketingIdeas: ideas
          .filter((i) => i?.title && i?.summary)
          .map((i) => ({
            category: "marketing",
            title: String(i.title).slice(0, 200),
            summary: String(i.summary).slice(0, 600),
            action_type: "marketing_content_idea",
            action_payload: {
              title: String(i.title).slice(0, 200),
              content: String(i.summary).slice(0, 1000),
            },
            risk_level: "low",
          })),
      };
    } catch (err) {
      await recordSystemError({
        source: "chatbot_ai",
        severity: "warning",
        route: "aiMonitor/generateAiBrief",
        method: "INTERNAL",
        message: err?.message || "AI daily brief generation failed",
      });
      return { aiProvider: null, systemNote: "", marketingIdeas: [] };
    }
  }

  formatDailyMessage({ snapshot, proposals, systemNote }) {
    const tokenLabelMap = {
      ok: `Còn hạn (${snapshot.system.zaloToken.hoursLeft}h)`,
      expiring_soon: `Sắp hết hạn (${snapshot.system.zaloToken.hoursLeft}h)`,
      expired: "ĐÃ HẾT HẠN",
      invalid: `KHÔNG HỢP LỆ / HẾT HẠN (${snapshot.system.zaloToken.errorMessage || "Access token invalid"})`,
      missing: "Chưa cấu hình",
      unknown_expiry: "Chưa rõ hạn",
    };
    const errLines = snapshot.system.latestErrors.length
      ? snapshot.system.latestErrors
          .slice(0, 3)
          .map((e) => `  - [${e.source}] ${e.message}`)
          .join("\n")
      : "  - Không có lỗi hệ thống mới";

    const proposalLines = proposals.length
      ? proposals
          .map((p) => `• [#${p.id}] (${p.category === "system" ? "Hệ thống" : "Marketing"}) ${p.title}\n  ${p.summary}`)
          .join("\n")
      : "• Không có đề xuất mới cần duyệt.";

    return [
      `📊 BÁO CÁO NGÀY ${snapshot.reportDate} - SHOP THU BÙI`,
      "━━━━━━━━━━━━━━",
      "1. BÁN HÀNG & KHO (24H)",
      `• Đơn mới: ${snapshot.orders.newCount} | Doanh thu: ${formatVnd(snapshot.orders.revenue24h)}`,
      `• Chờ xác nhận >6h: ${snapshot.orders.stalePendingCount} | Sắp hết hàng (<=3): ${snapshot.inventory.lowStockProducts.length} SP`,
      `• Khách >30 ngày chưa mua: ${snapshot.marketing.dormantCustomerCount} khách`,
      "",
      "2. LỖI HỆ THỐNG & TOKEN",
      `• Lỗi 24h: ${snapshot.system.errorCount24h} | Bảo mật cảnh báo: ${snapshot.system.securityWarnings24h}`,
      `• Zalo ZNS Token: ${tokenLabelMap[snapshot.system.zaloToken.status] || "Chưa rõ"} (${snapshot.system.zaloToken.mode})`,
      `• ZNS 24h: ${snapshot.system.znsStats.sent}/${snapshot.system.znsStats.total} thành công (${snapshot.system.znsStats.failed} lỗi)`,
      errLines,
      ...(systemNote ? ["", `🤖 Nhận định AI: ${systemNote}`] : []),
      "",
      "3. ĐỀ XUẤT CHỜ BẠN DUYỆT",
      proposalLines,
      "",
      proposals.length
        ? "👉 Trả lời Bot: DUYET <mã> (VD: DUYET " + proposals[0].id + ") hoặc TUCHOI <mã>"
        : "✅ Hệ thống ổn định.",
    ].join("\n");
  }

  async generateDailyReportAndProposals({ triggerType = "manual", sendToBot = true } = {}) {
    const snapshot = await this.collectDailySnapshot();
    const baseProposals = this.buildDeterministicProposals(snapshot);
    const aiBrief = await this.generateAiBrief(snapshot);
    const allCandidates = [...baseProposals, ...aiBrief.marketingIdeas].slice(0, 6);

    const expiresAt = new Date(Date.now() + PROPOSAL_TTL_MS);
    const createdProposals = [];
    for (const item of allCandidates) {
      const row = await AiApprovalProposal.create({
        report_date: snapshot.reportDate,
        category: item.category,
        title: item.title,
        summary: item.summary,
        action_type: item.action_type,
        action_payload: JSON.stringify(item.action_payload || {}),
        risk_level: item.risk_level || "low",
        status: "pending",
        expires_at: expiresAt,
      });
      createdProposals.push(row);
    }

    const formattedMessage = this.formatDailyMessage({
      snapshot,
      proposals: createdProposals,
      systemNote: aiBrief.systemNote,
    });

    let deliveryStatus = "generated";
    let deliveryError = null;
    let sentAt = null;

    if (sendToBot) {
      try {
        const sendRes = await zaloBotService.broadcastToAdmins(formattedMessage);
        if (sendRes.skipped) {
          deliveryStatus = "skipped";
          deliveryError = sendRes.reason || "bot_disabled";
        } else if (sendRes.sent > 0) {
          deliveryStatus = "sent";
          sentAt = new Date();
        } else {
          deliveryStatus = "failed";
          deliveryError = JSON.stringify(sendRes.deliveries || []);
        }
      } catch (err) {
        deliveryStatus = "failed";
        deliveryError = err?.message || "Send failed";
      }
    }

    const log = await DailyReportLog.create({
      report_date: snapshot.reportDate,
      trigger_type: triggerType,
      ai_provider: aiBrief.aiProvider,
      summary_text: formattedMessage,
      metrics_snapshot: JSON.stringify(snapshot),
      proposal_ids: JSON.stringify(createdProposals.map((p) => p.id)),
      delivery_status: deliveryStatus,
      delivery_error: deliveryError,
      sent_at: sentAt,
    });

    return { log, proposals: createdProposals, snapshot, formattedMessage };
  }

  async listPendingProposals() {
    await AiApprovalProposal.update(
      { status: "expired" },
      { where: { status: "pending", expires_at: { [Op.lte]: new Date() } } },
    );
    return AiApprovalProposal.findAll({
      where: { status: "pending" },
      order: [["id", "DESC"]],
      limit: 20,
    });
  }

  async executeWhitelistedAction(proposal) {
    const payload = parseJsonSafe(proposal.action_payload, {});

    switch (proposal.action_type) {
      case "system_refresh_zalo_token": {
        const cfg = await zaloService.getZaloConfig();
        cfg.ZALO_TOKEN_EXPIRES_AT = "0";
        const newToken = await zaloService.refreshAccessTokenIfNeeded(cfg);
        if (!newToken) throw new Error("Không làm mới được Zalo Access Token.");
        return { message: "Đã làm mới Zalo OA Access Token thành công." };
      }
      case "inventory_hide_out_of_stock": {
        const ids = Array.isArray(payload.productIds) ? payload.productIds.map(Number).filter(Boolean) : [];
        if (!ids.length) return { message: "Không có sản phẩm nào cần ẩn.", affected: 0 };
        const [affected] = await Product.update(
          { is_active: false },
          { where: { id: ids, stock: { [Op.lte]: 0 } } },
        );
        return { message: `Đã tạm ẩn ${affected} sản phẩm hết hàng.`, affected };
      }
      case "marketing_create_voucher_draft": {
        const baseCode = String(payload.code || `AI${Date.now()}`).toUpperCase().slice(0, 42);
        const exists = await Discount.findOne({ where: { code: baseCode } });
        const finalCode = exists ? `${baseCode}_${proposal.id}` : baseCode;
        const created = await Discount.create({
          code: finalCode,
          name: String(payload.name || proposal.title).slice(0, 255),
          description: proposal.summary.slice(0, 255),
          discount_type: payload.discount_type === "percentage" ? "percentage" : "fixed",
          discount_value: Number(payload.discount_value || 10),
          min_order_amount: Number(payload.min_order_amount || 0),
          max_discount_amount: payload.max_discount_amount ? Number(payload.max_discount_amount) : null,
          promotion_type: ["coupon", "flash_sale", "free_shipping", "bundle", "gift", "auto_discount"].includes(
            payload.promotion_type,
          )
            ? payload.promotion_type
            : "coupon",
          customer_segment: "all",
          target_type: "all_products",
          status: "draft",
        });
        return {
          message: `Đã tạo bản nháp khuyến mãi "${created.code}" (trạng thái DRAFT trong mục Khuyến mãi).`,
          discount_id: created.id,
          code: created.code,
        };
      }
      case "marketing_zns_campaign_dry_run": {
        const preview = await zaloCampaignService.previewRecipients({ limit: Number(payload.limit || 10) });
        return {
          message: `Đã kiểm tra Dry-Run danh sách khách ZNS: ${preview?.total ?? preview?.count ?? 0} khách đủ điều kiện.`,
          preview,
        };
      }
      case "marketing_content_idea": {
        return {
          message: "Đã ghi nhận và lưu ý tưởng nội dung Marketing để bạn sử dụng.",
          idea: payload,
        };
      }
      default:
        throw new AppError(`Hành động "${proposal.action_type}" không nằm trong danh sách trắng.`, 400);
    }
  }

  async approveProposal(id, { source = "web_admin", decidedBy = "admin" } = {}) {
    const proposal = await AiApprovalProposal.findByPk(Number(id));
    if (!proposal) throw new AppError("Không tìm thấy đề xuất.", 404);
    if (proposal.status !== "pending") {
      throw new AppError(`Đề xuất đang ở trạng thái "${proposal.status}", không thể duyệt lại.`, 400);
    }
    if (new Date(proposal.expires_at) <= new Date()) {
      await proposal.update({ status: "expired" });
      throw new AppError("Đề xuất đã hết hạn (quá 24h).", 400);
    }

    await proposal.update({
      status: "approved",
      decision_source: source,
      decided_by: String(decidedBy || source).slice(0, 120),
      decided_at: new Date(),
    });

    try {
      const result = await this.executeWhitelistedAction(proposal);
      await proposal.update({
        status: "executed",
        executed_at: new Date(),
        execution_result: JSON.stringify(result || {}),
      });
      return { proposal, ...result };
    } catch (err) {
      await proposal.update({
        status: "failed",
        execution_result: JSON.stringify({ error: err?.message || "Execution failed" }),
      });
      throw err;
    }
  }

  async rejectProposal(id, { source = "web_admin", decidedBy = "admin" } = {}) {
    const proposal = await AiApprovalProposal.findByPk(Number(id));
    if (!proposal) throw new AppError("Không tìm thấy đề xuất.", 404);
    if (proposal.status !== "pending") {
      throw new AppError(`Đề xuất đang ở trạng thái "${proposal.status}".`, 400);
    }
    await proposal.update({
      status: "rejected",
      decision_source: source,
      decided_by: String(decidedBy || source).slice(0, 120),
      decided_at: new Date(),
    });
    return proposal;
  }

  async getAdminOverview() {
    const [proposals, reports, errors] = await Promise.all([
      AiApprovalProposal.findAll({ order: [["id", "DESC"]], limit: 30 }),
      DailyReportLog.findAll({ order: [["id", "DESC"]], limit: 14 }),
      SystemErrorLog.findAll({ order: [["occurred_at", "DESC"]], limit: 30 }),
    ]);
    return { proposals, reports, errors };
  }

  async checkScheduledDailyReport() {
    if (this._isRunningDaily) return;
    this._isRunningDaily = true;
    try {
      const cfg = await zaloBotService.getConfig({ includeSecrets: false });
      if (!cfg.enabled || !cfg.dailyReportEnabled) return;

      const nowParts = getVnNowParts();
      if (cfg.lastDailyReportDate === nowParts.date) return;
      if (nowParts.time < cfg.dailyReportTime) return;

      await zaloBotService.saveSetting("ZALO_BOT_LAST_DAILY_REPORT_DATE", nowParts.date);
      await this.generateDailyReportAndProposals({ triggerType: "scheduled", sendToBot: true });
    } catch (err) {
      await recordSystemError({
        source: "scheduler",
        severity: "error",
        route: "aiMonitor/checkScheduledDailyReport",
        method: "CRON",
        message: err?.message || "Scheduled daily report failed",
      });
    } finally {
      this._isRunningDaily = false;
    }
  }

  startScheduler() {
    if (this._schedulerStarted) return;
    this._schedulerStarted = true;

    // Poll Zalo Bot updates every 5s when polling mode is active
    setInterval(() => {
      zaloBotService.pollOnce().catch(() => {});
    }, 5000).unref();

    // Check daily report schedule every 60s
    setInterval(() => {
      this.checkScheduledDailyReport().catch(() => {});
    }, 60 * 1000).unref();
  }
}

module.exports = new AiMonitorService();
