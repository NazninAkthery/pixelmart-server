# PixelMart API

The Express + MongoDB backend for **PixelMart**, a marketplace for digital products. It handles authentication, the product catalogue, seller tools, Stripe payments, private file delivery, reviews, AI recommendations and the analytics behind the buyer, seller and admin dashboards.

- **API:** https://pixelmart-backend.vercel.app
- **Live site:** https://pixelmart-market.vercel.app
- **Client repository:** https://github.com/NazninAkthery/pixelmart-client

## Features

- **Better Auth** with the MongoDB adapter, email/password and Google login, the JWT plugin, and `role`, `status`, `phone` and `bio` fields on the user. New users are always buyers; blocked users can't sign in and lose their sessions.
- **Role middleware** – `verifyToken`, `verifyBuyer`, `verifySeller` and `verifyAdmin` protect every private route.
- **Catalogue** – server-side search, filters (category, price range, rating, file type), sorting and pagination, plus featured, trending, recent, related and comparison endpoints.
- **Seller tools** – product CRUD with an approval workflow (important edits go back to review), sales, earnings after the 10% commission and read-only customer reviews.
- **Admin tools** – user roles and blocking (the last admin can't be removed), seller applications, product approval with rejection reasons, orders, payments and review moderation.
- **Payments** – Stripe Checkout with prices calculated on the server. An order is only marked paid after the API verifies the session, either from the signed Stripe webhook or from the success page check; both paths are idempotent.
- **Private files** – sellers upload product files straight to private Cloudinary storage using signed parameters. Buyers receive short-lived signed download links only after paying.
- **AI recommendations** – Gemini ranks matching products from the catalogue for a plain-language request, with a keyword fallback if the model is unavailable.
- **Analytics** – MongoDB aggregation pipelines for monthly revenue, commission, orders, registrations, category breakdowns and best sellers, with indexes on every hot query.

## How Express verifies Better Auth

The client proxies `/api/*` to this server, so Better Auth's cookies belong to the client's domain. For API calls the client asks Better Auth for a short-lived JWT (`/api/auth/token`) and sends it as `Authorization: Bearer <token>`.

`verifyToken` checks that token with `jose` against the public keys from Better Auth's JWKS, including the issuer and audience. If no Bearer token is sent it falls back to the session cookie via `auth.api.getSession`. It then loads the user from MongoDB, rejects blocked accounts with `403`, and attaches the user to the request. `verifyBuyer`, `verifySeller` and `verifyAdmin` check the role afterwards and answer `401` or `403` with a clear message.

## Main endpoints

| Area | Endpoints |
| --- | --- |
| Auth | `/api/auth/*` (Better Auth) |
| Products | `GET /api/products`, `/products/featured`, `/products/trending`, `/products/compare`, `/products/:slug`, `/products/sellers/:id` |
| Categories | `GET /api/categories` |
| Account | `/api/account/me`, `/account/seller-application`, `/account/wishlist` |
| Orders | `POST /api/orders/quote`, `POST /orders/checkout`, `/orders/mine`, `/orders/library`, `/orders/downloads/:productId` |
| Payments | `GET /api/payments/verify`, `POST /payments/webhook` |
| Reviews | `/api/reviews/product/:id`, `/reviews/mine`, `POST /reviews`, `PATCH`/`DELETE /reviews/:id` |
| Seller | `/api/seller/overview`, `/seller/products`, `/seller/sales`, `/seller/earnings`, `/seller/reviews` |
| Admin | `/api/admin/users`, `/admin/seller-applications`, `/admin/products`, `/admin/orders`, `/admin/payments`, `/admin/reviews` |
| Stats | `/api/stats/admin`, `/stats/buyer` |
| AI | `POST /api/ai/recommend` |
| Uploads | `POST /api/uploads/image`, `POST /uploads/product-file/signature` |

## npm packages

- `express`, `cors`, `multer` – HTTP server, CORS and image uploads
- `mongodb` – native MongoDB driver
- `better-auth`, `@better-auth/mongo-adapter`, `jose` – authentication and JWT verification
- `stripe` – Checkout sessions and webhook verification
- `cloudinary` – private product file storage and signed downloads
- `zod` – request and environment validation
- `dotenv` – local environment loading
- `tsx`, `typescript` – development and build tooling

## Running locally

```bash
npm install
cp .env.example .env    # fill in MongoDB, Better Auth, Stripe, Cloudinary, imgbb and Gemini keys
npm run seed -- --reset # demo data: categories, sellers, buyers, products, orders and reviews
npm run dev
```

`npm run make-admin -- someone@example.com` promotes an existing account to admin. All keys and the MongoDB credentials are read from environment variables; see `.env.example` for the full list.
