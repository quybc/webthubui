import { generateMetadata } from "@/seo/generate-metadata";
import CartContent from "@/features/cart/components/CartContent";

export const metadata = generateMetadata({
  title: "Giỏ hàng | SHOP THU BÙI",
  description: "Kiểm tra sản phẩm, số lượng và tổng tiền trước khi thanh toán.",
  canonicalPath: "/cart",
});

/**
 * Server Component wrapper - CartContent xử lý toàn bộ logic client-side.
 */
export default function CartPage() {
  return <CartContent />;
}
