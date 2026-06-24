import { z } from "zod";

export const adminProductFormSchema = z
  .object({
    name: z.string().min(2, "Tên sản phẩm tối thiểu 2 ký tự"),
    description: z.string().optional(),
    original_price: z.coerce.number().positive("Giá gốc phải lớn hơn 0"),
    price_retail: z.coerce.number().positive("Giá lẻ phải lớn hơn 0"),
    price_wholesale: z.coerce.number().positive("Giá sỉ phải lớn hơn 0"),
    isFlashSale: z.boolean(),
    applyForWholesale: z.boolean(),
    applyForRetail: z.boolean(),
    discountPercent: z.coerce.number().min(0, "Phần trăm giảm không hợp lệ").max(100, "Tối đa 100%"),
    category_id: z.coerce.number().int().positive("Vui lòng chọn category"),
    stock: z.coerce.number().int().min(0, "Tồn kho không hợp lệ"),
  })
  .superRefine((values, ctx) => {
    if (values.price_retail < values.original_price) {
      ctx.addIssue({
        code: "custom",
        message: "Giá lẻ không được thấp hơn giá gốc",
        path: ["price_retail"],
      });
    }
    if (values.price_wholesale < values.original_price) {
      ctx.addIssue({
        code: "custom",
        message: "Giá sỉ không được thấp hơn giá gốc",
        path: ["price_wholesale"],
      });
    }
    if (values.price_wholesale > values.price_retail) {
      ctx.addIssue({
        code: "custom",
        message: "Giá sỉ phải nhỏ hơn hoặc bằng giá lẻ",
        path: ["price_wholesale"],
      });
    }

    if (values.isFlashSale) {
      if (!values.applyForWholesale && !values.applyForRetail) {
        ctx.addIssue({
          code: "custom",
          message: "Vui lòng chọn đối tượng áp dụng flash sale",
          path: ["discountPercent"],
        });
      }
      if (values.discountPercent <= 0) {
        ctx.addIssue({
          code: "custom",
          message: "Vui lòng nhập phần trăm giảm giá lớn hơn 0",
          path: ["discountPercent"],
        });
      }
    }
  });

export type AdminProductFormInput = z.input<typeof adminProductFormSchema>;
export type AdminProductFormValues = z.output<typeof adminProductFormSchema>;

export const buildAdminProductPayload = (
  values: AdminProductFormValues,
  images: File[],
  coverImageValue: string | null,
) => {
  const formData = new FormData();
  formData.append("name", values.name);
  formData.append("description", values.description || "");
  formData.append("original_price", String(values.original_price));
  formData.append("price_retail", String(values.price_retail));
  formData.append("price_wholesale", String(values.price_wholesale));
  formData.append("isFlashSale", String(values.isFlashSale));
  formData.append("applyForWholesale", String(values.applyForWholesale));
  formData.append("applyForRetail", String(values.applyForRetail));
  formData.append("discountPercent", String(values.discountPercent || 0));
  formData.append("category_id", String(values.category_id));
  formData.append("stock", String(values.stock));
  if (coverImageValue) formData.append("cover_image", coverImageValue);
  for (const file of images) formData.append("images", file);
  return formData;
};
