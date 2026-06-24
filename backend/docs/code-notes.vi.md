# Tài liệu ghi chú mã nguồn Backend (Node.js/Express/MySQL/Sequelize)

Tài liệu này được tạo bằng cách đọc và phân tích toàn bộ mã nguồn trong thư mục `backend/`. Mục tiêu: mô tả chi tiết **từng hàm** (kể cả helper, middleware, handler inline) gồm: tên hàm, tham số, kiểu trả về (mô tả), chức năng, luồng xử lý, điều kiện kiểm tra, ngoại lệ, và các hàm được gọi bên trong.

## 1) Cấu trúc thư mục `backend/`

```
backend/
├─ .env.example
├─ .gitignore
├─ package.json
├─ README.md
├─ docs/
│  ├─ function-notes.md
│  └─ code-notes.vi.md
└─ src/
   ├─ app.js
   ├─ server.js
   ├─ config/
   │  ├─ database.js
   │  └─ env.js
   ├─ controllers/
   │  ├─ auth.controller.js
   │  ├─ category.controller.js
   │  ├─ order.controller.js
   │  ├─ product.controller.js
   │  └─ user.controller.js
   ├─ middlewares/
   │  ├─ auth.middleware.js
   │  ├─ error.middleware.js
   │  └─ role.middleware.js
   ├─ models/
   │  ├─ cart.model.js
   │  ├─ cartItem.model.js
   │  ├─ category.model.js
   │  ├─ index.js
   │  ├─ order.model.js
   │  ├─ orderItem.model.js
   │  ├─ product.model.js
   │  ├─ role.model.js
   │  ├─ user.model.js
   │  └─ wholesaleApplication.model.js
   ├─ repositories/
   │  ├─ category.repository.js
   │  ├─ order.repository.js
   │  ├─ product.repository.js
   │  └─ user.repository.js
   ├─ routes/
   │  ├─ auth.routes.js
   │  ├─ category.routes.js
   │  ├─ order.routes.js
   │  ├─ product.routes.js
   │  └─ user.routes.js
   ├─ services/
   │  ├─ auth.service.js
   │  ├─ category.service.js
   │  ├─ order.service.js
   │  ├─ product.service.js
   │  └─ user.service.js
   └─ utils/
      ├─ appError.js
      ├─ constants.js
      └─ response.js
```

## 2) Ghi chú theo từng file

### 2.1) `src/config/env.js`

**Mục đích:** nạp biến môi trường từ `.env` và chuẩn hoá cấu hình runtime thành object `env`.

1. `dotenv.config()`
   - Tham số: không.
   - Trả về: void.
   - Chức năng: nạp biến môi trường từ file `.env` vào `process.env`.
   - Ngoại lệ: không ném trực tiếp, nhưng nếu `.env` sai định dạng có thể gây lỗi từ thư viện.

2. Vòng lặp kiểm tra `required` (inline)
   - Đầu vào: mảng `required = ["DB_HOST", "DB_NAME", "DB_USER", "JWT_SECRET"]`.
   - Trả về: void.
   - Logic:
     - Duyệt từng key; nếu thiếu `process.env[key]` thì `throw new Error(...)`.
   - Ngoại lệ:
     - `Error("Missing required env var: <KEY>")` làm server không khởi động.

3. `env` (object cấu hình export)
   - Trường chính:
     - `env.port: number`
     - `env.db: { host, port, name, user, password }`
     - `env.jwt: { secret, expiresIn }`
     - `env.cors: { origin }`
     - `env.uploadDir: string`
   - Chức năng: cung cấp cấu hình thống nhất cho toàn hệ thống.

### 2.2) `src/config/database.js`

**Mục đích:** khởi tạo Sequelize instance kết nối MySQL.

1. `new Sequelize(database, username, password, options)`
   - Đầu vào: lấy từ `env.db.*`.
   - Trả về: `sequelize` (Sequelize instance).
   - Logic:
     - `dialect: "mysql"`, `logging: false`, cấu hình pool.
   - Ngoại lệ:
     - Khi dùng `sequelize.authenticate()` ở runtime có thể lỗi kết nối (host/user/password sai, DB không tồn tại, network...).

### 2.3) `src/utils/response.js`

**Mục đích:** chuẩn hoá format response theo yêu cầu.

1. `sendSuccess(res, data = {}, message = "success", statusCode = 200)`
   - Tham số:
     - `res: Express.Response`
     - `data: any` (mặc định `{}`)
     - `message: string` (mặc định `"success"`)
     - `statusCode: number` (mặc định `200`)
   - Trả về: `Express.Response` (kết quả `res.status(...).json(...)`).
   - Chức năng:
     - Trả JSON `{ success: true, message, data }` với HTTP status tương ứng.
   - Ngoại lệ:
     - Thường không ném; lỗi có thể xảy ra nếu response đã gửi trước đó.
   - Hàm gọi bên trong: `res.status`, `res.json`.

2. `sendError(res, message = "error", statusCode = 400)`
   - Tham số:
     - `res: Express.Response`
     - `message: string`
     - `statusCode: number`
   - Trả về: `Express.Response`.
   - Chức năng:
     - Trả JSON `{ success: false, message }`.
   - Hàm gọi bên trong: `res.status`, `res.json`.

### 2.4) `src/utils/appError.js`

**Mục đích:** chuẩn hoá lỗi nghiệp vụ có kèm HTTP status.

1. `class AppError extends Error`

2. `constructor(message, statusCode = 400)`
   - Tham số:
     - `message: string`
     - `statusCode: number` (mặc định 400)
   - Trả về: instance `AppError`.
   - Chức năng:
     - Gán `this.statusCode` để middleware lỗi dùng làm HTTP status.
     - Gán `this.isOperational = true` để phân biệt lỗi nghiệp vụ (nếu cần mở rộng).
   - Ngoại lệ: không.

### 2.5) `src/utils/constants.js`

**Mục đích:** tập trung hoá hằng số role.

1. `ROLES` (object)
   - `ADMIN`, `RETAIL_CUSTOMER`, `WHOLESALE_CUSTOMER`.
   - Không có hàm.

### 2.6) `src/middlewares/error.middleware.js`

**Mục đích:** xử lý lỗi tập trung, trả response theo chuẩn.

1. `errorMiddleware(err, req, res, next)`
   - Kiểu: Express error middleware `(err, req, res, next) => Response`.
   - Tham số:
     - `err: any` (có thể là `AppError` hoặc lỗi khác)
     - `req: Express.Request`
     - `res: Express.Response`
     - `next: Express.NextFunction` (không dùng trong implementation hiện tại)
   - Trả về: `Express.Response`.
   - Logic:
     - `statusCode = err?.statusCode || 500`
     - `message = err?.message || "Internal Server Error"`
     - gọi `sendError(res, message, statusCode)`.
   - Ngoại lệ:
     - Không ném; nếu response đã gửi trước có thể phát sinh warning từ Express.
   - Hàm gọi bên trong: `sendError`.

### 2.7) `src/middlewares/role.middleware.js`

**Mục đích:** middleware phân quyền theo role.

1. `authorizeRoles(...allowedRoles)`
   - Tham số:
     - `...allowedRoles: string[]` (ví dụ `ROLES.ADMIN`)
   - Trả về: `middleware(req,res,next)`.
   - Logic:
     - Trả về hàm middleware đóng (closure) giữ danh sách `allowedRoles`.

2. Middleware trả về `(req, res, next)`
   - Tham số:
     - `req.user?.role` phải tồn tại (được set bởi `authenticate`).
   - Trả về: void (gọi `next`).
   - Điều kiện kiểm tra:
     - Nếu thiếu `role` → `next(new AppError("Unauthorized", 401))`.
     - Nếu `role` không thuộc `allowedRoles` → `next(new AppError("Forbidden", 403))`.
     - Hợp lệ → `next()`.
   - Ngoại lệ:
     - Tạo `AppError` và đẩy sang error middleware.
   - Hàm gọi bên trong: `next`, `allowedRoles.includes`.

### 2.8) `src/middlewares/auth.middleware.js`

**Mục đích:** xác thực JWT, gắn `req.user` cho request; có chế độ optional cho endpoint public.

1. `parseBearerToken(req)`
   - Tham số: `req: Express.Request`.
   - Trả về: `string | null`.
   - Chức năng:
     - Đọc `req.headers.authorization`.
     - Parse format `Bearer <token>`.
   - Điều kiện kiểm tra:
     - Không có header → `null`.
     - Sai schema (không phải Bearer) hoặc thiếu token → `null`.
   - Ngoại lệ: không.
   - Hàm gọi bên trong: `String.split(" ")`.

2. `authenticate(req, res, next)`
   - Kiểu: async middleware.
   - Tham số: `(req, res, next)`.
   - Trả về: `Promise<void>` (thực tế trả `next(...)`).
   - Logic xử lý:
     - Lấy token bằng `parseBearerToken`.
     - Nếu không có token → `Unauthorized (401)`.
     - `jwt.verify(token, env.jwt.secret)` lấy payload; dùng `payload.sub` làm `userId`.
     - `userRepository.findByIdWithRole(userId)` để lấy user + role.
     - Nếu user không tồn tại hoặc `!user.is_active` → `Unauthorized`.
     - Gán `req.user = { id, email, role, wholesaleApproved }`.
     - `next()`.
   - Ngoại lệ:
     - JWT invalid/expired → catch → `Unauthorized`.
     - Lỗi DB (Sequelize) khi query user → catch → `Unauthorized` (hiện đang map chung, không phân biệt nguyên nhân).
   - Hàm gọi bên trong: `parseBearerToken`, `jwt.verify`, `userRepository.findByIdWithRole`, `next`.

3. `optionalAuthenticate(req, res, next)`
   - Kiểu: async middleware.
   - Trả về: `Promise<void>`.
   - Logic:
     - Nếu không có token → `next()` (không lỗi).
     - Nếu token hợp lệ và user hợp lệ → set `req.user` tương tự `authenticate`.
     - Nếu token/user không hợp lệ → bỏ qua và `next()`.
   - Ngoại lệ:
     - JWT/DB lỗi đều bị swallow (không raise), phù hợp endpoint public.

### 2.9) `src/controllers/auth.controller.js`

**Mục đích:** controller chỉ nhận request, gọi service, trả response.

1. `register(req, res, next)`
   - Đầu vào: `req.body` chứa `{ full_name, email, password }`.
   - Trả về: `Express.Response`.
   - Logic:
     - Gọi `authService.registerRetail(req.body)`.
     - Trả `sendSuccess(..., 201)`.
   - Ngoại lệ:
     - Bất kỳ lỗi từ service → `next(err)`.
   - Hàm gọi bên trong: `authService.registerRetail`, `sendSuccess`, `next`.

2. `login(req, res, next)`
   - Đầu vào: `req.body` `{ email, password }`.
   - Trả về: response chứa `{ token, user }`.
   - Hàm gọi: `authService.login`.

3. `logout(req, res, next)`
   - Đầu vào: user đã authenticate (route có middleware).
   - Trả về: success rỗng.
   - Lưu ý: JWT stateless nên logout chỉ trả OK.

### 2.10) `src/controllers/user.controller.js`

1. `getUsers(req, res, next)`
   - Đầu vào: `req.query` có thể gồm `page`, `limit`, `search`.
   - Trả về: `{ rows, count, page, limit }`.
   - Hàm gọi: `userService.listUsers`.

2. `getUserById(req, res, next)`
   - Đầu vào: `req.params.id`.
   - Trả về: user (safe fields).
   - Hàm gọi: `userService.getUser`.

3. `updateUser(req, res, next)`
   - Đầu vào: `req.params.id`, `req.body` (các field cho phép).
   - Trả về: user sau cập nhật.
   - Hàm gọi: `userService.updateUser`.

4. `deleteUser(req, res, next)`
   - Đầu vào: `req.params.id`.
   - Trả về: `{}`.
   - Hàm gọi: `userService.deleteUser`.

5. `registerWholesale(req, res, next)`
   - Đầu vào: `req.body` `{ full_name, email, password, company_name, tax_code? }`.
   - Trả về: `{ user, application }`.
   - Hàm gọi: `userService.registerWholesale`.

6. `getWholesaleApplications(req, res, next)`
   - Trả về: danh sách application kèm user.
   - Hàm gọi: `userService.listWholesaleApplications`.

7. `approveWholesale(req, res, next)`
   - Đầu vào: `req.params.id` = applicationId.
   - Trả về: `{ application, user }`.
   - Hàm gọi: `userService.approveWholesale`.

8. `rejectWholesale(req, res, next)`
   - Đầu vào: `req.params.id`, `req.body.note?`.
   - Trả về: application sau reject.
   - Hàm gọi: `userService.rejectWholesale`.

### 2.11) `src/controllers/category.controller.js`

1. `getCategories(req, res, next)`
   - Trả về: danh sách category.
   - Hàm gọi: `categoryService.listCategories`.

2. `createCategory(req, res, next)`
   - Đầu vào: `req.body` `{ name, slug?, description? }`.
   - Trả về: category mới.
   - Hàm gọi: `categoryService.createCategory`.

3. `updateCategory(req, res, next)`
   - Đầu vào: `req.params.id`, `req.body`.
   - Trả về: category sau update.
   - Hàm gọi: `categoryService.updateCategory`.

4. `deleteCategory(req, res, next)`
   - Đầu vào: `req.params.id`.
   - Trả về: `{}`.
   - Hàm gọi: `categoryService.deleteCategory`.

### 2.12) `src/controllers/product.controller.js`

1. `getProducts(req, res, next)`
   - Đầu vào: `req.user` có thể tồn tại (do `optionalAuthenticate`).
   - Trả về: danh sách product với `price` đã resolve theo user.
   - Hàm gọi: `productService.listProducts`.

2. `getProductById(req, res, next)`
   - Đầu vào: `req.params.id`.
   - Trả về: product với `price` đã resolve.
   - Hàm gọi: `productService.getProduct`.

3. `createProduct(req, res, next)`
   - Đầu vào:
     - `req.files` (multer) từ field `images`.
     - `req.body` chứa thông tin sản phẩm.
   - Trả về: product vừa tạo.
   - Logic:
     - Map `req.files` → url `/${env.uploadDir}/products/<filename>`.
     - Merge vào payload và gọi `productService.createProduct(payload)`.
   - Ngoại lệ:
     - Lỗi validate từ service (thiếu field, sai category_id).
   - Hàm gọi: `productService.createProduct`, `sendSuccess`.

4. `updateProduct(req, res, next)`
   - Đầu vào: `req.params.id`, `req.body`, `req.files?`.
   - Logic:
     - Nếu có file upload → ghi đè `payload.images`.
     - Gọi `productService.updateProduct(id, payload)`.

5. `deleteProduct(req, res, next)`
   - Đầu vào: `req.params.id`.
   - Gọi `productService.deleteProduct`.

### 2.13) `src/controllers/order.controller.js`

1. `getCart(req, res, next)`
   - Đầu vào: `req.user.id`.
   - Trả về: cart + items.
   - Hàm gọi: `orderService.getCart`.

2. `addToCart(req, res, next)`
   - Đầu vào: `req.body` `{ product_id, quantity }`.
   - Trả về: cart sau cập nhật.
   - Hàm gọi: `orderService.addToCart`.

3. `updateCartItem(req, res, next)`
   - Đầu vào: `req.body` `{ product_id, quantity }`.
   - Trả về: cart sau cập nhật.
   - Hàm gọi: `orderService.updateCartItem`.

4. `removeCartItem(req, res, next)`
   - Đầu vào: `req.body` `{ product_id }`.
   - Trả về: cart sau cập nhật.
   - Hàm gọi: `orderService.removeCartItem`.

5. `createOrder(req, res, next)`
   - Đầu vào:
     - `req.body.shipping_address?`
     - `req.body.items?: [{ product_id, quantity }]`
     - `req.body.use_cart?: boolean` (true để lấy items từ cart)
   - Trả về: order kèm items.
   - Hàm gọi: `orderService.createOrder`.

6. `getOrders(req, res, next)`
   - Logic:
     - ADMIN → thấy toàn bộ.
     - User thường → chỉ thấy order của chính mình.
   - Hàm gọi: `orderService.listOrders`.

7. `getOrderById(req, res, next)`
   - Đầu vào: `req.params.id`.
   - Logic:
     - ADMIN → ok.
     - User thường → chỉ được xem order của mình.
   - Hàm gọi: `orderService.getOrder`.

### 2.14) `src/routes/auth.routes.js`

**Mục đích:** định nghĩa endpoint auth.

1. `express.Router()`
   - Trả về: router.

2. Route handlers (tham chiếu controller)
   - `POST /register` → `authController.register`.
   - `POST /login` → `authController.login`.
   - `POST /logout` → `authenticate` → `authController.logout`.

### 2.15) `src/routes/user.routes.js`

1. `express.Router()`
2. User admin endpoints
   - Các route đều chain: `authenticate` → `authorizeRoles(ADMIN)` → controller.
3. Wholesale endpoints
   - `POST /wholesale/register` là public.
   - Các route list/approve/reject là admin-only.

### 2.16) `src/routes/category.routes.js`

1. `GET /categories` public.
2. CRUD còn lại admin-only qua `authenticate` + `authorizeRoles(ADMIN)`.

### 2.17) `src/routes/product.routes.js`

1. `storage = multer.diskStorage({ destination, filename })`
   - `destination(req, file, cb)`
     - Trả về: gọi `cb(null, path.join(env.uploadDir, "products"))`.
     - Chức năng: lưu file vào thư mục uploads theo cấu hình.
     - Ngoại lệ: nếu folder không tồn tại sẽ lỗi khi write; folder được đảm bảo bởi `server.js`.
   - `filename(req, file, cb)`
     - Logic:
       - Sanitize tên file `safe = file.originalname.replace(...)`.
       - Tạo tên mới `Date.now()_<safe>`.

2. `upload = multer({ storage })`

3. `GET /products` và `GET /products/:id`
   - Dùng `optionalAuthenticate` để có thể resolve giá theo token nếu client gửi token.

4. `POST/PUT /products` admin-only
   - Dùng `upload.array("images", 10)` để nhận tối đa 10 ảnh.

### 2.18) `src/routes/order.routes.js`

1. Nhóm `/cart` đều yêu cầu `authenticate`.
2. Nhóm `/orders` đều yêu cầu `authenticate`.

### 2.19) `src/services/auth.service.js`

1. `toSafeUser(userWithRole)`
   - Tham số: `userWithRole` là Sequelize instance `User` đã include `Role`.
   - Trả về: object user an toàn (không có `password_hash`).
   - Logic: pick field, convert boolean, map `role`.

2. `registerRetail(payload)`
   - Đầu vào: `{ full_name, email, password }`.
   - Trả về: `Promise<SafeUser>`.
   - Điều kiện kiểm tra:
     - Thiếu field → `AppError(400)`.
     - Email trùng → `AppError(409)`.
   - Logic:
     - Lấy/ tạo role `RETAIL_CUSTOMER`.
     - Hash password với `bcrypt.hash(password, 10)`.
     - Tạo user (wholesale_approved=false).
     - Query lại user include role và `toSafeUser`.
   - Hàm gọi: `userRepository.findByEmail`, `userRepository.createRoleIfMissing`, `bcrypt.hash`, `userRepository.create`, `userRepository.findByIdWithRole`, `toSafeUser`.

3. `login(payload)`
   - Đầu vào: `{ email, password }`.
   - Trả về: `Promise<{ token: string, user: SafeUser }>`.
   - Điều kiện kiểm tra:
     - Thiếu field → `AppError(400)`.
     - User không tồn tại hoặc inactive → `AppError(401)`.
     - Sai password → `AppError(401)`.
   - Logic:
     - `bcrypt.compare` để verify.
     - Ký JWT với `sub = user.id`, secret từ env.
   - Hàm gọi: `userRepository.findByEmail`, `bcrypt.compare`, `userRepository.findByIdWithRole`, `jwt.sign`, `toSafeUser`.

4. `logout()`
   - Trả về: `Promise<boolean>`.
   - Chức năng: hiện tại chỉ trả `true` (JWT stateless).

### 2.20) `src/services/user.service.js`

1. `seedRoles()`
   - Trả về: `Promise<number>` = số role vừa tạo.
   - Logic:
     - Duyệt 3 role; nếu chưa có → tạo.
   - Hàm gọi: `userRepository.findRoleByName`, `userRepository.createRoleIfMissing`.

2. `listUsers(query)`
   - Đầu vào: `{ page?, limit?, search? }`.
   - Trả về: `Promise<{ rows, count, page, limit }>`.
   - Logic:
     - Lấy `result = userRepository.list(query)`.
     - Map `result.rows` thành safe fields.

3. `getUser(id)`
   - Đầu vào: `id` (string/number).
   - Trả về: `Promise<SafeUser>`.
   - Ngoại lệ: không có user → `AppError(404)`.

4. `updateUser(id, payload)`
   - Đầu vào:
     - `payload` hỗ trợ: `full_name`, `phone`, `address`, `is_active`, `wholesale_approved`, `password`, `role`.
   - Trả về: `Promise<SafeUser>`.
   - Điều kiện/ngoại lệ:
     - User không tồn tại → `AppError(404)`.
     - `payload.role` không hợp lệ → `AppError(400)`.
   - Logic:
     - Whitelist fields bằng mảng `allowed`.
     - Nếu có `password` → hash và set `password_hash`.
     - Nếu có `role` → map sang `role_id`.
     - Update và trả user include role.

5. `deleteUser(id)`
   - Trả về: `Promise<boolean>`.
   - Ngoại lệ: không xoá được (0 rows) → `AppError(404)`.

6. `registerWholesale(payload)`
   - Đầu vào: `{ full_name, email, password, company_name, tax_code? }`.
   - Trả về: `Promise<{ user, application }>`.
   - Điều kiện kiểm tra:
     - Thiếu field bắt buộc → `AppError(400)`.
     - Email trùng → `AppError(409)`.
   - Logic:
     - Tạo user role `WHOLESALE_CUSTOMER` nhưng `wholesale_approved=false`.
     - Tạo `wholesale_applications` status `pending`.

7. `listWholesaleApplications()`
   - Trả về: `Promise<Array<...>>`.
   - Logic: query include user+role và map ra DTO.

8. `approveWholesale(applicationId)`
   - Trả về: `Promise<{ application, user }>`.
   - Ngoại lệ:
     - Không có application → `AppError(404)`.
     - Application không còn pending → `AppError(409)`.
   - Logic:
     - Update application → `approved`.
     - Update user → `wholesale_approved=true`.

9. `rejectWholesale(applicationId, note)`
   - Trả về: `Promise<Application>`.
   - Ngoại lệ tương tự approve.
   - Logic:
     - Update status `rejected`, lưu `note`.
     - Ensure user `wholesale_approved=false`.

### 2.21) `src/services/category.service.js`

1. `toSlug(text)`
   - Đầu vào: `text: any`.
   - Trả về: `string`.
   - Logic:
     - Trim, lowercase, loại ký tự ngoài `[a-z0-9\s-]`, thay space thành `-`, gom `---`.
   - Ngoại lệ: không.

2. `listCategories()`
   - Trả về: `Promise<Category[]>`.
   - Hàm gọi: `categoryRepository.list`.

3. `createCategory(payload)`
   - Đầu vào: `{ name, slug?, description? }`.
   - Trả về: `Promise<Category>`.
   - Điều kiện:
     - Thiếu `name` → `AppError(400)`.
   - Logic:
     - Nếu không truyền `slug` → tự sinh bằng `toSlug(name)`.
   - Hàm gọi: `toSlug`, `categoryRepository.create`.

4. `updateCategory(id, payload)`
   - Trả về: `Promise<Category>`.
   - Ngoại lệ: không có category → `AppError(404)`.
   - Logic:
     - Merge payload với existing.
     - Nếu đổi name mà không set slug → regen slug.
   - Hàm gọi: `categoryRepository.findById`, `toSlug`, `categoryRepository.updateById`.

5. `deleteCategory(id)`
   - Trả về: `Promise<boolean>`.
   - Ngoại lệ: không xoá được → `AppError(404)`.

### 2.22) `src/services/product.service.js`

1. `parseImages(imagesText)`
   - Đầu vào: `imagesText: string | null`.
   - Trả về: `string[]`.
   - Logic:
     - Nếu null/empty → `[]`.
     - `JSON.parse`; nếu array → return, ngược lại `[]`.
     - Nếu parse lỗi → `[]`.
   - Ngoại lệ: swallow parse error.

2. `resolvePrice(product, requester)`
   - Đầu vào:
     - `product` có `price_retail`, `price_wholesale`.
     - `requester?: { role?: string, wholesaleApproved?: boolean }`.
   - Trả về: `number|string` (Sequelize DECIMAL thường là string).
   - Logic:
     - Nếu role WHOLESALE và `wholesaleApproved=true` → wholesale price.
     - Ngược lại → retail price.

3. `toProductResponse(product, requester)`
   - Trả về: DTO product.
   - Logic:
     - `price` luôn là giá đã resolve.
     - Chỉ khi requester là ADMIN mới lộ thêm `price_retail` và `price_wholesale`.
     - Parse images từ JSON text.
   - Hàm gọi: `resolvePrice`, `parseImages`.

4. `listProducts(requester)`
   - Trả về: `Promise<ProductDTO[]>`.
   - Hàm gọi: `productRepository.list`, `toProductResponse`.

5. `getProduct(id, requester)`
   - Trả về: `Promise<ProductDTO>`.
   - Ngoại lệ:
     - Không tồn tại hoặc inactive → `AppError(404)`.
   - Hàm gọi: `productRepository.findById`, `toProductResponse`.

6. `createProduct(payload)`
   - Điều kiện:
     - Bắt buộc: `name`, `price_retail`, `price_wholesale`, `stock`, `category_id`.
     - Thiếu → `AppError(400)`.
     - `category_id` không hợp lệ → `AppError(400)`.
   - Logic:
     - Chuẩn hoá `images` thành JSON string hoặc null.
   - Hàm gọi: `categoryRepository.findById`, `productRepository.create`.

7. `updateProduct(id, payload)`
   - Ngoại lệ:
     - Không có product → `AppError(404)`.
     - Nếu truyền `category_id` nhưng không tồn tại → `AppError(400)`.
   - Logic:
     - Nếu payload có `images` → dùng payload (array) hoặc `[]`.
     - Nếu không truyền → dùng lại images hiện tại (parse).
     - Update các field theo nullish coalescing.
   - Hàm gọi: `productRepository.findById`, `categoryRepository.findById`, `parseImages`, `productRepository.updateById`.

8. `deleteProduct(id)`
   - Trả về: `Promise<boolean>`.
   - Ngoại lệ: không xoá được → `AppError(404)`.
   - Hàm gọi: `productRepository.deleteById`.

### 2.23) `src/services/order.service.js`

1. `getCart(userId)`
   - Trả về: `Promise<{ id, user_id, items: [...] }>`.
   - Logic:
     - Đảm bảo cart tồn tại bằng `orderRepository.getOrCreateCart`.
     - Query cart include items+product.
     - Map về DTO.
   - Hàm gọi: `orderRepository.getOrCreateCart`, `orderRepository.getCartByUserId`.

2. `addToCart(userId, payload)`
   - Đầu vào: `{ product_id, quantity? }`.
   - Điều kiện:
     - product_id invalid hoặc quantity <= 0 → `AppError(400)`.
     - Product không tồn tại/inactive → `AppError(404)`.
   - Logic:
     - Transaction:
       - getOrCreateCart
       - upsertCartItem (cộng dồn quantity nếu đã có)
     - Trả lại cart mới nhất bằng `getCart`.
   - Hàm gọi: `productRepository.findById`, `sequelize.transaction`, `orderRepository.getOrCreateCart`, `orderRepository.upsertCartItem`, `getCart`.

3. `updateCartItem(userId, payload)`
   - Điều kiện:
     - product_id invalid hoặc quantity không hợp lệ/<=0 → `AppError(400)`.
     - Không tìm thấy cart item → `AppError(404)`.
   - Logic: update quantity trong transaction.
   - Hàm gọi: `orderRepository.updateCartItemQuantity`, `getCart`.

4. `removeCartItem(userId, payload)`
   - Điều kiện:
     - product_id invalid → `AppError(400)`.
     - Không xoá được (0 rows) → `AppError(404)`.
   - Logic: destroy row trong transaction.

5. `normalizeItems(items)`
   - Đầu vào: `items: any`.
   - Trả về: `Array<{ product_id: number, quantity: number }>`.
   - Logic:
     - Nếu không phải array hoặc empty → `[]`.
     - Map ép kiểu number và filter invalid.

6. `createOrder(requester, payload)`
   - Đầu vào:
     - `requester: { id, role, wholesaleApproved }`.
     - `payload: { shipping_address?, use_cart?, items? }`.
   - Trả về: `Promise<Order>` (Sequelize instance include `User` + `OrderItems` + `Product`).
   - Điều kiện kiểm tra:
     - Nếu không `use_cart` và `items` rỗng → `AppError(400)`.
     - Nếu `use_cart=true` nhưng cart rỗng → `AppError(400)`.
     - Product không tồn tại/inactive → `AppError(404)`.
     - Stock không đủ → `AppError(409)`.
   - Logic nghiệp vụ (transaction):
     - Xác định danh sách items: từ body hoặc từ cart.
     - Lock cart row khi đọc (tránh concurrent update) và lock product rows khi trừ tồn.
     - Tính tổng tiền theo `resolvePrice` (retail/wholesale).
     - Trừ tồn từng product (`updateProductStock`).
     - Tạo order status `pending`.
     - Bulk insert order_items.
     - Nếu dùng cart → clear cart.
     - Sau transaction: query lại order đầy đủ bằng `findOrderById`.
   - Hàm gọi: `normalizeItems`, `sequelize.transaction`, `orderRepository.getOrCreateCart`, `orderRepository.getCartByUserId`, `orderRepository.findProductsForUpdate`, `resolvePrice`, `orderRepository.updateProductStock`, `orderRepository.createOrder`, `orderRepository.createOrderItems`, `orderRepository.clearCart`, `orderRepository.findOrderById`.

7. `listOrders(requester)`
   - Trả về: `Promise<Order[]>`.
   - Logic:
     - Nếu ADMIN → `listOrdersForAdmin`.
     - Ngược lại → `listOrdersForUser(requester.id)`.
   - Hàm gọi: `orderRepository.listOrdersForAdmin`, `orderRepository.listOrdersForUser`.

8. `getOrder(id, requester)`
   - Trả về: `Promise<Order>`.
   - Ngoại lệ:
     - Không có order → `AppError(404)`.
     - Không phải admin và không phải chủ đơn → `AppError(403)`.
   - Hàm gọi: `orderRepository.findOrderById`.

### 2.24) `src/repositories/category.repository.js`

1. `list()`
   - Trả về: `Promise<Category[]>`.
   - Logic: `Category.findAll` sort `id DESC`.

2. `findById(id)`
   - Trả về: `Promise<Category|null>`.
   - Logic: `Category.findByPk`.

3. `create(payload)`
   - Trả về: `Promise<Category>`.
   - Logic: `Category.create`.

4. `updateById(id, payload)`
   - Trả về: `Promise<Category|null>`.
   - Logic:
     - `Category.update` theo `where`.
     - Query lại bằng `findById`.

5. `deleteById(id)`
   - Trả về: `Promise<number>` (số row bị xoá).
   - Logic: `Category.destroy`.

### 2.25) `src/repositories/product.repository.js`

1. `list()`
   - Trả về: `Promise<Product[]>`.
   - Logic: chỉ lấy `is_active=true`, include `Category`, sort `id DESC`.

2. `findById(id)`
   - Trả về: `Promise<Product|null>` include `Category`.

3. `create(payload)`
   - Trả về: `Promise<Product>`.

4. `updateById(id, payload)`
   - Trả về: `Promise<Product|null>` (query lại).

5. `deleteById(id)`
   - Trả về: `Promise<number>`.

### 2.26) `src/repositories/user.repository.js`

1. `findRoleByName(name)`
   - Trả về: `Promise<Role|null>`.
   - Logic: `Role.findOne(where name)`.

2. `createRoleIfMissing(name)`
   - Trả về: `Promise<Role>`.
   - Logic:
     - Tìm role theo name; có thì return.
     - Không có → `Role.create({ name })`.

3. `findByEmail(email)`
   - Trả về: `Promise<User|null>`.
   - Logic: `User.findOne(where email)`.

4. `findById(id)`
   - Trả về: `Promise<User|null>`.

5. `findByIdWithRole(id)`
   - Trả về: `Promise<User|null>` include `Role`.

6. `create(payload)`
   - Trả về: `Promise<User>`.

7. `list({ page=1, limit=20, search="" }={})`
   - Trả về: `Promise<{ rows: User[], count: number, page: number, limit: number }>`.
   - Logic:
     - Chuẩn hoá page/limit (limit tối đa 100).
     - Nếu có search → where OR theo `email` hoặc `full_name` với `LIKE %search%`.
     - `User.findAndCountAll` include Role và paginate.
   - Ngoại lệ: lỗi query Sequelize.

8. `updateById(id, payload)`
   - Trả về: `Promise<User|null>` include Role.
   - Logic: `User.update` rồi query lại `findByIdWithRole`.

9. `deleteById(id)`
   - Trả về: `Promise<number>`.

10. `createWholesaleApplication(payload)`
    - Trả về: `Promise<WholesaleApplication>`.

11. `listWholesaleApplications()`
    - Trả về: `Promise<WholesaleApplication[]>` include user + role.

12. `findWholesaleApplicationById(id)`
    - Trả về: `Promise<WholesaleApplication|null>` include user + role.

13. `updateWholesaleApplicationById(id, payload)`
    - Trả về: `Promise<WholesaleApplication|null>` (query lại bằng `findWholesaleApplicationById`).

### 2.27) `src/repositories/order.repository.js`

1. `getOrCreateCart(userId, options = {})`
   - Trả về: `Promise<Cart>`.
   - Logic:
     - Tìm cart theo `user_id`.
     - Không có → `Cart.create`.
   - Ghi chú: `options` thường chứa `{ transaction }` để chạy trong transaction.

2. `getCartByUserId(userId, options = {})`
   - Trả về: `Promise<Cart|null>` include CartItems + Product.
   - Ghi chú: có thể truyền `lock`/`transaction` để đảm bảo nhất quán.

3. `upsertCartItem(cartId, productId, quantity, transaction)`
   - Trả về: `Promise<CartItem>`.
   - Logic:
     - Find cart item theo `(cart_id, product_id)` với lock update nếu có transaction.
     - Nếu tồn tại → cộng dồn quantity.
     - Nếu không → create mới.

4. `updateCartItemQuantity(cartId, productId, quantity, transaction)`
   - Trả về: `Promise<CartItem|null>`.
   - Logic: update rồi query lại.

5. `removeCartItem(cartId, productId, transaction)`
   - Trả về: `Promise<number>`.

6. `clearCart(cartId, transaction)`
   - Trả về: `Promise<number>`.

7. `createOrder(payload, transaction)`
   - Trả về: `Promise<Order>`.

8. `createOrderItems(items, transaction)`
   - Trả về: `Promise<OrderItem[]>`.
   - Logic: `bulkCreate`.

9. `findProductsForUpdate(productIds, transaction)`
   - Trả về: `Promise<Product[]>`.
   - Logic: query `Product.findAll(where id IN ...)` và lock UPDATE.

10. `updateProductStock(productId, nextStock, transaction)`
    - Trả về: `Promise<[affectedCount]>` (Sequelize update).

11. `listOrdersForAdmin()`
    - Trả về: `Promise<Order[]>` include User + OrderItems + Product.

12. `listOrdersForUser(userId)`
    - Trả về: `Promise<Order[]>` theo `user_id` include items.

13. `findOrderById(id)`
    - Trả về: `Promise<Order|null>` include user + items.

### 2.28) `src/models/*.model.js` (các file model)

Các file model không định nghĩa hàm nghiệp vụ riêng mà sử dụng `sequelize.define(modelName, attributes, options)`.

- `role.model.js` tạo model `Role`.
- `user.model.js` tạo model `User`.
- `wholesaleApplication.model.js` tạo model `WholesaleApplication`.
- `category.model.js` tạo model `Category`.
- `product.model.js` tạo model `Product`.
- `order.model.js` tạo model `Order`.
- `orderItem.model.js` tạo model `OrderItem`.
- `cart.model.js` tạo model `Cart`.
- `cartItem.model.js` tạo model `CartItem`.

### 2.29) `src/models/index.js`

**Mục đích:** tập trung hoá import model + khai báo quan hệ (associations).

1. Quan hệ Role ↔ User
   - `Role.hasMany(User, { foreignKey: "role_id" })`
   - `User.belongsTo(Role, { foreignKey: "role_id" })`

2. Quan hệ User ↔ WholesaleApplication
   - `User.hasMany(WholesaleApplication, { foreignKey: "user_id" })`
   - `WholesaleApplication.belongsTo(User, { foreignKey: "user_id" })`

3. Quan hệ Category ↔ Product
   - `Category.hasMany(Product, { foreignKey: "category_id" })`
   - `Product.belongsTo(Category, { foreignKey: "category_id" })`

4. Quan hệ User ↔ Order
   - `User.hasMany(Order, { foreignKey: "user_id" })`
   - `Order.belongsTo(User, { foreignKey: "user_id" })`

5. Quan hệ Order ↔ OrderItem
   - `Order.hasMany(OrderItem, { foreignKey: "order_id" })`
   - `OrderItem.belongsTo(Order, { foreignKey: "order_id" })`

6. Quan hệ Product ↔ OrderItem
   - `Product.hasMany(OrderItem, { foreignKey: "product_id" })`
   - `OrderItem.belongsTo(Product, { foreignKey: "product_id" })`

7. Quan hệ User ↔ Cart
   - `User.hasOne(Cart, { foreignKey: "user_id" })`
   - `Cart.belongsTo(User, { foreignKey: "user_id" })`

8. Quan hệ Cart ↔ CartItem
   - `Cart.hasMany(CartItem, { foreignKey: "cart_id" })`
   - `CartItem.belongsTo(Cart, { foreignKey: "cart_id" })`

9. Quan hệ Product ↔ CartItem
   - `Product.hasMany(CartItem, { foreignKey: "product_id" })`
   - `CartItem.belongsTo(Product, { foreignKey: "product_id" })`

### 2.30) `src/app.js`

1. `app = express()`
   - Khởi tạo Express application.

2. `app.use(cors({ origin: env.cors.origin }))`
   - Apply CORS policy.

3. `app.use(express.json({ limit: "2mb" }))`
   - Parse JSON body.

4. `app.use(express.urlencoded({ extended: true }))`
   - Parse URL-encoded body.

5. `app.use(`/${env.uploadDir}`, express.static(...))`
   - Serve tĩnh thư mục upload.

6. `app.get("/health", (req, res) => { ... })`
   - Hàm handler inline:
     - Tham số: `(req, res)`.
     - Trả về: response JSON success.
     - Mục đích: healthcheck.

7. `app.use("/api/...", routes)`
   - Mount routes.

8. `app.use(errorMiddleware)`
   - Đăng ký error middleware cuối pipeline.

### 2.31) `src/server.js`

1. `ensureDir(dirPath)`
   - Tham số: `dirPath: string`.
   - Trả về: void.
   - Chức năng: tạo folder nếu chưa tồn tại.
   - Logic:
     - `fs.existsSync` kiểm tra.
     - Nếu thiếu → `fs.mkdirSync({ recursive: true })`.
   - Ngoại lệ:
     - Lỗi quyền ghi/thư mục invalid → throw từ fs.

2. `start()`
   - Kiểu: async function.
   - Trả về: `Promise<void>`.
   - Logic khởi động:
     - Ensure upload folders.
     - `sequelize.authenticate()` kiểm tra kết nối.
     - `sequelize.sync()` tạo bảng theo model.
     - `userService.seedRoles()` seed roles.
     - Optional bootstrap admin nếu có `ADMIN_EMAIL` và `ADMIN_PASSWORD`:
       - Tạo role ADMIN nếu thiếu.
       - Nếu chưa có user admin → tạo user với password đã hash.
       - Nếu có user nhưng role_id khác admin → update role_id.
     - `app.listen(env.port, ...)`.
   - Ngoại lệ:
     - DB connect fail → throw.
     - DB sync fail → throw.
     - Seed fail → throw.
     - File system fail → throw.
   - Hàm gọi: `ensureDir`, `sequelize.authenticate`, `sequelize.sync`, `userService.seedRoles`, `userRepository.createRoleIfMissing`, `userRepository.findByEmail`, `bcrypt.hash`, `userRepository.create`, `userRepository.updateById`, `app.listen`.

3. `app.listen(env.port, () => { ... })` callback
   - Hàm callback inline:
     - Trả về: void.
     - Chức năng: log ra stdout `Server running on port ...`.

4. `start().catch((err) => { ... })` handler
   - Hàm callback inline:
     - Tham số: `err`.
     - Trả về: void.
     - Logic:
       - Ghi lỗi ra stderr.
       - `process.exit(1)` để dừng process.

