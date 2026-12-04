# ShopMate × GrOcify Full-Stack Integration & Gap Report

## 1. System Architecture & Ports

| Component | Path | Port | Role |
|---|---|---|---|
| **Frontend (React + Vite)** | `D:\Integrated\E-Commerce-Cart` | `5173` | Responsive grocery & e-commerce UI with Vite dev proxy |
| **API Gateway (Spring Boot)** | `D:\Integrated\shopmate\api-gateway` | `8080` | Reverse proxy (`/api/**`) + JWT filter + CORS |
| **Config Server** | `D:\Integrated\shopmate\config-server` | `8888` | Native YAML config server |
| **Auth Service** | `D:\Integrated\shopmate\auth-service` | `8081` | PostgreSQL `shopmate_auth` · JWT register/login/refresh/me |
| **Product Service** | `D:\Integrated\shopmate\product-service` | `8082` | PostgreSQL `shopmate_product` · Products, Categories, Search |
| **Order Service** | `D:\Integrated\shopmate\order-service` | `8084` | PostgreSQL `shopmate_order` · Place/list/get/cancel orders |
| **Payment Service** | `D:\Integrated\shopmate\payment-service` | `8085` | PostgreSQL `shopmate_payment` · Process/list payments |
| **Notification Service** | `D:\Integrated\shopmate\notification-service` | `8086` | PostgreSQL `shopmate_notification` · In-app order/payment alerts |
| **Spring Chatbot Service** | `D:\Integrated\shopmate\chatbot-service` | `8087` | Live product search & order status lookup (`/api/chatbot/ask`) |
| **Python RAG Chatbot** | `D:\Integrated\shopmate-chatbot` | `8000` | FastAPI + ChromaDB + SentenceTransformers store Q&A (`/chat`) |
| **Python ML Service** | `D:\Integrated\shopmate-ml\shopmate-recommendation-service` | `8001` | FastAPI wrapper (`app/api.py`) over Popularity, Content-Based, CF, and Hybrid models |

> **PostgreSQL Preservation:** No database names, credentials, schemas, JPA entities, or existing records were altered.

---

## 2. Verified Backend-to-Frontend API Mapping

### Spring Boot API Gateway (`http://localhost:8080`, proxied via `/api`)
- **Auth (`auth-service`)**
  - `POST /api/auth/register` (`{ name, email, password }`) → `RegisterPage.jsx`
  - `POST /api/auth/login` (`{ email, password }`) → `LoginPage.jsx`
  - `POST /api/auth/refresh` (`{ refreshToken }`) → Automatic 401 refresh in `apiClient.js`
  - `GET /api/auth/me` → `AuthContext.jsx`, `ProfilePage.jsx`
- **Catalog (`product-service`)**
  - `GET /api/categories` → `Section.jsx`, `Products.jsx`, `ProductsPage.jsx`, `AdminCatalogPage.jsx`
  - `GET /api/products` → `Products.jsx`, `ProductsPage.jsx`, `Home.jsx`, `AdminCatalogPage.jsx`
  - `GET /api/products/{id}` → `ProductDetailPage.jsx`
  - `POST /api/products/search` (`{ minPrice, maxPrice, category, features, keyword }`) → `ProductsPage.jsx`
  - `POST /api/categories`, `POST /api/products`, `PUT /api/products/{id}`, `DELETE /api/products/{id}` → `AdminCatalogPage.jsx` (`ADMIN` role)
- **Orders (`order-service`)**
  - `POST /api/orders` (`{ items: [{ productId, quantity }] }`) → `CheckoutPage.jsx`
  - `GET /api/orders` → `OrdersPage.jsx`, `ProfilePage.jsx`
  - `GET /api/orders/{id}` → `OrderDetailPage.jsx`, `CheckoutPage.jsx`
  - `PUT /api/orders/{id}/cancel` → `OrdersPage.jsx`, `OrderDetailPage.jsx`
- **Payments (`payment-service`)**
  - `POST /api/payments` (`{ orderId, method, simulateFailure }`) → `CheckoutPage.jsx` (`CARD`, `KHALTI`, `ESEWA`, `BANK_TRANSFER`, handles `200` & `402`)
  - `GET /api/payments` → `ProfilePage.jsx`
  - `GET /api/payments/order/{orderId}` → `OrderDetailPage.jsx`
- **Notifications (`notification-service`)**
  - `GET /api/notifications` → `Navbar.jsx`, `ProfilePage.jsx`, `NotificationsPage.jsx`
  - `GET /api/notifications/order/{orderId}` → `OrderDetailPage.jsx`
- **Spring Chatbot (`chatbot-service`)**
  - `POST /api/chatbot/ask` (`{ message }`) → `ChatbotWidget.jsx` ("Live Orders & Items" mode)

### Python FastAPI RAG Chatbot (`http://localhost:8000`, proxied via `/rag-api`)
- `GET /health` → `ChatbotWidget.jsx` connection indicator
- `POST /chat` (`{ question, history }`) → `ChatbotWidget.jsx` ("Store Info (RAG)" mode, displaying `answer`, `grounded`, and `sources`)
- *(Note: `shopmate-chatbot` has no CORS middleware; Vite dev proxy `/rag-api` handles browser calls cleanly.)*

### Python ML Recommendation Service (`http://localhost:8001`, proxied via `/ml-api`)
- `GET /health` → Model & matrix status
- `GET /recommendations/popular?top_n=...` → `RecommendationSection.jsx` ("Trending & Popular")
- `GET /recommendations/similar/{product_id}?top_n=...` → `ProductDetailPage.jsx` ("Similar Products")
- `GET /recommendations/collaborative/{user_id}?top_n=...` → `RecommendationSection.jsx` ("Collaborative Filtering")
- `GET /recommendations/hybrid/{user_id}?top_n=...` → `RecommendationSection.jsx` ("Hybrid Personalized")

---

## 3. Missing Backend Features (Documented, Not Faked)

1. **Server-Side Shopping Cart API (`/api/cart`)**: No cart microservice or endpoints exist in `shopmate`. Cart state is managed client-side (`CartContext.jsx` + `localStorage`), and stock/pricing are validated server-side upon `POST /api/orders`.
2. **Wishlist API (`/api/wishlist`)**: No wishlist entity or REST endpoints exist in `shopmate`, so server-persisted wishlist functionality is omitted rather than mocked.
3. **Customer Product Reviews & Ratings Submission**: `ProductResponse` includes a read-only `rating` field (`BigDecimal`), which is displayed on product cards and product details. No endpoint exists to submit new reviews or ratings.
4. **Profile Update & Shipping Address Management**: `auth-service` exposes `GET /api/auth/me` (read-only), and `PlaceOrderRequest` only accepts `{ items: [{ productId, quantity }] }`. No `PUT /api/auth/me` or shipping address endpoints exist.
5. **Promo / Coupon Code Validation API**: Promotional banners (`Discount.jsx`) link to live catalog shopping; no backend promo/coupon discount calculation endpoint exists.
6. **ML Service HTTP API & Catalog ID Space**: `shopmate-ml` originally had only a CLI entrypoint (`app/main.py`) with `fastapi`/`uvicorn` already in `requirements.txt`. A thin FastAPI wrapper (`app/api.py`) was added to expose the existing algorithms without modifying them. Because `shopmate-ml` models are trained on RetailRocket numeric IDs while `product-service` uses PostgreSQL IDs, `resolveMlRecommendationsToCatalog` maps direct ID matches first and projects non-matching IDs deterministically onto the live catalog while displaying raw ML metadata transparently.

---

## 4. Running All Services Together

1. **PostgreSQL**: Ensure PostgreSQL is running on `localhost:5432` with existing `shopmate_*` databases.
2. **Spring Boot Microservices** (`D:\Integrated\shopmate`): Start `config-server` (`8888`), `auth-service` (`8081`), `product-service` (`8082`), `order-service` (`8084`), `payment-service` (`8085`), `notification-service` (`8086`), `chatbot-service` (`8087`), and `api-gateway` (`8080`).
3. **Python RAG Chatbot** (`D:\Integrated\shopmate-chatbot`):
   ```powershell
   .\venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
   ```
4. **Python ML Recommendation Service** (`D:\Integrated\shopmate-ml\shopmate-recommendation-service`):
   ```powershell
   .\venv\Scripts\uvicorn.exe app.api:app --reload --port 8001
   ```
5. **React + Vite Frontend** (`D:\Integrated\E-Commerce-Cart`):
   ```powershell
   npm run dev
   ```
   Open `http://localhost:5173`.
