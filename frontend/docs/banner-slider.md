# Banner lớn trang chủ

## Mục tiêu

- Thay 3 khung hero cũ bằng 1 banner carousel lớn.
- Tối đa 5 ảnh campaign.
- Tự động chuyển ảnh + điều khiển prev/next + indicator dots.
- Quản lý upload trực tiếp từ admin.

## Luồng dữ liệu

- Public homepage gọi `GET /api/banners` để lấy banner active.
- Admin gọi:
  - `GET /api/banners/admin`
  - `POST /api/banners/upload` (multipart `images`)
  - `PUT /api/banners/:id` (toggle active / metadata)
  - `DELETE /api/banners/:id`

## Validation upload

- Định dạng: JPEG/PNG/WebP.
- Kích thước file: tối đa 5MB/ảnh.
- Độ phân giải: tối thiểu 1920x1080.
- Số lượng active: tối đa 5 banner.

## Bảo trì

- Nếu đổi giới hạn số banner/file size/dimension, cập nhật đồng bộ:
  - `backend/src/routes/banner.routes.js`
  - `backend/src/services/banner.service.js`
  - `frontend/src/features/banner/banner.contract.ts`
- Khi thay style slider, ưu tiên chỉnh trong `hero-banner-slider.tsx`.

## Deployment checklist

- Chạy:
  - `backend: npm install && npm test`
  - `frontend: npm run lint && npm test && npm run build`
- Kiểm tra thư mục upload:
  - `backend/uploads/banners`
- Kiểm tra thực tế:
  - Upload ảnh 1920x1080 thành công
  - Upload ảnh sai định dạng bị chặn
  - Slider tự chạy + prev/next + dots hoạt động
