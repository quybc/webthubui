import { describe, expect, it } from "vitest";
import { adminProductFormSchema } from "./admin-product-form.contract";

const validBase = {
  name: "Sản phẩm A",
  description: "Mô tả",
  original_price: 100000,
  price_retail: 120000,
  price_wholesale: 110000,
  isFlashSale: true,
  applyForWholesale: false,
  applyForRetail: false,
  discountPercent: 20,
  category_id: 1,
  stock: 10,
};

describe("adminProductFormSchema", () => {
  it("báo lỗi khi bật flash sale nhưng không chọn đối tượng", () => {
    const result = adminProductFormSchema.safeParse(validBase);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.message === "Vui lòng chọn đối tượng áp dụng flash sale")).toBe(
        true,
      );
    }
  });

  it("hợp lệ khi chỉ chọn khách lẻ", () => {
    const result = adminProductFormSchema.safeParse({
      ...validBase,
      applyForRetail: true,
    });
    expect(result.success).toBe(true);
  });

  it("hợp lệ khi chọn cả khách lẻ và khách sỉ", () => {
    const result = adminProductFormSchema.safeParse({
      ...validBase,
      applyForRetail: true,
      applyForWholesale: true,
    });
    expect(result.success).toBe(true);
  });

  it("báo lỗi khi phần trăm giảm không hợp lệ", () => {
    const result = adminProductFormSchema.safeParse({
      ...validBase,
      applyForRetail: true,
      discountPercent: 0,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some((issue) => issue.message === "Vui lòng nhập phần trăm giảm giá lớn hơn 0"),
      ).toBe(true);
    }
  });
});
