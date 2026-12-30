# Feature Specification: Phân loại & Biến thể Sản phẩm chuẩn Shopee (Màu sắc kèm ảnh + Size + Kho/Giá từng biến thể)

**Feature Directory**: `specs/002-shopee-product-variants`  
**Created**: 2026-12-30  
**Status**: Approved for Implementation  

## Overview
Nâng cấp hệ thống phân loại sản phẩm (Màu sắc, Size...) từ ô nhập text đơn giản thành quy trình chuẩn Shopee trên cả **Trang Quản trị** và **Trang Chi tiết Sản phẩm / Giỏ hàng**:
- **Admin:** Hỗ trợ tối đa 2 nhóm phân loại (ví dụ: Nhóm 1 `Màu sắc` cho phép gắn ảnh đại diện từng màu từ ảnh sản phẩm; Nhóm 2 `Size`), tự sinh bảng tổ hợp biến thể (Màu × Size) với Giá bán, Tồn kho, Mã SKU riêng và thanh áp dụng hàng loạt.
- **Shop (Mobile & Desktop):** Hiển thị các nút chọn Màu sắc có ảnh thumbnail nhỏ + tên màu, nút chọn Size, tự động làm mờ/khóa phân loại hết hàng, cập nhật Giá & Tồn kho theo đúng biến thể, chọn số lượng `- 1 +`, đổi ảnh chính khi chọn màu, và hỗ trợ Bottom Sheet chọn phân loại trên mobile giống Shopee.
- **Giỏ hàng & Đặt hàng:** Lưu chính xác `product_variant_id`, đồng bộ giá và trừ đúng tồn kho biến thể khi đặt hàng.
