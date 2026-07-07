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
const pancakeRoutes = require("./routes/pancake.routes");
const wishlistRoutes = require("./routes/wishlist.routes");
const addressRoutes = require("./routes/address.routes");

const errorMiddleware = require("./middlewares/error.middleware");

const app = express();

app.use(cors({ origin: env.cors.origin }));
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

app.use(`/${env.uploadDir}`, express.static(path.join(process.cwd(), env.uploadDir)));

app.get("/health", (req, res) => {
  res.json({ success: true, message: "success", data: { status: "ok" } });
});

app.use("/api/auth", authRoutes);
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
app.use("/api", pancakeRoutes);
app.use("/api", wishlistRoutes);
app.use("/api", addressRoutes);

app.use(errorMiddleware);


module.exports = app;
