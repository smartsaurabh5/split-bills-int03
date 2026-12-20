# Split Bills — jStack Full Stack Intern Assignment

**Assessment ID:** `INT-03`  
A clean, full-stack bill-splitting app for shared trip expenses. Built with **Node.js + Express**, **React + Vite**, and **JWT authentication**, handling all money strictly as **integer paise** on the backend and formatting as **rupees (`₹900.00`)** on the frontend.

---

## Screenshots

| Login (`JWT` + Demo Quick-Fill) | Groups Dashboard (`Your Groups` + Create Group) |
| :---: | :---: |
| ![Login page](docs/screenshots/login.png) | ![Groups dashboard](docs/screenshots/groups.png) |

| Group Detail (`Goa Trip` + Live Split Preview) | Mobile View (`390px`) |
| :---: | :---: |
| ![Group detail with live split preview](docs/screenshots/group-detail.png) | <img src="docs/screenshots/mobile-group-detail.png" alt="Mobile view of Goa Trip balances and settlement suggestions" width="220" /> |

---

## Features

### Mandatory
- **JWT Login (no registration):** 3 seeded demo users with bcrypt-hashed passwords.
- **Groups:** Create groups (`POST /groups`, creator always included, minimum 2 unique members) and list only the groups the logged-in user belongs to (`GET /groups`).
- **Expenses:** Add equally split expenses (`POST /groups/:id/expenses`) validated between `₹1.00` (`100` paise) and `₹1,00,000.00` (`10000000` paise). Only group members can view or modify a group (`403` otherwise); invalid input returns `400` with a clear error message.
- **Group Details:** Shows expenses newest-first with exact per-member share breakdown and each member's net balance (`GET /groups/:id`).
- **Frontend States:** Login, Groups, and Group Detail pages with loading indicators, disabled buttons during requests, and clear success/error alerts.

### Bonus & Extra Polish Implemented
- **Settle up:** Record payments between two group members (`POST /groups/:id/settlements`), updating balances immediately.
- **Who pays whom suggestions:** Greedy matching between largest debtor and largest creditor with one-click pre-fill into the Settle Up form.
- **Live split preview:** As you type an amount in the Add Expense form, it previews each member's exact share in paise (including a note when `+1` paisa remainder rounding applies).
- **Ledger invariant check:** Shows `Ledger balanced · Net: ₹0.00` computed live from the group's member balances.
- **Pre-seeded sample group (`Goa Trip`):** Immediately shows realistic expenses (`Dinner` ₹900.00 and `Beach Snacks` ₹100.00 split as ₹33.34 / ₹33.33 / ₹33.33), balances, and suggestions on first login.
- **Automated unit & API tests:** 14 tests covering split/balance math, auth (`401`), authorization (`403`), validation (`400`), exact remainder rounding, newest-first ordering, and settlements using Node's built-in test runner (`node --test`).
- **Mobile responsive UI:** Clean single-column layout on small screens with touch-friendly controls.

---

## Tech Stack & Database Choice

- **Backend:** Node.js (ESM), Express, `jsonwebtoken`, `bcryptjs`, `cors`, `dotenv`
- **Frontend:** React 18, React Router 6, Vite, plain CSS
- **Database:** **In-memory storage** (`backend/src/data/store.js`)
  - Chosen because the assignment explicitly accepts in-memory storage and it lets any reviewer clone and run the project in under 2 minutes with zero external DB setup, credentials, or native compilation issues.
  - All storage access is isolated inside `store.js`, so it can be replaced with PostgreSQL or MongoDB later without touching the route handlers or calculation logic.

---

## How It Works

```mermaid
flowchart LR
  UI["React Frontend (Vite)<br/>Formats ₹900.00, parses strings to paise"] -->|REST JSON + JWT| API["Express API<br/>Auth & strict 400/403 validation"]
  API --> Logic["money.js<br/>splitEqually · calculateBalances · suggestions"]
  API --> Store["store.js<br/>In-memory store (swappable for Postgres)"]
```

## Project Structure

```text
├── backend/
│   ├── src/
│   │   ├── data/store.js          # In-memory store + seeded demo users
│   │   ├── lib/money.js           # Pure integer-paise split, balance & suggestion logic
│   │   ├── middleware/auth.js     # JWT signing & verification middleware
│   │   ├── routes/
│   │   │   ├── auth.js            # POST /auth/login, GET /auth/me
│   │   │   ├── users.js           # GET /users
│   │   │   └── groups.js          # Groups, expenses & settlements endpoints
│   │   ├── app.js                 # Express app setup and error handling
│   │   └── server.js              # Entry point
│   ├── test/
│   │   ├── money.test.js          # Unit tests for split, balance & suggestion math
│   │   └── api.test.js            # Integration tests for auth, 403/400 rules & settlements
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/client.js          # Fetch wrapper with JWT header & error handling
│   │   ├── components/            # Alert & Navbar components
│   │   ├── pages/                 # LoginPage, GroupsPage, GroupDetailPage
│   │   ├── utils/format.js        # Exact string-to-paise parsing & INR formatting
│   │   ├── App.jsx
│   │   └── index.css
│   └── .env.example
└── README.md
```

---

## How to Run Locally

**Prerequisites:** Node.js `>= 18` and npm.

### 1. Start the Backend

```bash
cd backend
npm install
cp .env.example .env   # optional — works out of the box with a temporary dev JWT secret
npm start
```

The API runs on `http://localhost:5000`.  
*(On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.)*

Run backend unit and API integration tests:

```bash
cd backend
npm test
```

### 2. Start the Frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.  
If you run the backend on a different URL, copy `frontend/.env.example` to `frontend/.env` and update `VITE_API_URL`.

---

## Demo User Accounts

These fictional accounts (plus one sample **`Goa Trip`** group) are seeded automatically when the server starts:

| Name | Email | Password |
| :--- | :--- | :--- |
| Amit Sharma | `amit@example.com` | `password123` |
| Riya Verma | `riya@example.com` | `password123` |
| Kabir Mehta | `kabir@example.com` | `password123` |

*(Quick-fill buttons for all three accounts are also available on the login screen.)*

### Pre-Seeded Sample Group (`Goa Trip`)

On server startup, a `Goa Trip` group is seeded with two expenses (`Dinner`: `₹900.00` paid by Amit, `Beach Snacks`: `₹100.00` paid by Riya) so reviewers can inspect live math immediately:

| Member | Paid | Share (`Dinner` + `Snacks`) | Net Balance |
| :--- | ---: | ---: | ---: |
| Amit Sharma | `₹900.00` | `₹300.00` + `₹33.34` = `₹333.34` | **`+₹566.66`** |
| Kabir Mehta | `₹0.00` | `₹300.00` + `₹33.33` = `₹333.33` | **`-₹333.33`** |
| Riya Verma | `₹100.00` | `₹300.00` + `₹33.33` = `₹333.33` | **`-₹233.33`** |
| **Total / Net** | **`₹1,000.00`** | **`₹1,000.00`** | **`₹0.00`** |

Suggested settlements: **Kabir pays Amit `₹333.33`**, **Riya pays Amit `₹233.33`**.

---

## API Overview

All endpoints except `/health` and `/auth/login` require `Authorization: Bearer <token>`.  
All monetary values in requests and responses are **integers in paise**.

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Server health check |
| `POST` | `/auth/login` | Login with `{ email, password }`, returns `{ token, user }` |
| `GET` | `/auth/me` | Returns the currently authenticated user |
| `GET` | `/users` | Lists seeded users (for the member picker) |
| `POST` | `/groups` | Create a group `{ name, memberIds }` |
| `GET` | `/groups` | List groups the logged-in user belongs to |
| `GET` | `/groups/:id` | Group details, expenses (newest first), balances, settlements, and suggestions |
| `POST` | `/groups/:id/expenses` | Add an expense `{ description, amount, paidBy }` |
| `POST` | `/groups/:id/settlements` | *(Bonus)* Record a payment `{ fromUserId, toUserId, amount }` |

---

## Answers to README Questions

### 1. How do you split an amount that doesn't divide equally, and why must the shares add up exactly?

Using integer division in paise, every member gets a base share of `Math.floor(amount / memberCount)`, and the leftover `remainder = amount % memberCount` paise are distributed as `+1` paisa to the first `remainder` members (sorted deterministically by user ID). For example, `₹100.00` (`10000` paise) among 3 people becomes `3334 + 3333 + 3333 = 10000` paise.

The shares must add up to the exact original amount so that money is never created or lost during rounding. In a ledger, that preserves the core double-entry invariant: the sum of all member balances in a group is always `0`.

### 2. Do you store balances or calculate them from expenses each time? What is the trade-off?

This app **calculates balances from the group's expenses and settlements on each read** (`calculateBalances` in `backend/src/lib/money.js`).

- **Pros:** Expenses and settlements are the single source of truth, so balances can never drift out of sync or become corrupted by a partial write. Adding features like "delete expense" or "edit settlement" is also straightforward and safe.
- **Cons:** As a group grows to tens of thousands of expenses, recomputing on every `GET /groups/:id` becomes slower than reading a precomputed value. At larger scale, I would store cached balance snapshots updated inside a database transaction (or maintain a ledger table with periodic rollups) while keeping the ability to recalculate and verify them from the raw entries.

---

## Assumptions

- Currency is INR; all API amounts are integer paise (`₹1.00 = 100` paise).
- `POST /groups` deduplicates `memberIds`, sorts them by user ID for predictable remainder distribution, and always includes the creator.
- Expense amounts must be strictly integers between `100` paise (`₹1.00`) and `10000000` paise (`₹1,00,000.00`).
- Settlements allow any positive integer paise from `1` (`₹0.01`) up to `10000000` (`₹1,00,000.00`) so users can settle exact odd remainders like `₹33.34`.
- The frontend converts rupee inputs to paise via string parsing rather than `parseFloat(x) * 100` to avoid IEEE-754 floating-point precision bugs (such as `19.99 * 100 = 1998.9999999999998`).
- If `JWT_SECRET` is not provided in `.env`, the backend generates a random ephemeral secret at startup so no hardcoded secret is committed. Tokens reset when the server restarts unless `JWT_SECRET` is set.
- Because storage is in-memory, created groups/expenses reset when the backend restarts.

---

## What I Skipped / Would Improve With More Time

- **Persistent database:** Swap `store.js` for PostgreSQL (with migrations and transactions) so data survives restarts.
- **Editing/deleting expenses and settlements:** With a soft-delete audit log rather than hard deletes.
- **Custom splits:** Exact amounts, percentages, or excluding specific members from an expense.
- **Pagination & filtering:** Paginate `GET /groups/:id` expenses for large groups.
- **Integration test suite & CI:** Automated end-to-end API tests running on pull requests plus rate limiting on `/auth/login`.
