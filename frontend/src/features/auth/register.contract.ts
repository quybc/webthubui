import { z } from "zod";
import type { RegisterPayload } from "@/features/auth/api/auth.api";

export const registerSchema = z
  .object({
    full_name: z.string().min(2, "Họ và tên tối thiểu 2 ký tự"),
    email: z.string().email("Email không hợp lệ").optional().or(z.literal("")),
    password: z.string().min(6, "Mật khẩu tối thiểu 6 ký tự"),
    confirm_password: z.string().min(6, "Mật khẩu tối thiểu 6 ký tự"),
    phone: z.string().regex(/^[0-9+]{9,15}$/, "Số điện thoại không hợp lệ"),
    customer_type: z.enum(["retail", "wholesale"], {
      message: "Vui lòng chọn loại khách",
    }),
    company_name: z.string().optional(),
    tax_code: z.string().optional(),
    otp_code: z.string().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.password !== value.confirm_password) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Mật khẩu xác nhận không khớp",
        path: ["confirm_password"],
      });
    }
    if (value.customer_type === "wholesale") {
      if (!String(value.company_name || "").trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Khách sỉ bắt buộc nhập tên công ty",
          path: ["company_name"],
        });
      }
      if (!String(value.otp_code || "").trim() || String(value.otp_code).length !== 6) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Mã xác thực OTP gồm 6 chữ số là bắt buộc cho khách sỉ",
          path: ["otp_code"],
        });
      }
    }
  });

export type RegisterFormValues = z.infer<typeof registerSchema>;

export const buildRegisterPayload = (values: RegisterFormValues): RegisterPayload => {
  const payload: RegisterPayload = {
    full_name: values.full_name.trim(),
    phone: values.phone.trim(),
    password: values.password,
    customer_type: values.customer_type,
  };

  if (values.email && values.email.trim()) {
    payload.email = values.email.trim();
  }

  if (values.customer_type === "wholesale") {
    payload.company_name = String(values.company_name || "").trim();
    if (values.tax_code) payload.tax_code = String(values.tax_code).trim();
    if (values.otp_code) payload.otp_code = String(values.otp_code).trim();
  }

  return payload;
};
