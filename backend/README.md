# E-commerce REST API (Retail + Wholesale)

## Setup

1. Create PostgreSQL database (example):

```sql
CREATE DATABASE webthubuishop;
```

2. Copy env file:

```bash
cp .env.example .env
```

If your PostgreSQL requires SSL (common on managed DB), set:

- `DB_SSL=true`

Optional: bootstrap an admin account by setting:

- `ADMIN_PHONE`
- `ADMIN_PASSWORD`
- `ADMIN_FULL_NAME`

3. Install & run:

```bash
npm install
npm run dev
```

Server runs at `http://localhost:4000` (default).

## API examples

## Endpoint list

### Authentication

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`

### User management (ADMIN)

- `GET /api/users`
- `GET /api/users/:id`
- `PUT /api/users/:id`
- `DELETE /api/users/:id`

### Wholesale

- `POST /api/wholesale/register`
- `GET /api/wholesale/applications` (ADMIN)
- `PUT /api/wholesale/approve/:id` (ADMIN)
- `PUT /api/wholesale/reject/:id` (ADMIN)

### Product management

- `GET /api/products`
- `GET /api/products/:id`
- `POST /api/products` (ADMIN)
- `PUT /api/products/:id` (ADMIN)
- `DELETE /api/products/:id` (ADMIN)

### Category management

- `GET /api/categories`
- `POST /api/categories` (ADMIN)
- `PUT /api/categories/:id` (ADMIN)
- `DELETE /api/categories/:id` (ADMIN)

### Cart

- `GET /api/cart`
- `POST /api/cart/add`
- `PUT /api/cart/update`
- `DELETE /api/cart/remove`

### Orders

- `POST /api/orders`
- `GET /api/orders`
- `GET /api/orders/:id`

### Auth

Register (retail):

```bash
curl -X POST http://localhost:4000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"full_name":"Retail User","email":"retail@test.com","password":"123456"}'
```

Login:

```bash
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"retail@test.com","password":"123456"}'
```

Logout (stateless JWT):

```bash
curl -X POST http://localhost:4000/api/auth/logout \
  -H "Authorization: Bearer <TOKEN>"
```

### Wholesale

Register wholesale (creates a wholesale application):

```bash
curl -X POST http://localhost:4000/api/wholesale/register \
  -H "Content-Type: application/json" \
  -d '{"full_name":"Wholesale User","email":"wholesale@test.com","password":"123456","company_name":"ACME","tax_code":"123"}'
```

List applications (admin only):

```bash
curl -X GET http://localhost:4000/api/wholesale/applications \
  -H "Authorization: Bearer <ADMIN_TOKEN>"
```

Approve application (admin only):

```bash
curl -X PUT http://localhost:4000/api/wholesale/approve/1 \
  -H "Authorization: Bearer <ADMIN_TOKEN>"
```

### Products

Get products (public; retail price by default):

```bash
curl http://localhost:4000/api/products
```

Create product (admin only; upload images):

```bash
curl -X POST http://localhost:4000/api/products \
  -H "Authorization: Bearer <ADMIN_TOKEN>" \
  -F "name=Product A" \
  -F "description=Desc" \
  -F "price_retail=100" \
  -F "price_wholesale=90" \
  -F "stock=10" \
  -F "brand=BrandX" \
  -F "category_id=1" \
  -F "images=@./demo.jpg"
```

Giới hạn ảnh sản phẩm:

- Mỗi sản phẩm tối đa `5` ảnh khi tạo hoặc cập nhật.
- API sẽ trả lỗi `400` với message `Tối đa 5 ảnh cho mỗi sản phẩm` nếu vượt giới hạn.
- Cần gửi multipart field `images` với số lượng file không vượt quá 5.

### Cart

Add to cart:

```bash
curl -X POST http://localhost:4000/api/cart/add \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"product_id":1,"quantity":2}'
```

### Orders

Create order from items:

```bash
curl -X POST http://localhost:4000/api/orders \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"shipping_address":"HCM","items":[{"product_id":1,"quantity":2}]}'
```

## Notes

- Retail users always see `price_retail`.
- Wholesale users see `price_wholesale` only when `wholesale_approved=true`.
- Tables are created via Sequelize `sync()` on server start.
