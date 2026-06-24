import { describe, expect, it } from "vitest";
import { limitProductImageSelection, MAX_PRODUCT_IMAGES } from "@/features/admin/product-images.contract";

describe("product-images.contract", () => {
  it("giữ nguyên khi số ảnh trong giới hạn", () => {
    const result = limitProductImageSelection(["a.jpg"], ["b.jpg", "c.jpg"], MAX_PRODUCT_IMAGES);
    expect(result.files).toEqual(["a.jpg", "b.jpg", "c.jpg"]);
    expect(result.warning).toBe("");
  });

  it("chỉ lấy 5 ảnh đầu tiên khi chọn vượt giới hạn một lần", () => {
    const result = limitProductImageSelection([], ["1", "2", "3", "4", "5", "6"], MAX_PRODUCT_IMAGES);
    expect(result.files).toEqual(["1", "2", "3", "4", "5"]);
    expect(result.warning.length > 0).toBe(true);
  });

  it("chặn thêm khi đã đủ 5 ảnh", () => {
    const result = limitProductImageSelection(["1", "2", "3", "4", "5"], ["6"], MAX_PRODUCT_IMAGES);
    expect(result.files).toEqual(["1", "2", "3", "4", "5"]);
    expect(result.warning.length > 0).toBe(true);
  });

  it("bù phần còn thiếu khi chọn nhiều đợt", () => {
    const result = limitProductImageSelection(["1", "2", "3"], ["4", "5", "6"], MAX_PRODUCT_IMAGES);
    expect(result.files).toEqual(["1", "2", "3", "4", "5"]);
    expect(result.warning.length > 0).toBe(true);
  });
});
