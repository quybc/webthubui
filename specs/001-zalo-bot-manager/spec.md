# Feature Specification: Quản lý Bot Zalo & Báo cáo Chiến lược AI (Human-in-the-Loop)

**Feature Branch / Directory**: `specs/001-zalo-bot-manager`  
**Created**: 2026-12-30  
**Status**: Approved for Implementation  

## Overview
Xây dựng hệ thống giám sát lỗi web và cố vấn chiến lược/ý tưởng marketing hằng ngày sử dụng **Zalo Bot Platform** (`https://bot-api.zaloplatforms.com/bot<BOT_TOKEN>/<method>`), kèm màn hình **Quản lý Bot Zalo & AI** nằm trong mục **Kết nối & Tích hợp** của trang quản trị `/quan-li-thu-bui-shop`.

**Nguyên tắc cốt lõi:** AI chỉ đọc, tổng hợp lỗi hệ thống và đề xuất chiến lược/chương trình marketing. Mọi hành động thay đổi dữ liệu hoặc gửi tin đều phải chờ chủ shop duyệt (`DUYET <id>`) qua Zalo Bot hoặc trên trang Quản trị mới được thực thi.

## User Stories

### US1 (P1): Cấu hình & Quản lý Bot Zalo trong mục Kết nối & Tích hợp
- Chủ shop có thể mở mục **Kết nối & Tích hợp → Quản lý Bot Zalo & AI** để nhập `Bot Token`, `Secret Token`, chọn chế độ **Polling (`getUpdates`)** hoặc **Webhook (`setWebhook`)**.
- Giao diện hiển thị sẵn Webhook URL, hỗ trợ kiểm tra kết nối Bot (`getMe`), quét nhanh `chat_id` từ tin nhắn gần nhất, đồng bộ/xóa Webhook lên Zalo, và cấu hình giờ gửi báo cáo hằng ngày.

### US2 (P1): Thu thập lỗi hệ thống & Báo cáo ngày gửi về Zalo Bot
- Hệ thống tự động ghi nhận lỗi API 500, lỗi AI Chatbot (hết quota/timeout), lỗi làm mới Zalo OA token vào bảng `system_error_logs`.
- Theo lịch hằng ngày (hoặc khi admin bấm gửi ngay / nhắn `BAOCAO`), hệ thống tổng hợp sức khỏe web + số liệu bán hàng/tồn kho/khách hàng, dùng AI (có fallback rule-based nếu AI lỗi) soạn báo cáo ngắn gọn và gửi qua Zalo Bot.

### US3 (P1): Hàng đợi Đề xuất Marketing/Hệ thống & Duyệt 2 chiều
- Mỗi chương trình marketing hoặc xử lý hệ thống được lưu vào `ai_approval_proposals` ở trạng thái `pending` (tự hết hạn sau 24 giờ).
- Chủ shop nhắn `DUYET <id>` / `TUCHOI <id>` trên Zalo Bot (chỉ chấp nhận `chat_id`/`from.id` trong danh sách Admin) hoặc bấm Duyệt/Từ chối trên trang Admin.
- Chỉ các hành động nằm trong danh sách trắng (làm mới Zalo ZNS token, tạo bản nháp voucher, chạy preview chiến dịch ZNS, ẩn sản phẩm hết hàng, lưu ý tưởng nội dung) mới được thực thi khi duyệt.

## Functional Requirements
- **FR-001**: Lưu `ZALO_BOT_TOKEN` và `ZALO_BOT_WEBHOOK_SECRET` dưới dạng secret được che khi trả về API Admin.
- **FR-002**: Hỗ trợ cả `polling` (`getUpdates`) cho môi trường local/không HTTPS và `webhook` (`POST /api/zalo-bot/webhook` kiểm tra `X-Bot-Api-Secret-Token` bằng `timingSafeEqual`) cho production.
- **FR-003**: Khóa `refreshAccessTokenIfNeeded` trong `zalo.service.js` chống gọi trùng `refresh_token` đồng thời và ghi log lỗi token khi thất bại.
- **FR-004**: Tự động chia nhỏ tin nhắn Zalo Bot nếu vượt quá giới hạn 2000 ký tự và xử lý rate limit (`error_code = -32`).
- **FR-005**: Không bao giờ gửi SĐT khách hàng thô hoặc secret key lên API AI bên ngoài khi tạo tóm tắt báo cáo ngày.
