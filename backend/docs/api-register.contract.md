# API Contract - Đăng ký tài khoản

## Endpoint

- `POST /api/auth/register`

## Mục tiêu

- Dùng **một endpoint thống nhất** cho cả khách lẻ và khách sỉ.
- Frontend bắt buộc gửi `customer_type` để backend phân nhánh xử lý.

## Request Body

```json
{
  "full_name": "Nguyen Van A",
  "email": "a@example.com",
  "password": "123456",
  "customer_type": "retail",
  "company_name": "ABC Co",
  "tax_code": "0123456789"
}
```

## Field Rules

- `full_name`: string, bắt buộc
- `email`: string, bắt buộc
- `password`: string, bắt buộc
- `customer_type`: enum bắt buộc: `retail` | `wholesale`
- `company_name`: string, bắt buộc nếu `customer_type = wholesale`
- `tax_code`: string, tuỳ chọn

## Success Response

```json
{
  "success": true,
  "message": "success",
  "data": {}
}
```

## Error Response

```json
{
  "success": false,
  "message": "customer_type must be one of: retail, wholesale"
}
```

## Ghi chú đồng bộ FE/BE

- Frontend form đăng ký hiển thị lựa chọn:
  - `Khách lẻ` -> gửi `customer_type: "retail"`
  - `Khách sỉ` -> gửi `customer_type: "wholesale"`
- Nếu thiếu hoặc sai `customer_type`, backend trả `400` với message cụ thể.
