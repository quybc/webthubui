import { describe, expect, it } from "vitest";
import {
  buildUserExportQuery,
  toAccountStatusLabel,
  toCustomerTypeLabel,
} from "./user-management.contract";

describe("user-management.contract", () => {
  it("map loại khách đúng label", () => {
    expect(toCustomerTypeLabel("retail")).toBe("Khách lẻ");
    expect(toCustomerTypeLabel("wholesale")).toBe("Khách sỉ");
  });

  it("map trạng thái tài khoản đúng label", () => {
    expect(toAccountStatusLabel("pending")).toBe("Chờ duyệt");
    expect(toAccountStatusLabel("approved")).toBe("Đã duyệt");
    expect(toAccountStatusLabel("rejected")).toBe("Bị từ chối");
  });

  it("build query export bỏ trường all và rỗng", () => {
    expect(
      buildUserExportQuery({
        search: "",
        customer_type: "all",
        account_status: "all",
      }),
    ).toEqual({});
  });

  it("build query export giữ filter cụ thể", () => {
    expect(
      buildUserExportQuery({
        search: "nguyen",
        customer_type: "wholesale",
        account_status: "pending",
      }),
    ).toEqual({
      search: "nguyen",
      customer_type: "wholesale",
      account_status: "pending",
    });
  });
});
