const { sequelize } = require("./src/models");
const orderService = require("./src/services/order.service");
const { User, Cart, Discount } = require("./src/models");
const fs = require("fs");
const { DataTypes } = require("sequelize");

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

async function diagnose() {
  let logStr = "";
  const log = (msg) => {
    console.log(msg);
    logStr += msg + "\n";
  };

  try {
    log("--- STARTING DIAGNOSIS ---");
    
    // Apply schema fix manually in this script
    await ensureOrdersSchemaCompatibility();
    log("Schema compatibility applied for orders table!");

    // Find a user with a cart
    const cart = await Cart.findOne({ include: ["CartItems"] });
    if (!cart) {
      log("No cart found in DB");
      return;
    }
    log("Found Cart for User ID: " + cart.user_id);

    const user = await User.findByPk(cart.user_id);
    if (!user) {
      log("No user found for cart!");
      return;
    }

    const discount = await Discount.findOne({ where: { code: "GIAMGIA10" } });
    log("Discount GIAMGIA10 exists: " + !!discount);

    log("Running createOrder...");
    const payload = {
      shipping_address: "Quy2 - 0912345678 - Ho Chi Minh (Ghi chu: test)",
      use_cart: true,
      discount_code: discount ? "GIAMGIA10" : undefined,
    };

    const order = await orderService.createOrder(user, payload);
    log("SUCCESS creating order! ID: " + order.id);

  } catch (err) {
    log("\n--- ERROR CAUGHT ---");
    log(err.message || String(err));
    if (err.stack) log(err.stack);
  } finally {
    fs.writeFileSync("diag_order_output.txt", logStr);
    await sequelize.close();
    process.exit(0);
  }
}

diagnose();
