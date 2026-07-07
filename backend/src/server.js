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

const ensurePancakeCustomersSchemaCompatibility = async () => {
  try {
    const qi = sequelize.getQueryInterface();
    const columns = await qi.describeTable("pancake_customers");

    const ensureColumn = async (target, options) => {
      if (columns[target]) return;
      await qi.addColumn("pancake_customers", target, options);
    };

    await ensureColumn("order_count", { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 });
    await ensureColumn("purchased_amount", { type: DataTypes.DECIMAL(15, 2), allowNull: false, defaultValue: 0.00 });
    await ensureColumn("last_order_at", { type: DataTypes.DATE, allowNull: true });
    await ensureColumn("inserted_at", { type: DataTypes.DATE, allowNull: true });
    await ensureColumn("is_approved", { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false });
    await ensureColumn("is_active", { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true });
  } catch (err) {
    // Table doesn't exist or other error, safe to ignore since sync() is called first
  }
};

const ensureLoyaltyProfilesSchemaCompatibility = async () => {
  try {
    const qi = sequelize.getQueryInterface();
    const columns = await qi.describeTable("profiles");

    const ensureColumn = async (target, options) => {
      if (columns[target]) return;
      await qi.addColumn("profiles", target, options);
    };

    await ensureColumn("customer_level", { type: DataTypes.STRING(50), allowNull: false, defaultValue: "Silver" });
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
    await ensureColumn("source", { type: DataTypes.STRING(20), allowNull: false, defaultValue: "PANCAKE" });
    await ensureColumn("has_web_account", { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false });
    await ensureColumn("web_user_id", { type: DataTypes.INTEGER, allowNull: true });
    await ensureColumn("pancake_customer_id", { type: DataTypes.STRING(100), allowNull: true });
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

const seedDefaultZaloBindings = async () => {
  const zaloService = require("./services/zalo.service");
  const defaults = [
    {
      code: "forgot_password_otp",
      name: "OTP quên mật khẩu",
      category: "transactional",
      zalo_template_id: "OTP_TEMPLATE",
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
      zalo_template_id: "ORDER_SUCCESS_TEMPLATE",
      variable_mapping: {
        order_code: "context.order_code",
        customer_name: "context.customer_name",
        total_amount: "context.total_amount",
        order_date: "context.order_date",
      },
      default_values: {},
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
  ensureDir(path.join(process.cwd(), env.uploadDir));
  ensureDir(path.join(process.cwd(), env.uploadDir, "products"));
  ensureDir(path.join(process.cwd(), env.uploadDir, "banners"));
  ensureDir(path.join(process.cwd(), env.uploadDir, "documents"));

  await sequelize.authenticate();
  await sequelize.sync();
  await ensureUsersSchemaCompatibility();
  await migrateUsersToProfiles();
  await ensureProductsSchemaCompatibility();
  await ensureOrdersSchemaCompatibility();
  await ensureDiscountsSchemaCompatibility();
  await ensureWholesaleApplicationsSchemaCompatibility();
  await ensurePancakeCustomersSchemaCompatibility();
  await ensureLoyaltyProfilesSchemaCompatibility();
  await ensureCustomerMasterSchemaCompatibility();
  await userService.seedRoles();
  await seedDefaultZaloBindings();

  const adminEmail = env.admin.email;
  const adminPassword = env.admin.password;
  const adminFullName = env.admin.fullName;
  const adminRole = await userRepository.createRoleIfMissing(ROLES.ADMIN);
  const existing = await userRepository.findByEmail(adminEmail);
  const password_hash = await bcrypt.hash(adminPassword, 10);

  let adminUserId = existing?.id || null;

  if (!existing) {
    const createdAdmin = await userRepository.create({
      full_name: adminFullName,
      email: adminEmail,
      password_hash,
      role_id: adminRole.id,
      wholesale_approved: true,
      is_active: true,
    });
    adminUserId = createdAdmin.id;
  } else {
    await userRepository.updateById(existing.id, {
      full_name: adminFullName,
      password_hash,
      role_id: adminRole.id,
      wholesale_approved: true,
      is_active: true,
    });
    adminUserId = existing.id;
  }
  const customerMasterService = require("./services/customerMaster.service");
  if (adminUserId) {
    await customerMasterService.syncFromWebUserId(adminUserId).catch(() => {});
  }

  // Khởi chạy các tác vụ sync Pancake chạy nền định kỳ
  const pancakeService = require("./services/pancake.service");
  pancakeService.initIntervalJobs();

  app.listen(env.port, () => {
    process.stdout.write(`Server running on port ${env.port}\n`);
  });
};

start().catch((err) => {
  process.stderr.write(`${err?.message || err}\n`);
  process.exit(1);
});
