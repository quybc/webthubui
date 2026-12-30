# Implementation Plan: Shopee-style Product Variants

## Backend
- `backend/src/models/productVariant.model.js` + `backend/src/server.js`: Add `image_url` column to `product_variants` cleanly.
- `backend/src/services/product.service.js`: Sync `ProductVariant` rows on `createProduct` / `updateProduct` when `product_variants` payload is provided, resolve `image_index` against uploaded/kept `images`, sum `stock` across active variants, and return `image_url` in `toProductResponse`.
- `backend/src/services/cart.service.js` & `backend/src/services/order.service.js`: Unify `resolveItemPrice` so variant retail price + Flash Sale % + variant image match identically between Cart and Order.

## Frontend
- `frontend/src/features/admin/components/product-variant-editor.tsx` & `product-management-panel.tsx` & `admin.types.ts`: Shopee-style 2-tier tag editor with per-option image picker for Tier 1 + auto-generated variant matrix table + bulk apply bar.
- `frontend/src/features/product/types/product.types.ts` & `product.api.ts`: Parse `variants` tiers and `product_variants` rows with resolved image URLs.
- `frontend/src/features/product/components/ImageGallery.tsx`, `ProductDetailInteractive.tsx`, `frontend/src/app/(shop)/products/[slug]/page.tsx`: Shopee-style interactive variant selector (thumbnail pills + size chips + dynamic price/stock + quantity stepper + mobile bottom sheet).
- `frontend/src/features/cart/types/cart.types.ts`, `use-cart.ts`, `AddToCartActions.tsx`, `CartItemRow.tsx`: Pass and display `product_variant_id` & `variant_options`.
