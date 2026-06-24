import { describe, expect, it } from "vitest";
import {
  MAX_BANNER_ITEMS,
  nextBannerIndex,
  prevBannerIndex,
  selectVisibleBanners,
  validateBannerFilesBasic,
} from "./banner.contract";

describe("banner.contract", () => {
  it("validate số lượng banner tối đa", () => {
    const file = new File(["x"], "banner.jpg", { type: "image/jpeg" });
    expect(validateBannerFilesBasic(MAX_BANNER_ITEMS, [file])).toContain("Tối đa");
  });

  it("validate định dạng file", () => {
    const file = new File(["x"], "banner.gif", { type: "image/gif" });
    expect(validateBannerFilesBasic(0, [file])).toContain("JPEG");
  });

  it("next/prev index chạy vòng", () => {
    expect(nextBannerIndex(0, 3)).toBe(1);
    expect(nextBannerIndex(2, 3)).toBe(0);
    expect(prevBannerIndex(0, 3)).toBe(2);
  });

  it("chỉ lấy tối đa 5 banner active theo order", () => {
    const items = Array.from({ length: 7 }).map((_, idx) => ({
      id: idx + 1,
      title: "",
      subtitle: "",
      cta_text: "",
      cta_link: "",
      image_url: `/uploads/banners/${idx + 1}.jpg`,
      order_index: 7 - idx,
      is_active: true,
      created_at: new Date().toISOString(),
    }));
    const result = selectVisibleBanners(items);
    expect(result).toHaveLength(5);
    expect(result[0].order_index).toBe(1);
  });
});
