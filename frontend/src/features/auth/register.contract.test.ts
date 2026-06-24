import { describe, expect, it } from "vitest";
import { buildRegisterPayload, registerSchema } from "@/features/auth/register.contract";

describe("register.contract", () => {
  it("validate khách lẻ hợp lệ", () => {
    const result = registerSchema.safeParse({
      full_name: "Retail User",
      email: "retail@example.com",
      password: "123456",
      confirm_password: "123456",
      phone: "0987654321",
      customer_type: "retail",
      company_name: "",
    });
    expect(result.success).toBe(true);
  });

  it("validate khách sỉ hợp lệ", () => {
    const result = registerSchema.safeParse({
      full_name: "Wholesale User",
      email: "wholesale@example.com",
      password: "123456",
      confirm_password: "123456",
      phone: "0987654321",
      customer_type: "wholesale",
      company_name: "ABC Co",
      tax_code: "0123456789",
      otp_code: "123456",
    });
    expect(result.success).toBe(true);
  });

  it("validate lỗi khi bỏ trống customer_type", () => {
    const result = registerSchema.safeParse({
      full_name: "No Type",
      email: "notype@example.com",
      password: "123456",
      confirm_password: "123456",
      phone: "0987654321",
      customer_type: undefined,
    });
    expect(result.success).toBe(false);
  });

  it("validate lỗi khi customer_type không hợp lệ", () => {
    const result = registerSchema.safeParse({
      full_name: "Invalid Type",
      email: "invalid@example.com",
      password: "123456",
      confirm_password: "123456",
      phone: "0987654321",
      customer_type: "vip",
    });
    expect(result.success).toBe(false);
  });

  it("validate lỗi khi khách sỉ thiếu company_name", () => {
    const result = registerSchema.safeParse({
      full_name: "Wholesale Missing Company",
      email: "missing@example.com",
      password: "123456",
      confirm_password: "123456",
      phone: "0987654321",
      customer_type: "wholesale",
      company_name: "",
      otp_code: "123456",
    });
    expect(result.success).toBe(false);
  });

  it("build payload đúng format retail", () => {
    const payload = buildRegisterPayload({
      full_name: "Retail User",
      email: "retail@example.com",
      password: "123456",
      confirm_password: "123456",
      phone: "0987654321",
      customer_type: "retail",
      company_name: "",
      tax_code: "",
    });
    expect(payload).toEqual({
      full_name: "Retail User",
      email: "retail@example.com",
      password: "123456",
      phone: "0987654321",
      customer_type: "retail",
    });
  });

  it("build payload đúng format wholesale", () => {
    const payload = buildRegisterPayload({
      full_name: "Wholesale User",
      email: "wholesale@example.com",
      password: "123456",
      confirm_password: "123456",
      phone: "0987654321",
      customer_type: "wholesale",
      company_name: "ABC Co",
      tax_code: "0123456789",
      otp_code: "123456",
    });
    expect(payload).toEqual({
      full_name: "Wholesale User",
      email: "wholesale@example.com",
      password: "123456",
      phone: "0987654321",
      customer_type: "wholesale",
      company_name: "ABC Co",
      tax_code: "0123456789",
      otp_code: "123456",
    });
  });
});
