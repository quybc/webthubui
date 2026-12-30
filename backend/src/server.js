const fs = require("fs");
const path = require("path");
const env = require("./config/env");
const app = require("./app");
const { sequelize } = require("./models");
const userService = require("./services/user.service");
const userRepository = require("./repositories/user.repository");
const bcrypt = require("bcrypt");
const { DataTypes } = require("sequelize");
const { ROLES } = require("./utils/constants");
const { PERMISSION_DEFINITIONS } = require("./utils/permissions");
const { buildPhoneVariants } = require("./utils/phone");
const securityService = require("./services/security.service");

const ensureDir = (dirPath) => {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
};

const ensureUsersSchemaCompatibility = async () => {
  const qi = sequelize.getQueryInterface();
  const columns = await qi.describeTable("users");

  const ensureColumn = async (target, options, aliases = []) => {
    if (columns[target]) return;
    const oldName = aliases.find((key) => columns[key]);
    if (oldName) {
      await qi.renameColumn("users", oldName, target);
      return;
    }
    await qi.addColumn("users", target, options);
  };

  await ensureColumn(
    "password_hash",
    {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    ["passwordHash", "passwordhash"],
  );

  await ensureColumn(
    "role_id",
    {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    ["roleId", "role"],
  );

  await ensureColumn(
    "wholesale_approved",
    {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    ["wholesaleApproved"],
  );

  await ensureColumn(
    "is_active",
    {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    ["isActive", "active"],
  );

  await ensureColumn(
    "is_super_admin",
    {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    ["isSuperAdmin"],
  );

  const updatedColumns = await qi.describeTable("users");

  if (!columns.password_hash && columns.password && updatedColumns.password_hash) {
    await qi.sequelize.query(
      "UPDATE users SET password_hash = password WHERE password_hash IS NULL AND password IS NOT NULL",
    );
  }
};

const migrateUsersToProfiles = async () => {
  const qi = sequelize.getQueryInterface();
  const columns = await qi.describeTable("users");

  if (columns.full_name) {
    const [users] = await sequelize.query('SELECT id, full_name, phone, address FROM users');
    if (users && users.length > 0) {
      for (const u of users) {
        const [profiles] = await sequelize.query(`SELECT id FROM profiles WHERE user_id = ${u.id}`);
        if (!profiles.length) {
          await sequelize.query(
            `INSERT INTO profiles (user_id, full_name, phone, address, created_at, updated_at) VALUES (?, ?, ?, ?, NOW(), NOW())`,
            { replacements: [u.id, u.full_name, u.phone, u.address] }
          );
        }
      }
    }
    
    await qi.removeColumn("users", "full_name");
  }

  if (columns.phone) {
    await qi.removeColumn("users", "phone");
  }

  if (columns.address) {
    await qi.removeColumn("users", "address");
  }
};

const ensureProductsSchemaCompatibility = async () => {
  const qi = sequelize.getQueryInterface();
  const columns = await qi.describeTable("products");

  if (!columns.slug) {
    await qi.addColumn("products", "slug", {
      type: DataTypes.STRING(255),
      allowNull: true,
    });
  }

  if (!columns.sku) {
    await qi.addColumn("products", "sku", {
      type: DataTypes.STRING(100),
      allowNull: true,
    });
  }

  if (!columns.variants) {
    await qi.addColumn("products", "variants", {
      type: DataTypes.TEXT,
      allowNull: true,
    });
  }

  if (!columns.combo_rules) {
    await qi.addColumn("products", "combo_rules", {
      type: DataTypes.TEXT,
      allowNull: true,
    });
  }

  if (!columns.is_flash_sale) {
    await qi.addColumn("products", "is_flash_sale", {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    });
  }

  if (!columns.flash_sale_percent) {
    await qi.addColumn("products", "flash_sale_percent", {
      type: DataTypes.INTEGER,
      allowNull: true,
    });
  }

  if (!columns.apply_for_wholesale) {
    await qi.addColumn("products", "apply_for_wholesale", {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    });
  }

  if (!columns.apply_for_retail) {
    await qi.addColumn("products", "apply_for_retail", {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    });
  }

  if (!columns.cover_image) {
    await qi.addColumn("products", "cover_image", {
      type: DataTypes.STRING(255),
      allowNull: true,
    });
  }

  if (!columns.original_price) {
    await qi.addColumn("products", "original_price", {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: true,
    });
  }

  if (!columns.source) {
    await qi.addColumn("products", "source", {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: "WEB",
    });
  }

  await qi.sequelize.query(
    "UPDATE products SET original_price = LEAST(price_retail, price_wholesale) WHERE original_price IS NULL",
  );

  const [products] = await qi.sequelize.query(
    "SELECT id, name FROM products WHERE slug IS NULL"
  );
  if (products && products.length > 0) {
    const toSlug = (text) => {
      return String(text || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, "")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-");
    };
    for (const p of products) {
      const slugVal = toSlug(p.name);
      await qi.sequelize.query(
        "UPDATE products SET slug = ? WHERE id = ?",
        { replacements: [slugVal, p.id] }
      );
    }
  }
};

const ensureOrdersSchemaCompatibility = async () => {
  const qi = sequelize.getQueryInterface();
  const columns = await qi.describeTable("orders");

  if (!columns.sub_total) {
    await qi.addColumn("orders", "sub_total", {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0,
    });
  }

  if (!columns.discount_amount) {
    await qi.addColumn("orders", "discount_amount", {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0,
    });
  }

  if (!columns.discount_id) {
    await qi.addColumn("orders", "discount_id", {
      type: DataTypes.INTEGER,
      allowNull: true,
    });
  }

  if (!columns.shipping_discount_id) {
    await qi.addColumn("orders", "shipping_discount_id", {
      type: DataTypes.INTEGER,
      allowNull: true,
    });
  }

  if (!columns.shipping_discount_amount) {
    await qi.addColumn("orders", "shipping_discount_amount", {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0,
    });
  }

  if (!columns.shipping_fee) {
    await qi.addColumn("orders", "shipping_fee", {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0,
    });
  }

  if (!columns.payment_method) {
    await qi.addColumn("orders", "payment_method", {
      type: DataTypes.STRING(32),
      allowNull: false,
      defaultValue: "COD",
    });
  }

  if (!columns.payment_status) {
    await qi.addColumn("orders", "payment_status", {
      type: DataTypes.STRING(32),
      allowNull: false,
      defaultValue: "unpaid",
    });
  }

  if (!columns.payment_expires_at) {
    await qi.addColumn("orders", "payment_expires_at", {
      type: DataTypes.DATE,
      allowNull: true,
    });
  }

  if (!columns.deleted_at) {
    await qi.addColumn("orders", "deleted_at", {
      type: DataTypes.DATE,
      allowNull: true,
    });
  }

  if (!columns.deleted_by) {
    await qi.addColumn("orders", "deleted_by", {
      type: DataTypes.INTEGER,
      allowNull: true,
    });
  }

  if (!columns.deleted_by_name) {
    await qi.addColumn("orders", "deleted_by_name", {
      type: DataTypes.STRING(150),
      allowNull: true,
    });
  }

  if (!columns.delete_reason) {
    await qi.addColumn("orders", "delete_reason", {
      type: DataTypes.TEXT,
      allowNull: true,
    });
  }
};

const ensureCartAndOrderItemsSchemaCompatibility = async () => {
  const qi = sequelize.getQueryInterface();
  try {
    const cartColumns = await qi.describeTable("cart_items");
    if (!cartColumns.product_variant_id) {
      await qi.addColumn("cart_items", "product_variant_id", {
        type: DataTypes.INTEGER,
        allowNull: true,
      });
    }
    await qi.addIndex("cart_items", ["product_variant_id"], {
      name: "cart_items_product_variant_id_idx",
    }).catch(() => {});
  } catch (_err) {}

  try {
    const orderItemColumns = await qi.describeTable("order_items");
    if (!orderItemColumns.product_variant_id) {
      await qi.addColumn("order_items", "product_variant_id", {
        type: DataTypes.INTEGER,
        allowNull: true,
      });
    }
    if (!orderItemColumns.sku_snapshot) {
      await qi.addColumn("order_items", "sku_snapshot", {
        type: DataTypes.STRING(100),
        allowNull: true,
      });
    }
    if (!orderItemColumns.variant_snapshot) {
      await qi.addColumn("order_items", "variant_snapshot", {
        type: DataTypes.TEXT,
        allowNull: true,
      });
    }
    await qi.addIndex("order_items", ["product_variant_id"], {
      name: "order_items_product_variant_id_idx",
    }).catch(() => {});
  } catch (_err) {}
};

const ensureDiscountsSchemaCompatibility = async () => {
  const qi = sequelize.getQueryInterface();
  const columns = await qi.describeTable("discounts");

  if (!columns.name) {
    await qi.addColumn("discounts", "name", {
      type: DataTypes.STRING(255),
      allowNull: true,
    });
  }

  if (!columns.promotion_type) {
    await qi.addColumn("discounts", "promotion_type", {
      type: DataTypes.ENUM("coupon", "flash_sale", "free_shipping", "bundle", "gift", "auto_discount"),
      allowNull: false,
      defaultValue: "coupon",
    });
  }

  if (!columns.customer_segment) {
    await qi.addColumn("discounts", "customer_segment", {
      type: DataTypes.ENUM("all", "retail", "wholesale"),
      allowNull: false,
      defaultValue: "all",
    });
  }

  if (!columns.target_type) {
    await qi.addColumn("discounts", "target_type", {
      type: DataTypes.ENUM("all_products", "specific_products", "specific_categories"),
      allowNull: false,
      defaultValue: "all_products",
    });
  }

  if (!columns.auto_apply) {
    await qi.addColumn("discounts", "auto_apply", {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    });
  }

  if (!columns.status) {
    await qi.addColumn("discounts", "status", {
      type: DataTypes.ENUM("draft", "scheduled", "active", "paused", "expired"),
      allowNull: false,
      defaultValue: "active",
    });
  }

  if (!columns.shipping_max_value) {
    await qi.addColumn("discounts", "shipping_max_value", {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: true,
    });
  }

  if (columns.code) {
    await qi.changeColumn("discounts", "code", {
      type: DataTypes.STRING(50),
      allowNull: true,
    });
  }

  if (!columns.allowed_membership_levels) {
    await qi.addColumn("discounts", "allowed_membership_levels", {
      type: DataTypes.STRING(255),
      allowNull: false,
      defaultValue: "all",
    });
  }
};

const ensureWholesaleApplicationsSchemaCompatibility = async () => {
  const qi = sequelize.getQueryInterface();
  const columns = await qi.describeTable("wholesale_applications");

  try {
    await sequelize.query(`ALTER TYPE "enum_wholesale_applications_status" ADD VALUE IF NOT EXISTS 'info_requested'`);
  } catch (err) {
    // Ignore if not postgres or already exists
  }

  const ensureColumn = async (target, options) => {
    if (columns[target]) return;
    await qi.addColumn("wholesale_applications", target, options);
  };

  await ensureColumn("rep_name", { type: DataTypes.STRING(190), allowNull: true });
  await ensureColumn("rep_phone", { type: DataTypes.STRING(30), allowNull: true });
  await ensureColumn("rep_email", { type: DataTypes.STRING(190), allowNull: true });
  await ensureColumn("rep_id_number", { type: DataTypes.STRING(50), allowNull: true });
  await ensureColumn("store_name", { type: DataTypes.STRING(190), allowNull: true });
  await ensureColumn("business_type", { type: DataTypes.STRING(100), allowNull: true });
  await ensureColumn("website", { type: DataTypes.STRING(255), allowNull: true });
  await ensureColumn("facebook_page", { type: DataTypes.STRING(255), allowNull: true });
  await ensureColumn("province", { type: DataTypes.STRING(100), allowNull: true });
  await ensureColumn("district", { type: DataTypes.STRING(100), allowNull: true });
  await ensureColumn("ward", { type: DataTypes.STRING(100), allowNull: true });
  await ensureColumn("detailed_address", { type: DataTypes.TEXT, allowNull: true });
  await ensureColumn("years_in_business", { type: DataTypes.INTEGER, allowNull: true });
  await ensureColumn("monthly_revenue", { type: DataTypes.DECIMAL(15, 2), allowNull: true });
  await ensureColumn("id_card_front", { type: DataTypes.STRING(255), allowNull: true });
  await ensureColumn("id_card_back", { type: DataTypes.STRING(255), allowNull: true });
  await ensureColumn("business_license", { type: DataTypes.STRING(255), allowNull: true });
  await ensureColumn("store_photos", { type: DataTypes.TEXT, allowNull: true });
  await ensureColumn("business_category", { type: DataTypes.STRING(190), allowNull: true });
  await ensureColumn("reviewed_by", { type: DataTypes.INTEGER, allowNull: true });
};

const ensureProductVariantsSchemaCompatibility = async () => {
  try {
    const qi = sequelize.getQueryInterface();
    await qi.createTable("product_variants", {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
      product_id: { type: DataTypes.INTEGER, allowNull: false },
      sku: { type: DataTypes.STRING(100), allowNull: true },
      barcode: { type: DataTypes.STRING(100), allowNull: true },
      option_values: { type: DataTypes.TEXT, allowNull: false, defaultValue: "[]" },
      retail_price: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      stock: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      image_url: { type: DataTypes.STRING(255), allowNull: true },
      is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      last_synced_at: { type: DataTypes.DATE, allowNull: true },
      created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: sequelize.literal("CURRENT_TIMESTAMP") },
      updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: sequelize.literal("CURRENT_TIMESTAMP") },
    }).catch(() => {});
    const cols = await qi.describeTable("product_variants");
    if (!cols.image_url) {
      await qi.addColumn("product_variants", "image_url", { type: DataTypes.STRING(255), allowNull: true });
    }
  } catch (_err) {}
};

const ensureLoyaltyProfilesSchemaCompatibility = async () => {
  try {
    const qi = sequelize.getQueryInterface();
    const columns = await qi.describeTable("profiles");

    const ensureColumn = async (target, options) => {
      if (columns[target]) return;
      await qi.addColumn("profiles", target, options);
    };

    await ensureColumn("customer_level", { type: DataTypes.STRING(50), allowNull: false, defaultValue: "Đồng" });
    await ensureColumn("points", { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 });
    await ensureColumn("accumulated_spending", { type: DataTypes.DECIMAL(15, 2), allowNull: false, defaultValue: 0.00 });
    await ensureColumn("total_orders", { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 });
  } catch (err) {
    // safe to ignore
  }
};

const ensureCustomerMasterSchemaCompatibility = async () => {
  try {
    const qi = sequelize.getQueryInterface();
    const columns = await qi.describeTable("customer_masters");

    const ensureColumn = async (target, options) => {
      if (columns[target]) return;
      await qi.addColumn("customer_masters", target, options);
    };

    await ensureColumn("phone_normalized", { type: DataTypes.STRING(20), allowNull: true });
    await ensureColumn("source", { type: DataTypes.STRING(20), allowNull: false, defaultValue: "WEB" });
    await ensureColumn("has_web_account", { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false });
    await ensureColumn("activation_status", { type: DataTypes.STRING(20), allowNull: false, defaultValue: "synced_only" });
    await ensureColumn("activation_invited_at", { type: DataTypes.DATE, allowNull: true });
    await ensureColumn("activated_at", { type: DataTypes.DATE, allowNull: true });
    await ensureColumn("web_user_id", { type: DataTypes.INTEGER, allowNull: true });
    await ensureColumn("zalo_opt_in_status", { type: DataTypes.STRING(20), allowNull: false, defaultValue: "unknown" });
    await ensureColumn("can_receive_zalo_campaign", { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true });
    await ensureColumn("do_not_contact", { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false });
    await ensureColumn("customer_tags", { type: DataTypes.TEXT, allowNull: false, defaultValue: "[]" });
    await ensureColumn("imported_at", { type: DataTypes.DATE, allowNull: true });
    await ensureColumn("last_sync_at", { type: DataTypes.DATE, allowNull: true });
    await ensureColumn("last_campaign_at", { type: DataTypes.DATE, allowNull: true });
    await ensureColumn("is_active", { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true });
  } catch (err) {}
};

const ensureMessageTemplateBindingsSchemaCompatibility = async () => {
  try {
    const qi = sequelize.getQueryInterface();
    const columns = await qi.describeTable("message_template_bindings");

    const ensureColumn = async (target, options) => {
      if (columns[target]) return;
      await qi.addColumn("message_template_bindings", target, options);
    };

    await ensureColumn("trigger_type", { type: DataTypes.STRING(30), allowNull: false, defaultValue: "campaign" });
    await ensureColumn("description", { type: DataTypes.TEXT, allowNull: true });
    await ensureColumn("send_mode", { type: DataTypes.STRING(20), allowNull: false, defaultValue: "development" });
    await ensureColumn("is_auto_enabled", { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false });
  } catch (err) {}
};

const ensureOtpVerificationSchemaCompatibility = async () => {
  try {
    const qi = sequelize.getQueryInterface();
    const columns = await qi.describeTable("otp_verifications");

    const ensureColumn = async (target, options) => {
      if (columns[target]) return;
      await qi.addColumn("otp_verifications", target, options);
    };

    await ensureColumn("phone", { type: DataTypes.STRING(30), allowNull: true });
    if (columns.email && columns.email.allowNull === false) {
      await qi.changeColumn("otp_verifications", "email", {
        type: DataTypes.STRING(190),
        allowNull: true,
      });
    }
    await ensureColumn("purpose", { type: DataTypes.STRING(50), allowNull: false, defaultValue: "general" });
    await ensureColumn("request_count", { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 });
    await ensureColumn("window_started_at", { type: DataTypes.DATE, allowNull: true });
    await ensureColumn("last_sent_at", { type: DataTypes.DATE, allowNull: true });
    await ensureColumn("verified_at", { type: DataTypes.DATE, allowNull: true });
    await ensureColumn("delivery_status", { type: DataTypes.STRING(20), allowNull: true });
    await ensureColumn("delivery_meta", { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" });
  } catch (err) {}
};

const ensureZaloTriggerLogsSchemaCompatibility = async () => {
  try {
    const qi = sequelize.getQueryInterface();
    await qi.createTable("zalo_trigger_logs", {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
      source: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "WEB" },
      source_event_key: { type: DataTypes.STRING(191), allowNull: false, unique: true },
      trigger_code: { type: DataTypes.STRING(100), allowNull: false },
      template_binding_code: { type: DataTypes.STRING(100), allowNull: false },
      template_id: { type: DataTypes.STRING(100), allowNull: false },
      tracking_id: { type: DataTypes.STRING(191), allowNull: true },
      msg_id: { type: DataTypes.STRING(191), allowNull: true },
      order_code: { type: DataTypes.STRING(100), allowNull: true },
      phone: { type: DataTypes.STRING(30), allowNull: true },
      customer_name: { type: DataTypes.STRING(255), allowNull: true },
      event_name: { type: DataTypes.STRING(100), allowNull: true },
      status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "pending" },
      payload: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
      response_data: { type: DataTypes.TEXT, allowNull: false, defaultValue: "{}" },
      error_message: { type: DataTypes.TEXT, allowNull: true },
      sent_at: { type: DataTypes.DATE, allowNull: true },
      delivery_time: { type: DataTypes.DATE, allowNull: true },
      delivered_at: { type: DataTypes.DATE, allowNull: true },
      created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: sequelize.literal("CURRENT_TIMESTAMP") },
      updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: sequelize.literal("CURRENT_TIMESTAMP") },
    }).catch(() => {});
    const columns = await qi.describeTable("zalo_trigger_logs").catch(() => ({}));
    const ensureColumn = async (target, options) => {
      if (columns[target]) return;
      await qi.addColumn("zalo_trigger_logs", target, options).catch(() => {});
    };
    await ensureColumn("tracking_id", { type: DataTypes.STRING(191), allowNull: true });
    await ensureColumn("msg_id", { type: DataTypes.STRING(191), allowNull: true });
    await ensureColumn("event_name", { type: DataTypes.STRING(100), allowNull: true });
    await ensureColumn("delivery_time", { type: DataTypes.DATE, allowNull: true });
    await ensureColumn("delivered_at", { type: DataTypes.DATE, allowNull: true });
  } catch (err) {}
};

const seedDefaultZaloBindings = async () => {
  const zaloService = require("./services/zalo.service");
  const defaults = [
    {
      code: "forgot_password_otp",
      name: "OTP quên mật khẩu",
      category: "transactional",
      trigger_type: "otp",
      zalo_template_id: "OTP_TEMPLATE",
      description: "Template ZBS dÃ¹ng cho OTP quÃªn máº­t kháº©u.",
      send_mode: "development",
      is_auto_enabled: true,
      variable_mapping: {
        otp: "context.otp",
        code: "context.code",
        otp_code: "context.otp_code",
        expiry_minutes: "context.expiry_minutes",
      },
      default_values: {},
      is_active: false,
    },
    {
      code: "order_success",
      name: "Thông báo đơn hàng thành công",
      category: "transactional",
      trigger_type: "transactional",
      zalo_template_id: "ORDER_SUCCESS_TEMPLATE",
      description: "Template cÅ© cho thÃ´ng bÃ¡o Ä‘Æ¡n hÃ ng thÃ nh cÃ´ng.",
      send_mode: "development",
      is_auto_enabled: false,
      variable_mapping: {
        order_code: "context.order_code",
        customer_name: "context.customer_name",
        total_amount: "context.total_amount",
        order_date: "context.order_date",
      },
      default_values: {},
      is_active: false,
    },
    {
      code: "delivery_completed_points",
      name: "Da giao hang + nhan diem",
      category: "transactional",
      trigger_type: "delivery_completed",
      zalo_template_id: "DELIVERY_COMPLETED_TEMPLATE",
      description: "Template tu dong khi don hang hoan tat, kem so diem nhan duoc.",
      send_mode: "development",
      is_auto_enabled: false,
      variable_mapping: {
        customer_name: "context.customer_name",
        customer_code: "context.customer_code",
        order_code: "context.order_code",
        order_date: "context.order_date",
        price: "context.price",
        point: "context.point",
        total_point: "context.total_point",
        note: "context.note",
      },
      default_values: {
        note: "Cam on ban da mua hang tai SHOP THU BUI.",
      },
      is_active: false,
    },
  ];

  for (const item of defaults) {
    const existing = await zaloService.getBinding(item.code);
    if (!existing) {
      await zaloService.saveBinding(item);
    }
  }
};

const start = async () => {
  const uploadRoot = path.resolve(env.uploadDir);
  ensureDir(uploadRoot);
  ensureDir(path.join(uploadRoot, "products"));
  ensureDir(path.join(uploadRoot, "banners"));
  ensureDir(path.join(uploadRoot, "brands"));
  ensureDir(path.join(uploadRoot, "documents"));
  ensureDir(path.join(uploadRoot, "settings"));

  await sequelize.authenticate();
  // Pre-sync compatibility: add newly introduced columns on legacy tables
  // before Sequelize evaluates model indexes during sync().
  await ensureProductVariantsSchemaCompatibility();
  await ensureCustomerMasterSchemaCompatibility();
  await ensureMessageTemplateBindingsSchemaCompatibility();
  await ensureOtpVerificationSchemaCompatibility();
  await ensureZaloTriggerLogsSchemaCompatibility();
  await sequelize.sync();
  await securityService.ensureBaselineFindings();
  await ensureUsersSchemaCompatibility();
  await migrateUsersToProfiles();
  await ensureProductsSchemaCompatibility();
  await ensureOrdersSchemaCompatibility();
  await ensureCartAndOrderItemsSchemaCompatibility();
  await ensureDiscountsSchemaCompatibility();
  await ensureWholesaleApplicationsSchemaCompatibility();
  await ensureLoyaltyProfilesSchemaCompatibility();
  await userService.seedRoles();
  await userService.seedPermissions();
  await seedDefaultZaloBindings();

  const adminEmail = env.admin.email;
  const adminPassword = env.admin.password;
  const adminPhone = env.admin.phone;
  const adminFullName = env.admin.fullName;
  if (!adminPassword) {
    throw new Error("Missing required env var: ADMIN_PASSWORD");
  }
  if (!adminPhone && !adminEmail) {
    throw new Error("Missing required env var: ADMIN_PHONE");
  }
  const adminRole = await userRepository.createRoleIfMissing(ROLES.ADMIN);
  const phoneVariants = adminPhone ? buildPhoneVariants(adminPhone) : [];
  let existing = adminPhone
    ? await userRepository.findByPhoneVariants(phoneVariants.length ? phoneVariants : [adminPhone])
    : null;
  if (!existing && adminEmail) {
    existing = await userRepository.findByEmail(adminEmail);
  }
  const password_hash = await bcrypt.hash(adminPassword, 10);

  let adminUserId = existing?.id || null;

  if (!existing) {
    const createdAdmin = await userRepository.create({
      full_name: adminFullName,
      email: adminEmail || null,
      phone: adminPhone || null,
      password_hash,
      role_id: adminRole.id,
      wholesale_approved: true,
      is_active: true,
      is_super_admin: true,
    });
    adminUserId = createdAdmin.id;
  } else {
    const updateData = {
      full_name: adminFullName,
      password_hash,
      role_id: adminRole.id,
      wholesale_approved: true,
      is_active: true,
      is_super_admin: true,
    };
    if (adminPhone) updateData.phone = adminPhone;
    if (adminEmail) updateData.email = adminEmail;
    await userRepository.updateById(existing.id, updateData);
    adminUserId = existing.id;
  }
  const customerMasterService = require("./services/customerMaster.service");
  if (adminUserId) {
    const permissionIds = (await userRepository.findPermissionsByCodes(PERMISSION_DEFINITIONS.map((item) => item.code))).map((item) => item.id);
    await userRepository.replaceUserPermissions(adminUserId, permissionIds);
    await customerMasterService.syncFromWebUserId(adminUserId).catch(() => {});
  }

  const orderService = require("./services/order.service");
  orderService.cancelExpiredBankOrders().catch(() => {});
  setInterval(() => {
    orderService.cancelExpiredBankOrders().catch(() => {});
  }, 30 * 1000).unref();

  const aiMonitorService = require("./services/aiMonitor.service");
  aiMonitorService.startScheduler();

  app.listen(env.port, () => {
    process.stdout.write(`Server running on port ${env.port}\n`);
  });
};

start().catch((err) => {
  process.stderr.write(`${err?.message || err}\n`);
  process.exit(1);
});
