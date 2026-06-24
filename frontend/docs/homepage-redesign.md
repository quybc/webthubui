# Tài liệu triển khai homepage theo Figma

## 1) Phạm vi triển khai

- Thiết kế lại trang chủ theo hướng e-commerce hiện đại dựa trên file Figma tham chiếu.
- Chuẩn hóa các khối:
  - Header + top promo bar + navigation
  - Hero banner + promo cards
  - Flash sale section
  - Quick search, danh mục nổi bật
  - Product showcase (bán chạy, sản phẩm mới)
  - CTA blocks
  - Footer

## 2) Cấu trúc code đã cập nhật

- `src/app/page.tsx`
  - Dữ liệu homepage từ API `/api/products`
  - Mapping giá/ảnh chuẩn cho card sản phẩm
  - Tổ chức các section theo layout mới
- `src/components/layout/header.tsx`
  - Thêm top promo bar
  - Giữ search + cart + account actions
- `src/components/layout/navbar.tsx`
  - Navigation menu chính
- `src/components/layout/footer.tsx`
  - Footer mở rộng với badge trust
- `next.config.ts`
  - Cho phép Next Image tải ảnh từ backend uploads

## 3) Quy ước maintain

- Khi thêm section mới trên homepage:
  - Ưu tiên tách thành shared component nếu section dùng lại được.
  - Giữ spacing theo hệ thống 4/8/12/16/24/32.
- Khi chỉnh giá sản phẩm:
  - Luôn dùng dữ liệu chuẩn hóa từ API mapper trước khi render card.
- Khi chỉnh ảnh:
  - Ảnh upload backend cần đi qua resolver URL để tránh path tương đối.
- Khi thêm animation:
  - Chỉ dùng transition nhẹ (opacity/transform), tránh animation nặng gây giật.

## 4) SEO và accessibility checklist

- Có metadata title/description/canonical/openGraph ở page.
- Ảnh dùng `next/image` với `alt` có nghĩa.
- CTA có nhãn rõ ràng và tab-focus được.
- Màu chữ và nền đảm bảo tương phản dễ đọc.
- Heading theo hierarchy (H1/H2/H3) nhất quán.

## 5) Performance checklist

- Ưu tiên load ảnh tối ưu bằng `next/image`.
- Dùng dynamic import với component nặng (slider).
- Tránh fetch dư thừa, gom dữ liệu homepage từ một endpoint chính.
- Hạn chế re-render bằng cấu trúc dữ liệu đơn giản và mapping tập trung.

## 6) Deployment checklist

- Cấu hình biến môi trường:
  - `NEXT_PUBLIC_API_URL`
- Build production:
  - `npm run lint`
  - `npm run build`
- Kiểm tra sau deploy:
  - Hero/banner hiển thị đúng
  - Flash sale đúng giá và đúng ảnh
  - Header/footer responsive ổn trên mobile/tablet/desktop
  - Link CTA, menu, danh mục hoạt động bình thường
