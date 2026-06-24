import { describe, expect, it } from "vitest";
import { resolveProductPrice } from "@/lib/product-pricing";

describe("resolveProductPrice", () => {
  it("dùng giá lẻ khi không phải khách sỉ", () => {
    const pricing = resolveProductPrice({
      product: {
        price_retail: 100000,
        price_wholesale: 80000,
      },
      role: "retail_customer",
      wholesaleApproved: false,
    });
    expect(pricing.finalPrice).toBe(100000);
    expect(pricing.useWholesalePrice).toBe(false);
  });

  it("dùng giá sỉ khi role wholesale và đã duyệt", () => {
    const pricing = resolveProductPrice({
      product: {
        price_retail: 100000,
        price_wholesale: 80000,
      },
      role: "wholesale_customer",
      wholesaleApproved: true,
    });
    expect(pricing.finalPrice).toBe(80000);
    expect(pricing.useWholesalePrice).toBe(true);
  });

  it("áp dụng flash sale theo phần trăm trên giá base", () => {
    const pricing = resolveProductPrice({
      product: {
        price_retail: 100000,
        price_wholesale: 80000,
        is_flash_sale: true,
        flash_sale_percent: 25,
      },
      role: "wholesale_customer",
      wholesaleApproved: true,
    });
    expect(pricing.finalPrice).toBe(60000);
    expect(pricing.basePrice).toBe(80000);
    expect(pricing.isFlashSaleApplied).toBe(true);
  });

  it("không áp dụng flash sale cho khách sỉ nếu apply_for_wholesale = false", () => {
    const pricing = resolveProductPrice({
      product: {
        price_retail: 100000,
        price_wholesale: 80000,
        is_flash_sale: true,
        flash_sale_percent: 25,
        apply_for_wholesale: false,
        apply_for_retail: true,
      },
      role: "wholesale_customer",
      wholesaleApproved: true,
    });
    expect(pricing.finalPrice).toBe(80000);
    expect(pricing.basePrice).toBe(80000);
    expect(pricing.isFlashSaleApplied).toBe(false);
  });

  it("áp dụng flash sale cho khách lẻ nếu apply_for_retail = true mặc dù apply_for_wholesale = false", () => {
    const pricing = resolveProductPrice({
      product: {
        price_retail: 100000,
        price_wholesale: 80000,
        is_flash_sale: true,
        flash_sale_percent: 25,
        apply_for_wholesale: false,
        apply_for_retail: true,
      },
      role: "retail_customer",
      wholesaleApproved: false,
    });
    expect(pricing.finalPrice).toBe(75000);
    expect(pricing.basePrice).toBe(100000);
    expect(pricing.isFlashSaleApplied).toBe(true);
  });
});
