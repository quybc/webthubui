# Function Notes (What each function returns)

This backend avoids inline comments, so this document describes what the exported functions return.

## Controllers

- `auth.controller.register(req,res,next)` returns success response with created user (safe fields).
- `auth.controller.login(req,res,next)` returns success response with `{ token, user }`.
- `auth.controller.logout(req,res,next)` returns success response (JWT is stateless).

- `user.controller.getUsers(req,res,next)` returns paginated users list.
- `user.controller.getUserById(req,res,next)` returns a single user.
- `user.controller.updateUser(req,res,next)` returns updated user.
- `user.controller.deleteUser(req,res,next)` returns deletion confirmation.

- `user.controller.registerWholesale(req,res,next)` returns created wholesale user + application.
- `user.controller.getWholesaleApplications(req,res,next)` returns wholesale applications list.
- `user.controller.approveWholesale(req,res,next)` returns approved application + user.
- `user.controller.rejectWholesale(req,res,next)` returns rejected application.

- `category.controller.getCategories(req,res,next)` returns categories list.
- `category.controller.createCategory(req,res,next)` returns created category.
- `category.controller.updateCategory(req,res,next)` returns updated category.
- `category.controller.deleteCategory(req,res,next)` returns deletion confirmation.

- `product.controller.getProducts(req,res,next)` returns products list with price resolved per requester.
- `product.controller.getProductById(req,res,next)` returns a single product with resolved price.
- `product.controller.createProduct(req,res,next)` returns created product.
- `product.controller.updateProduct(req,res,next)` returns updated product.
- `product.controller.deleteProduct(req,res,next)` returns deletion confirmation.

- `order.controller.getCart(req,res,next)` returns cart with items.
- `order.controller.addToCart(req,res,next)` returns updated cart.
- `order.controller.updateCartItem(req,res,next)` returns updated cart.
- `order.controller.removeCartItem(req,res,next)` returns updated cart.

- `order.controller.createOrder(req,res,next)` returns created order with items.
- `order.controller.getOrders(req,res,next)` returns orders list (admin sees all; user sees own).
- `order.controller.getOrderById(req,res,next)` returns single order.

## Services

- `auth.service.registerRetail(payload)` returns created user.
- `auth.service.login(payload)` returns `{ token, user }`.

- `user.service.seedRoles()` returns created roles count.
- `user.service.listUsers(query)` returns `{ rows, count, page, limit }`.
- `user.service.getUser(id)` returns user.
- `user.service.updateUser(id, payload)` returns updated user.
- `user.service.deleteUser(id)` returns void.

- `user.service.registerWholesale(payload)` returns `{ user, application }`.
- `user.service.listWholesaleApplications()` returns applications list.
- `user.service.approveWholesale(applicationId)` returns `{ application, user }`.
- `user.service.rejectWholesale(applicationId)` returns application.

- `category.service.listCategories()` returns categories list.
- `category.service.createCategory(payload)` returns created category.
- `category.service.updateCategory(id, payload)` returns updated category.
- `category.service.deleteCategory(id)` returns void.

- `product.service.listProducts(requester)` returns products list with resolved price.
- `product.service.getProduct(id, requester)` returns product with resolved price.
- `product.service.createProduct(payload)` returns created product.
- `product.service.updateProduct(id, payload)` returns updated product.
- `product.service.deleteProduct(id)` returns void.

- `order.service.getCart(userId)` returns cart with items.
- `order.service.addToCart(userId, payload)` returns cart.
- `order.service.updateCartItem(userId, payload)` returns cart.
- `order.service.removeCartItem(userId, payload)` returns cart.

- `order.service.createOrder(userId, payload)` returns created order.
- `order.service.listOrders(requester)` returns orders list.
- `order.service.getOrder(id, requester)` returns order.

