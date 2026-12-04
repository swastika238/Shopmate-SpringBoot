# SHOPMate — AI-Powered Full-Stack Electronics E-Commerce Platform

A complete microservices-based electronics e-commerce platform combining a **React + Vite** storefront, **Spring Boot** microservices backed by **PostgreSQL**, a **Python FastAPI RAG Chatbot**, and a **Python ML Recommendation Service**.

---

## Architecture Overview

| Component | Path | Port | Description |
|---|---|---|---|
| **Frontend (React + Vite)** | [`E-Commerce-Cart/`](./E-Commerce-Cart) | `5173` | Responsive SHOPMate Electronics UI with JWT auth, cart, checkout, order tracking, and Vite proxy |
| **API Gateway** | [`shopmate/api-gateway/`](./shopmate/api-gateway) | `8080` | Reverse proxy (`/api/**`), JWT validation filter, and CORS |
| **Config Server** | [`shopmate/config-server/`](./shopmate/config-server) | `8888` | Centralized native Spring Cloud Config |
| **Auth Service** | [`shopmate/auth-service/`](./shopmate/auth-service) | `8081` | User registration, login, refresh tokens, `/api/auth/me` (`shopmate_auth` PostgreSQL DB) |
| **Product Service** | [`shopmate/product-service/`](./shopmate/product-service) | `8082` | Catalog, categories, multi-criteria search, stock management (`shopmate_product` PostgreSQL DB) |
| **Order Service** | [`shopmate/order-service/`](./shopmate/order-service) | `8084` | Order placement, history, status tracking, cancellation (`shopmate_order` PostgreSQL DB) |
| **Payment Service** | [`shopmate/payment-service/`](./shopmate/payment-service) | `8085` | Payment processing (`CARD`, `KHALTI`, `ESEWA`, `BANK_TRANSFER`) (`shopmate_payment` PostgreSQL DB) |
| **Notification Service** | [`shopmate/notification-service/`](./shopmate/notification-service) | `8086` | In-app order & payment notifications (`shopmate_notification` PostgreSQL DB) |
| **Spring Chatbot Service** | [`shopmate/chatbot-service/`](./shopmate/chatbot-service) | `8087` | Live product search & order status lookup (`/api/chatbot/ask`) |
| **Python RAG Chatbot** | [`shopmate-chatbot/`](./shopmate-chatbot) | `8000` | FastAPI + ChromaDB + SentenceTransformers store policy Q&A (`/chat`, `/health`, `/ingest`) |
| **Python ML Service** | [`shopmate-ml/shopmate-recommendation-service/`](./shopmate-ml/shopmate-recommendation-service) | `8001` | FastAPI wrapper exposing Popularity, Content-Based, Collaborative Filtering, and Hybrid recommendations |

---

## Prerequisites

- **Java 21** & **Maven 3.9+**
- **PostgreSQL** on `localhost:5432` with databases: `shopmate_auth`, `shopmate_product`, `shopmate_order`, `shopmate_payment`, `shopmate_notification`
- **Node.js 18+** & `npm`
- **Python 3.12+**

---

## Quick Setup

### 1. Build Spring Boot Microservices
```powershell
cd shopmate
mvn clean install -DskipTests
```

### 2. Setup Python RAG Chatbot (`shopmate-chatbot`)
```powershell
cd shopmate-chatbot
python -m venv venv
.\venv\Scripts\pip.exe install -r requirements.txt
copy .env.example .env
```

### 3. Setup Python ML Recommendation Service (`shopmate-ml`)
```powershell
cd shopmate-ml\shopmate-recommendation-service
python -m venv venv
.\venv\Scripts\pip.exe install -r requirements.txt
# Place RetailRocket raw CSVs in app/data/raw/ and train CF model if needed:
# .\venv\Scripts\python.exe -m app.main train
```

### 4. Setup Frontend (`E-Commerce-Cart`)
```powershell
cd E-Commerce-Cart
npm install
```

---

## Running the Full Stack

### One-Command Startup (Windows PowerShell)
```powershell
powershell -ExecutionPolicy Bypass -File .\start-all.ps1
```
Open **`http://localhost:5173`** in your browser.

To stop all managed processes:
```powershell
powershell -ExecutionPolicy Bypass -File .\stop-all.ps1
```

---

## Documentation
- [Integration & Backend API Gap Report](./INTEGRATION_GAP_REPORT.md)
- [Spring Boot Microservices README](./shopmate/README.md)
- [RAG Chatbot README](./shopmate-chatbot/README.md)
- [ML Recommendation Service README](./shopmate-ml/shopmate-recommendation-service/README.md)
