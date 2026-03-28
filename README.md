# RetailShop

![React](https://img.shields.io/badge/Frontend-React%2018-61dafb?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Build-Vite-646cff?logo=vite&logoColor=white)
![Flask](https://img.shields.io/badge/Backend-Flask-111111?logo=flask&logoColor=white)
![Supabase](https://img.shields.io/badge/Database-Supabase-3ecf8e?logo=supabase&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/UI-Tailwind_CSS-06b6d4?logo=tailwindcss&logoColor=white)

A full-stack tea retail application with a premium storefront, responsive admin dashboard, POS workflow, and Supabase-backed product and order management.

## Overview

RetailShop is designed for a modern boba and tea business that needs both:

- a polished customer-facing storefront
- an internal admin and POS interface for operations

The app supports browsing products, placing online orders, managing inventory, processing walk-in sales, and reviewing order activity through an admin dashboard.

## Highlights

- Premium storefront experience for tea products and made-to-order drinks
- Responsive layouts for both mobile and desktop
- Admin dashboard with order management and sales visualization
- POS terminal for walk-in and counter checkout
- Supabase-backed products and orders
- Stock updates after successful order creation
- Dark mode support
- Environment-based API configuration

## Tech Stack

- Frontend: React, Vite, Tailwind CSS, Chart.js, `lucide-react`
- Backend: Flask, Flask-CORS
- Database: Supabase

## Project Structure

```text
full_boba_app/
├── backend/
│   ├── app.py
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   ├── package.json
│   └── .env
├── .gitignore
└── README.md
```

## Quick Start

### 1. Backend setup

Create `backend/.env` from [backend/.env.example](/Users/karson/Downloads/full_boba_app/backend/.env.example):

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
```

Run the backend:

```bash
cd /Users/karson/Downloads/full_boba_app/backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python3 app.py
```

Backend default:

```text
http://127.0.0.1:5000
```

### 2. Frontend setup

Create `frontend/.env` from [frontend/.env.example](/Users/karson/Downloads/full_boba_app/frontend/.env.example):

```env
VITE_API_URL=http://127.0.0.1:5000/api
```

Run the frontend:

```bash
cd /Users/karson/Downloads/full_boba_app/frontend
npm install
npm run dev
```

Frontend default:

```text
http://127.0.0.1:5173
```

## Environment Variables

### Backend

- `SUPABASE_URL`: your Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY`: backend-only key for database access
- `SUPABASE_ANON_KEY`: optional fallback if you intentionally avoid service role usage

### Frontend

- `VITE_API_URL`: base URL for the Flask API

## Available Scripts

### Frontend

```bash
npm run dev
npm run build
```

### Backend

```bash
python3 app.py
```

## API Routes

Current backend routes in [app.py](/Users/karson/Downloads/full_boba_app/backend/app.py):

- `GET /api/products`
- `GET /api/products/<product_id>`
- `POST /api/products`
- `PUT /api/products/<product_id>`
- `DELETE /api/products/<product_id>`
- `GET /api/orders`
- `POST /api/orders`

## Order Flow

- The frontend submits orders to the Flask API
- The backend cleans the payload and inserts the order into Supabase
- Orders are returned newest-first
- Product stock is updated after a successful order insert
- The frontend refreshes local state and shows confirmation UI

## Security Notes

- Supabase credentials are loaded from `backend/.env`
- Secrets should never be stored in frontend `VITE_` variables unless they are intentionally public
- Real `.env` files are ignored by Git
- If a key was previously committed or hardcoded, rotate it in Supabase

## Deployment Notes

A typical production setup is:

- build the frontend with `npm run build`
- serve `frontend/dist` with Nginx
- run the Flask backend behind Nginx or a process manager
- keep backend secrets in `backend/.env`

Example Nginx config for the frontend:

```nginx
root /var/www/chazen;
index index.html;

location / {
    try_files $uri $uri/ /index.html;
}
```


## Known Notes

- The backend includes an `/upload` route scaffold that may need cleanup before production use
- Supabase `orders.id` should remain UUID-based to match the current save flow
- Supabase Realtime is optional for this project; standard CRUD works without it
