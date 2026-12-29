export type ProductItem = {
  id: number;
  slug: string;
  name: string;
  image: string;
  price: number;
  price_retail: number;
  price_wholesale: number;
  is_flash_sale: boolean;
  flash_sale_percent: number;
  apply_for_wholesale?: boolean;
  apply_for_retail?: boolean;
  salePrice?: number;
  rating: number;
  sold: number;
  stock?: number;
  wishlist_count?: number;
  brand: string;
  category: string;
};

export const categories = [
  "Mỹ phẩm",
  "Chăm sóc da",
  "Trang điểm",
  "Máy sấy tóc",
  "Nồi chiên không dầu",
  "Đồ gia dụng nhà bếp",
  "Nước hoa",
  "Chăm sóc tóc",
] as const;

export const products: ProductItem[] = [
  {
    id: 1,
    slug: "serum-vitamin-c-rang-da",
    name: "Serum Vitamin C Rạng Da",
    image: "/file.svg",
    price: 399000,
    price_retail: 399000,
    price_wholesale: 349000,
    is_flash_sale: true,
    flash_sale_percent: 25,
    salePrice: 299000,
    rating: 4.8,
    sold: 320,
    brand: "GlowLab",
    category: "Mỹ phẩm",
  },
  {
    id: 2,
    slug: "kem-chong-nang-spf50",
    name: "Kem Chống Nắng SPF50+",
    image: "/globe.svg",
    price: 320000,
    price_retail: 320000,
    price_wholesale: 279000,
    is_flash_sale: true,
    flash_sale_percent: 19,
    salePrice: 259000,
    rating: 4.7,
    sold: 265,
    brand: "SunCare",
    category: "Chăm sóc da",
  },
  {
    id: 3,
    slug: "son-kem-lau-troi",
    name: "Son Kem Lì Lâu Trôi",
    image: "/next.svg",
    price: 245000,
    price_retail: 245000,
    price_wholesale: 220000,
    is_flash_sale: true,
    flash_sale_percent: 23,
    salePrice: 189000,
    rating: 4.9,
    sold: 540,
    brand: "LipMood",
    category: "Trang điểm",
  },
  {
    id: 4,
    slug: "may-say-toc-ionic-mini",
    name: "Máy Sấy Tóc Ionic Mini",
    image: "/window.svg",
    price: 790000,
    price_retail: 790000,
    price_wholesale: 710000,
    is_flash_sale: true,
    flash_sale_percent: 18,
    salePrice: 649000,
    rating: 4.6,
    sold: 112,
    brand: "HomePro",
    category: "Máy sấy tóc",
  },
  {
    id: 5,
    slug: "noi-chien-khong-dau-5l",
    name: "Nồi Chiên Không Dầu 5L",
    image: "/vercel.svg",
    price: 1990000,
    price_retail: 1990000,
    price_wholesale: 1790000,
    is_flash_sale: true,
    flash_sale_percent: 15,
    salePrice: 1690000,
    rating: 4.7,
    sold: 87,
    brand: "KitchenX",
    category: "Nồi chiên không dầu",
  },
  {
    id: 6,
    slug: "bo-noi-inox-cao-cap",
    name: "Bộ Nồi Inox 3 Món",
    image: "/file.svg",
    price: 1290000,
    price_retail: 1290000,
    price_wholesale: 1190000,
    is_flash_sale: true,
    flash_sale_percent: 15,
    salePrice: 1090000,
    rating: 4.5,
    sold: 63,
    brand: "KitchenX",
    category: "Đồ gia dụng nhà bếp",
  },
  {
    id: 7,
    slug: "sua-rua-mat-diu-nhe",
    name: "Sữa Rửa Mặt Dịu Nhẹ",
    image: "/globe.svg",
    price: 189000,
    price_retail: 189000,
    price_wholesale: 169000,
    is_flash_sale: true,
    flash_sale_percent: 21,
    salePrice: 149000,
    rating: 4.8,
    sold: 410,
    brand: "PureSkin",
    category: "Chăm sóc da",
  },
  {
    id: 8,
    slug: "nuoc-tay-trang-micellar",
    name: "Nước Tẩy Trang Micellar",
    image: "/next.svg",
    price: 210000,
    price_retail: 210000,
    price_wholesale: 189000,
    is_flash_sale: true,
    flash_sale_percent: 20,
    salePrice: 169000,
    rating: 4.7,
    sold: 298,
    brand: "PureSkin",
    category: "Mỹ phẩm",
  },
];

export const reviews = [
  {
    id: 1,
    name: "Thảo My",
    rating: 5,
    content:
      "Đóng gói rất kỹ, mỹ phẩm dùng hợp da, giao hàng nhanh và có nhiều deal.",
  },
  {
    id: 2,
    name: "Lan Chi",
    rating: 5,
    content:
      "Mua nồi chiên và son cùng lúc, giá tốt hơn các shop khác, hỗ trợ nhiệt tình.",
  },
  {
    id: 3,
    name: "Như Quỳnh",
    rating: 4,
    content:
      "Website dễ dùng trên điện thoại, lọc sản phẩm nhanh, thanh toán thuận tiện.",
  },
];
