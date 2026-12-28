require("dotenv").config();
const { sequelize, Category, Brand, Product, Discount, DiscountTarget } = require("../models");

const CATEGORIES = [
  { name: "Chăm sóc da", slug: "cham-soc-da", description: "Serum, kem dưỡng, sữa rửa mặt, chống nắng chính hãng." },
  { name: "Trang điểm", slug: "trang-diem", description: "Son môi, phấn phủ, cushion, kẻ mắt." },
  { name: "Chăm sóc tóc", slug: "cham-soc-toc", description: "Dầu gội, dầu xả, tinh dầu dưỡng tóc." },
  { name: "Đồ gia dụng", slug: "do-gia-dung", description: "Máy sấy tóc, nồi chiên không dầu, thiết bị gia đình." },
  { name: "Nước hoa", slug: "nuoc-hoa", description: "Nước hoa nữ, nam, mini size chính hãng." },
];

const BRANDS = [
  { name: "La Roche-Posay", slug: "la-roche-posay", description: "Dược mỹ phẩm Pháp" },
  { name: "GlowLab", slug: "glowlab", description: "Mỹ phẩm chăm sóc da" },
  { name: "SunCare", slug: "suncare", description: "Chuyên dòng chống nắng" },
  { name: "HomePro", slug: "homepro", description: "Gia dụng thông minh" },
  { name: "VelvetLips", slug: "velvetlips", description: "Trang điểm môi thời thượng" },
];

const PRODUCTS = [
  {
    name: "Serum Vitamin C Rạng Da 30ml",
    slug: "serum-vitamin-c-rang-da-30ml",
    sku: "SKC-VITC-30",
    categorySlug: "cham-soc-da",
    brandSlug: "glowlab",
    original_price: 250000,
    price_retail: 399000,
    price_wholesale: 320000,
    stock: 50,
    is_flash_sale: true,
    flash_sale_percent: 25,
    description: "Serum dưỡng sáng da, mờ thâm nám, cấp ẩm sâu mỗi ngày.",
    images: "[]",
  },
  {
    name: "Kem Chống Nắng SPF50+ Kiềm Dầu 50ml",
    slug: "kem-chong-nang-spf50-kiem-dau-50ml",
    sku: "SKC-SPF50-50",
    categorySlug: "cham-soc-da",
    brandSlug: "suncare",
    original_price: 200000,
    price_retail: 320000,
    price_wholesale: 260000,
    stock: 80,
    is_flash_sale: true,
    flash_sale_percent: 20,
    description: "Chống nắng phổ rộng, không bết rít, nâng tông nhẹ tự nhiên.",
    images: "[]",
  },
  {
    name: "Sữa Rửa Mặt Dịu Nhẹ pH 5.5 150ml",
    slug: "sua-rua-mat-diu-nhe-ph-55-150ml",
    sku: "SKC-SRM-150",
    categorySlug: "cham-soc-da",
    brandSlug: "la-roche-posay",
    original_price: 150000,
    price_retail: 245000,
    price_wholesale: 195000,
    stock: 100,
    is_flash_sale: false,
    flash_sale_percent: null,
    description: "Làm sạch dịu nhẹ, phù hợp mọi loại da kể cả da nhạy cảm.",
    images: "[]",
  },
  {
    name: "Son Kem Lì Velvet Đỏ Đất",
    slug: "son-kem-li-velvet-do-dat",
    sku: "MKP-SON-DD",
    categorySlug: "trang-diem",
    brandSlug: "velvetlips",
    original_price: 110000,
    price_retail: 189000,
    price_wholesale: 150000,
    stock: 120,
    is_flash_sale: true,
    flash_sale_percent: 15,
    description: "Chất son mịn lì, lâu trôi, không làm khô môi.",
    images: "[]",
  },
  {
    name: "Dầu Gội Phục Hồi Tóc Hư Tổn 500ml",
    slug: "dau-goi-phuc-hoi-toc-hu-ton-500ml",
    sku: "HAR-DG-500",
    categorySlug: "cham-soc-toc",
    brandSlug: "glowlab",
    original_price: 180000,
    price_retail: 290000,
    price_wholesale: 230000,
    stock: 60,
    is_flash_sale: false,
    flash_sale_percent: null,
    description: "Nuôi dưỡng tóc chắc khỏe, giảm gãy rụng từ gốc.",
    images: "[]",
  },
  {
    name: "Máy Sấy Tóc Ion Âm 2000W",
    slug: "may-say-toc-ion-am-2000w",
    sku: "HME-MST-2000",
    categorySlug: "do-gia-dung",
    brandSlug: "homepro",
    original_price: 380000,
    price_retail: 590000,
    price_wholesale: 480000,
    stock: 30,
    is_flash_sale: true,
    flash_sale_percent: 20,
    description: "Sấy nhanh khô, bảo vệ tóc mềm mượt, độ ồn thấp.",
    images: "[]",
  },
  {
    name: "Nồi Chiên Không Dầu 5.5L",
    slug: "noi-chien-khong-dau-55l",
    sku: "HME-NCKD-55",
    categorySlug: "do-gia-dung",
    brandSlug: "homepro",
    original_price: 850000,
    price_retail: 1290000,
    price_wholesale: 1050000,
    stock: 20,
    is_flash_sale: false,
    flash_sale_percent: null,
    description: "Dung tích lớn 5.5L, màn hình cảm ứng, giảm 85% dầu mỡ.",
    images: "[]",
  },
  {
    name: "Nước Hoa Nữ Hoa Nhài 50ml",
    slug: "nuoc-hoa-nu-hoa-nhai-50ml",
    sku: "PRF-NHN-50",
    categorySlug: "nuoc-hoa",
    brandSlug: "velvetlips",
    original_price: 420000,
    price_retail: 690000,
    price_wholesale: 560000,
    stock: 25,
    is_flash_sale: false,
    flash_sale_percent: null,
    description: "Hương hoa nhài thanh lịch, lưu hương 6-8 giờ.",
    images: "[]",
  },
];

const run = async () => {
  await sequelize.authenticate();

  const categoryMap = {};
  for (const item of CATEGORIES) {
    const [row] = await Category.findOrCreate({
      where: { slug: item.slug },
      defaults: { ...item, level: 1, is_active: true },
    });
    categoryMap[item.slug] = row;
  }

  const brandMap = {};
  for (const item of BRANDS) {
    const [row] = await Brand.findOrCreate({
      where: { slug: item.slug },
      defaults: { ...item, is_active: true },
    });
    brandMap[item.slug] = row;
  }

  const productMap = {};
  for (const item of PRODUCTS) {
    const category = categoryMap[item.categorySlug];
    const brand = brandMap[item.brandSlug];
    const [row] = await Product.findOrCreate({
      where: { slug: item.slug },
      defaults: {
        name: item.name,
        slug: item.slug,
        sku: item.sku,
        description: item.description,
        original_price: item.original_price,
        price_retail: item.price_retail,
        price_wholesale: item.price_wholesale,
        stock: item.stock,
        is_flash_sale: item.is_flash_sale,
        flash_sale_percent: item.flash_sale_percent,
        apply_for_retail: true,
        apply_for_wholesale: true,
        category_id: category.id,
        brand: brand.name,
        brand_id: brand.id,
        images: item.images,
        source: "WEB",
        is_active: true,
      },
    });
    productMap[item.slug] = row;
  }

  const now = new Date();
  const nextMonth = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const DISCOUNTS = [
    {
      code: "GIAM10",
      name: "Giảm 10% đơn từ 200K",
      description: "Giảm 10% tối đa 50.000đ cho đơn từ 200.000đ.",
      discount_type: "percentage",
      discount_value: 10,
      min_order_amount: 200000,
      max_discount_amount: 50000,
      promotion_type: "coupon",
      customer_segment: "all",
      target_type: "all_products",
      auto_apply: false,
      status: "active",
      start_date: now,
      end_date: nextMonth,
      usage_limit: 100,
      allowed_membership_levels: "all",
      is_active: true,
    },
    {
      code: "GIAM50K",
      name: "Giảm thẳng 50K đơn từ 300K",
      description: "Áp dụng cho tất cả sản phẩm, đơn tối thiểu 300.000đ.",
      discount_type: "fixed",
      discount_value: 50000,
      min_order_amount: 300000,
      max_discount_amount: null,
      promotion_type: "coupon",
      customer_segment: "all",
      target_type: "all_products",
      auto_apply: false,
      status: "active",
      start_date: now,
      end_date: nextMonth,
      usage_limit: 50,
      allowed_membership_levels: "all",
      is_active: true,
    },
    {
      code: "FREESHIP",
      name: "Miễn phí vận chuyển đơn từ 199K",
      description: "Hỗ trợ phí giao hàng tối đa 30.000đ.",
      discount_type: "fixed",
      discount_value: 30000,
      min_order_amount: 199000,
      shipping_max_value: 30000,
      promotion_type: "free_shipping",
      customer_segment: "all",
      target_type: "all_products",
      auto_apply: false,
      status: "active",
      start_date: now,
      end_date: nextMonth,
      usage_limit: 200,
      allowed_membership_levels: "all",
      is_active: true,
    },
    {
      code: "VIP100K",
      name: "Ưu đãi 100K đơn từ 500K (Chăm sóc da)",
      description: "Giảm 100.000đ cho đơn từ 500.000đ áp dụng danh mục Chăm sóc da.",
      discount_type: "fixed",
      discount_value: 100000,
      min_order_amount: 500000,
      promotion_type: "coupon",
      customer_segment: "all",
      target_type: "specific_categories",
      auto_apply: false,
      status: "active",
      start_date: now,
      end_date: nextMonth,
      usage_limit: 20,
      allowed_membership_levels: "all",
      is_active: true,
      categoryTargetSlug: "cham-soc-da",
    },
  ];

  for (const item of DISCOUNTS) {
    const { categoryTargetSlug, ...discountFields } = item;
    const [row] = await Discount.findOrCreate({
      where: { code: item.code },
      defaults: discountFields,
    });
    if (categoryTargetSlug && categoryMap[categoryTargetSlug]) {
      await DiscountTarget.findOrCreate({
        where: {
          discount_id: row.id,
          target_type: "apply_category",
          target_id: categoryMap[categoryTargetSlug].id,
        },
        defaults: {
          discount_id: row.id,
          target_type: "apply_category",
          target_id: categoryMap[categoryTargetSlug].id,
        },
      });
    }
  }

  console.log(
    JSON.stringify({
      categories: await Category.count(),
      brands: await Brand.count(),
      products: await Product.count(),
      flashSaleProducts: await Product.count({ where: { is_flash_sale: true } }),
      discounts: await Discount.count(),
    }),
  );
};

run()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => sequelize.close());
