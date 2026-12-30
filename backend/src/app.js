const express = require("express");
const cors = require("cors");
const path = require("path");
const env = require("./config/env");

const authRoutes = require("./routes/auth.routes");
const userRoutes = require("./routes/user.routes");
const productRoutes = require("./routes/product.routes");
const categoryRoutes = require("./routes/category.routes");
const orderRoutes = require("./routes/order.routes");
const bannerRoutes = require("./routes/banner.routes");
const cartRoutes = require("./routes/cart.routes");
const chatRoutes = require("./routes/chat.routes");
const faqRoutes = require("./routes/faq.routes");
const brandRoutes = require("./routes/brand.routes");
const discountRoutes = require("./routes/discount.routes");
const settingRoutes = require("./routes/setting.routes");
const wishlistRoutes = require("./routes/wishlist.routes");
const addressRoutes = require("./routes/address.routes");
const paymentRoutes = require("./routes/payment.routes");
const securityRoutes = require("./routes/security.routes");
const zaloBotRoutes = require("./routes/zaloBot.routes");

const errorMiddleware = require("./middlewares/error.middleware");
const securityService = require("./services/security.service");
const { ensureRequestId } = require("./utils/request");
const { applySecurityHeaders } = require("./utils/security-headers");
const { globalApiRateLimit, jsonOnly, limitQueryLength } = require("./middlewares/security.middleware");

const app = express();

app.use(cors({ origin: env.cors.origin }));
app.use(ensureRequestId);
app.use(applySecurityHeaders);

app.use(async (req, res, next) => {
  const policy = await securityService.getPolicyConfig();
  express.json({ limit: `${policy.defaultJsonLimitKb}kb` })(req, res, (jsonErr) => {
    if (jsonErr) return next(jsonErr);
    express.urlencoded({ extended: true, limit: `${policy.defaultUrlencodedLimitKb}kb` })(req, res, next);
  });
});

app.use("/uploads", express.static(path.resolve(env.uploadDir)));

app.get("/health", (_req, res) => {
  res.json({ success: true, message: "success", data: { status: "ok" } });
});

app.use("/api", limitQueryLength);
app.use("/api", jsonOnly);
app.use("/api", globalApiRateLimit);

app.use("/api/auth", authRoutes);
app.use("/api", securityRoutes);
app.use("/api", userRoutes);
app.use("/api", productRoutes);
app.use("/api", categoryRoutes);
app.use("/api", orderRoutes);
app.use("/api", bannerRoutes);
app.use("/api", cartRoutes);
app.use("/api", chatRoutes);
app.use("/api", faqRoutes);
app.use("/api", brandRoutes);
app.use("/api", discountRoutes);
app.use("/api", settingRoutes);
app.use("/api", wishlistRoutes);
app.use("/api", addressRoutes);
app.use("/api", paymentRoutes);
app.use("/api", zaloBotRoutes);

app.use(errorMiddleware);

module.exports = app;
