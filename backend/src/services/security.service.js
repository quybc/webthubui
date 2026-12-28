const { Op } = require("sequelize");
const AppError = require("../utils/appError");
const { SystemSetting, SecurityEvent, SecurityFinding, SecurityRateLimitState } = require("../models");
const {
  DEFAULT_FINDINGS,
  DEFAULT_SECURITY_POLICIES,
  SECRET_ENV_KEYS,
  SECRET_SETTING_KEYS,
} = require("../utils/security-config");

const parseJson = (value, fallback = {}) => {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch (_err) {
    return fallback;
  }
};

const toInt = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : fallback;
};

const isTruthy = (value) => String(value).toLowerCase() === "true";

const getPolicyMap = async () => {
  const rows = await SystemSetting.findAll({ where: { key: Object.keys(DEFAULT_SECURITY_POLICIES) } });
  const map = { ...DEFAULT_SECURITY_POLICIES };
  for (const row of rows) map[row.key] = row.value || "";
  return map;
};

const getPolicyConfig = async () => {
  const map = await getPolicyMap();
  return {
    raw: map,
    globalApiWindowMs: toInt(map.SECURITY_GLOBAL_API_WINDOW_MS, 60000),
    globalApiMaxRequests: toInt(map.SECURITY_GLOBAL_API_MAX_REQUESTS, 240),
    authWindowMs: toInt(map.SECURITY_AUTH_WINDOW_MS, 900000),
    authMaxFailures: toInt(map.SECURITY_AUTH_MAX_FAILURES, 5),
    authBlockMs: toInt(map.SECURITY_AUTH_BLOCK_MS, 900000),
    defaultJsonLimitKb: toInt(map.SECURITY_DEFAULT_JSON_LIMIT_KB, 256),
    defaultUrlencodedLimitKb: toInt(map.SECURITY_DEFAULT_URLENCODED_LIMIT_KB, 128),
    maxQueryLength: toInt(map.SECURITY_MAX_QUERY_LENGTH, 2048),
    enableGlobalRateLimit: isTruthy(map.SECURITY_ENABLE_GLOBAL_RATE_LIMIT),
    enableAuthRateLimit: isTruthy(map.SECURITY_ENABLE_AUTH_RATE_LIMIT),
    productUploadMaxMb: toInt(map.SECURITY_PRODUCT_UPLOAD_MAX_MB, 8),
    bannerUploadMaxMb: toInt(map.SECURITY_BANNER_UPLOAD_MAX_MB, 25),
    documentUploadMaxMb: toInt(map.SECURITY_DOCUMENT_UPLOAD_MAX_MB, 5),
    adminIpLimitEnabled: isTruthy(map.SECURITY_ADMIN_IP_LIMIT_ENABLED),
    adminMaxIps: Math.max(1, toInt(map.SECURITY_ADMIN_MAX_IPS, 3)),
    adminOtpEnabled: isTruthy(map.SECURITY_ADMIN_OTP_ENABLED),
    adminOtpTrustDays: Math.max(1, toInt(map.SECURITY_ADMIN_OTP_TRUST_DAYS, 3)),
  };
};

const ADMIN_ACTIVE_IPS_KEY = "SECURITY_ADMIN_ACTIVE_IPS";

const listAdminIps = async () => {
  const row = await SystemSetting.findOne({ where: { key: ADMIN_ACTIVE_IPS_KEY } });
  const parsed = parseJson(row?.value, []);
  return Array.isArray(parsed) ? parsed : [];
};

const saveAdminIps = async (list) => {
  const [setting] = await SystemSetting.findOrCreate({
    where: { key: ADMIN_ACTIVE_IPS_KEY },
    defaults: { value: JSON.stringify(list) },
  });
  setting.value = JSON.stringify(list);
  await setting.save();
  return list;
};

const checkAndTrackAdminIp = async ({ ip, userId = null, identifier = "" }) => {
  const policy = await getPolicyConfig();
  if (!policy.adminIpLimitEnabled) return { allowed: true };

  const cleanIp = String(ip || "").trim();
  if (!cleanIp) return { allowed: true };

  const list = await listAdminIps();
  const nowIso = new Date().toISOString();
  const idx = list.findIndex((item) => item.ip === cleanIp);

  if (idx !== -1) {
    list[idx] = {
      ...list[idx],
      user_id: userId ?? list[idx].user_id,
      identifier: identifier || list[idx].identifier,
      last_seen_at: nowIso,
    };
    await saveAdminIps(list);
    return { allowed: true, count: list.length, max: policy.adminMaxIps };
  }

  if (list.length >= policy.adminMaxIps) {
    await recordEvent({
      event_type: "admin.ip_limit_blocked",
      category: "auth",
      severity: "warning",
      route: "/api/admin",
      method: "AUTH",
      ip_address: cleanIp,
      identifier: identifier || null,
      metadata: { current_ips: list.length, max_ips: policy.adminMaxIps, user_id: userId },
    });
    return { allowed: false, count: list.length, max: policy.adminMaxIps };
  }

  list.push({
    ip: cleanIp,
    user_id: userId,
    identifier: identifier || "",
    first_seen_at: nowIso,
    last_seen_at: nowIso,
  });
  await saveAdminIps(list);
  return { allowed: true, count: list.length, max: policy.adminMaxIps };
};

const removeAdminIp = async (ip) => {
  const cleanIp = String(ip || "").trim();
  if (!cleanIp) {
    await saveAdminIps([]);
    return [];
  }
  const list = await listAdminIps();
  const next = list.filter((item) => item.ip !== cleanIp);
  return saveAdminIps(next);
};

const updatePolicies = async (payload = {}) => {
  const entries = Object.entries(payload).filter(([, value]) => value !== undefined && value !== null);
  for (const [key, value] of entries) {
    const [setting] = await SystemSetting.findOrCreate({ where: { key }, defaults: { value: String(value) } });
    setting.value = String(value);
    await setting.save();
  }
  return getPolicyMap();
};

const maskSecret = (value) => {
  const raw = String(value || "");
  if (!raw) return "";
  if (raw.length <= 8) return `${raw[0] || ""}***${raw[raw.length - 1] || ""}`;
  return `${raw.slice(0, 4)}***${raw.slice(-3)}`;
};

const listSecrets = async () => {
  const rows = await SystemSetting.findAll({ where: { key: SECRET_SETTING_KEYS } });
  const dbMap = new Map(rows.map((row) => [row.key, row]));
  return SECRET_SETTING_KEYS.map((key) => {
    const envKey = SECRET_ENV_KEYS[key];
    const envValue = envKey ? process.env[envKey] : "";
    const dbSetting = dbMap.get(key);
    const dbValue = dbSetting?.value || "";
    const effectiveValue = envValue || dbValue;
    return {
      key,
      masked_value: maskSecret(effectiveValue),
      source: envValue ? "env" : dbValue ? "db" : "missing",
      is_set: Boolean(effectiveValue),
      overridden_by_env: Boolean(envValue && dbValue),
      last_updated_at: dbSetting?.updatedAt || null,
    };
  });
};

const upsertSecret = async (key, value) => {
  if (!SECRET_SETTING_KEYS.includes(key)) throw new AppError("Unsupported secret key", 400);
  const [setting] = await SystemSetting.findOrCreate({ where: { key }, defaults: { value: String(value || "") } });
  setting.value = String(value || "");
  await setting.save();
  return {
    key,
    masked_value: maskSecret(setting.value),
    source: process.env[SECRET_ENV_KEYS[key]] ? "env" : "db",
    is_set: Boolean(setting.value || process.env[SECRET_ENV_KEYS[key]]),
    overridden_by_env: Boolean(process.env[SECRET_ENV_KEYS[key]] && setting.value),
    last_updated_at: setting.updatedAt,
  };
};

const getSecretValue = async (key) => {
  const envKey = SECRET_ENV_KEYS[key];
  if (envKey && process.env[envKey]) return process.env[envKey];
  const row = await SystemSetting.findByPk(key);
  return row?.value || "";
};

const recordEvent = async (event) => {
  try {
    return await SecurityEvent.create({
      event_type: event.event_type,
      category: event.category || "application",
      severity: event.severity || "info",
      route: event.route || null,
      method: event.method || null,
      ip_address: event.ip_address || null,
      identifier: event.identifier || null,
      request_id: event.request_id || null,
      metadata: JSON.stringify(event.metadata || {}),
      occurred_at: event.occurred_at || new Date(),
    });
  } catch (_err) {
    return null;
  }
};

const getOrCreateState = async ({ scope, key, route }) => {
  const [state] = await SecurityRateLimitState.findOrCreate({
    where: { scope, key },
    defaults: {
      scope,
      key,
      route: route || null,
      request_count: 0,
      fail_count: 0,
      window_started_at: new Date(),
      last_seen_at: new Date(),
      blocked_until: null,
      metadata: "{}",
    },
  });
  return state;
};

const registerRequest = async ({ scope, key, route, windowMs, maxRequests }) => {
  const now = new Date();
  const state = await getOrCreateState({ scope, key, route });
  const windowStart = state.window_started_at ? new Date(state.window_started_at) : now;
  const expired = now.getTime() - windowStart.getTime() >= windowMs;
  const blockedUntil = state.blocked_until ? new Date(state.blocked_until) : null;

  if (blockedUntil && blockedUntil > now) {
    const retryAfterSeconds = Math.max(1, Math.ceil((blockedUntil.getTime() - now.getTime()) / 1000));
    return { allowed: false, retryAfterSeconds, state };
  }

  if (expired) {
    state.window_started_at = now;
    state.request_count = 0;
  }

  state.request_count = Number(state.request_count || 0) + 1;
  state.last_seen_at = now;
  await state.save();

  if (state.request_count > maxRequests) {
    state.blocked_until = new Date(now.getTime() + windowMs);
    await state.save();
    return { allowed: false, retryAfterSeconds: Math.ceil(windowMs / 1000), state };
  }

  return { allowed: true, retryAfterSeconds: 0, state };
};

const registerAuthFailure = async ({ scope, key, route, windowMs, maxFailures, blockMs, metadata }) => {
  const now = new Date();
  const state = await getOrCreateState({ scope, key, route });
  const windowStart = state.window_started_at ? new Date(state.window_started_at) : now;
  const expired = now.getTime() - windowStart.getTime() >= windowMs;

  if (expired) {
    state.window_started_at = now;
    state.fail_count = 0;
  }

  state.fail_count = Number(state.fail_count || 0) + 1;
  state.last_seen_at = now;
  state.metadata = JSON.stringify(metadata || {});

  if (state.fail_count >= maxFailures) {
    state.blocked_until = new Date(now.getTime() + blockMs);
  }

  await state.save();
  return state;
};

const clearAuthFailures = async ({ scope, key }) => {
  const state = await SecurityRateLimitState.findOne({ where: { scope, key } });
  if (!state) return;
  state.request_count = 0;
  state.fail_count = 0;
  state.blocked_until = null;
  state.window_started_at = new Date();
  state.last_seen_at = new Date();
  await state.save();
};

const parseScopeKey = (scope, rawKey) => {
  const key = String(rawKey || "");
  if (scope === "global_api") {
    return { ip_address: key.replace(/^global:/, "") || "-", identifier: "-" };
  }
  const idx = key.lastIndexOf(":");
  if (idx === -1) return { ip_address: "-", identifier: key || "-" };
  return {
    ip_address: key.slice(0, idx) || "-",
    identifier: key.slice(idx + 1) || "-",
  };
};

const listBlockedStates = async () => {
  const now = new Date();
  const rows = await SecurityRateLimitState.findAll({
    where: { blocked_until: { [Op.gt]: now } },
    order: [["blocked_until", "DESC"]],
    limit: 100,
  });
  return rows.map((row) => {
    const { ip_address, identifier } = parseScopeKey(row.scope, row.key);
    const blockedUntil = new Date(row.blocked_until);
    return {
      id: row.id,
      scope: row.scope,
      key: row.key,
      ip_address,
      identifier,
      route: row.route,
      request_count: Number(row.request_count || 0),
      fail_count: Number(row.fail_count || 0),
      blocked_until: blockedUntil.toISOString(),
      remaining_seconds: Math.max(0, Math.ceil((blockedUntil.getTime() - now.getTime()) / 1000)),
      last_seen_at: row.last_seen_at,
    };
  });
};

const unblockState = async (id) => {
  const state = await SecurityRateLimitState.findByPk(id);
  if (!state) throw new AppError("Không tìm thấy mục đang bị chặn", 404);
  const snapshot = { id: state.id, scope: state.scope, key: state.key, route: state.route };
  await state.destroy();
  return snapshot;
};

const ensureBaselineFindings = async () => {
  for (const item of DEFAULT_FINDINGS) {
    const [finding] = await SecurityFinding.findOrCreate({
      where: { finding_key: item.finding_key },
      defaults: {
        ...item,
        evidence: JSON.stringify(item.evidence || {}),
      },
    });
    finding.last_scanned_at = new Date();
    if (!finding.summary) finding.summary = item.summary;
    if (!finding.recommendation) finding.recommendation = item.recommendation || null;
    await finding.save();
  }
};

const listFindings = async () => {
  await ensureBaselineFindings();
  const rows = await SecurityFinding.findAll({
    order: [
      ["severity", "DESC"],
      ["updatedAt", "DESC"],
    ],
  });
  return rows.map((row) => ({
    id: row.id,
    finding_key: row.finding_key,
    title: row.title,
    severity: row.severity,
    status: row.status,
    category: row.category,
    summary: row.summary,
    recommendation: row.recommendation,
    evidence: parseJson(row.evidence, {}),
    resolved_by_user_id: row.resolved_by_user_id,
    resolved_note: row.resolved_note,
    resolved_at: row.resolved_at,
    last_scanned_at: row.last_scanned_at,
    updated_at: row.updatedAt,
  }));
};

const updateFinding = async (id, payload, userId) => {
  const finding = await SecurityFinding.findByPk(id);
  if (!finding) throw new AppError("Security finding not found", 404);
  if (payload.status) finding.status = payload.status;
  if (payload.resolved_note !== undefined) finding.resolved_note = payload.resolved_note;
  finding.resolved_by_user_id = userId || null;
  finding.resolved_at = payload.status && payload.status !== "open" ? new Date() : null;
  await finding.save();
  return finding;
};

const getActivity = async (limit = 50) => {
  const rows = await SecurityEvent.findAll({
    order: [["occurred_at", "DESC"]],
    limit,
  });
  return rows.map((row) => ({
    id: row.id,
    event_type: row.event_type,
    category: row.category,
    severity: row.severity,
    route: row.route,
    method: row.method,
    ip_address: row.ip_address,
    identifier: row.identifier,
    request_id: row.request_id,
    metadata: parseJson(row.metadata, {}),
    occurred_at: row.occurred_at,
  }));
};

const getOverview = async () => {
  await ensureBaselineFindings();
  const [findingsOpen, findingsCritical, recentBlocks, recentFailures] = await Promise.all([
    SecurityFinding.count({ where: { status: "open" } }),
    SecurityFinding.count({ where: { severity: "critical", status: { [Op.ne]: "remediated" } } }),
    SecurityEvent.count({ where: { event_type: "rate_limit.blocked", occurred_at: { [Op.gte]: new Date(Date.now() - 24 * 60 * 60 * 1000) } } }),
    SecurityEvent.count({ where: { category: "auth", severity: "warning", occurred_at: { [Op.gte]: new Date(Date.now() - 24 * 60 * 60 * 1000) } } }),
  ]);
  const secrets = await listSecrets();
  const missingSecrets = secrets.filter((item) => !item.is_set).length;
  return {
    findings_open: findingsOpen,
    critical_findings: findingsCritical,
    blocked_events_24h: recentBlocks,
    auth_failures_24h: recentFailures,
    missing_secrets: missingSecrets,
    total_secrets: secrets.length,
  };
};

module.exports = {
  checkAndTrackAdminIp,
  clearAuthFailures,
  ensureBaselineFindings,
  getActivity,
  getOverview,
  getPolicyConfig,
  getPolicyMap,
  getSecretValue,
  listAdminIps,
  listBlockedStates,
  listFindings,
  listSecrets,
  recordEvent,
  registerAuthFailure,
  registerRequest,
  removeAdminIp,
  unblockState,
  updateFinding,
  updatePolicies,
  upsertSecret,
};
