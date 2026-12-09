# BidBazaar — Live Bidding Store (Free Full-Stack)

A live bidding e-commerce store: every price is made by bidding. 60 lots in 6 categories
(Timepieces, Tech, Gaming, Fashion, Beauty, Home — 10 each), live countdown timers,
anti-snipe clock (a bid in the last 30 seconds extends the clock by 30 seconds),
quick-bid + custom bid, Buy Now, cart, checkout, order history, watchlist,
search / category / sort, register & login (JWT), and an admin panel.

**Admin rule:** the **first account that registers** becomes the admin. The admin panel
is visible **only** to that account — no other user ever sees it. So register your own
account first, immediately after deploying.

**Demo bidders:** simulated rival bidders keep the floor alive and are clearly labeled
"DEMO" in the UI. Turn them off for a real store with `SIMULATED_BIDDERS=false`.

**Stack (all free tiers):** React (Vite) on Netlify · Node.js + Express + Socket.io on
Render free · MongoDB Atlas free cluster (Mongoose). A real `.com` domain is never free
anywhere, but the free Netlify subdomain (e.g. `bidbazaar.netlify.app`) works fully.

## Project structure

```
bidbazaar-deploy/
├── frontend/          React (Vite) app  → Netlify
│   ├── src/App.jsx    whole UI (shop, cart, checkout, orders, admin)
│   ├── src/styles.css responsive: mobile / tablet / laptop
│   ├── netlify.toml
│   └── .env.example   VITE_API_URL
├── backend/           Node + Express + Socket.io → Render
│   ├── src/index.js   API, auth, bidding, admin, simulator
│   ├── src/models.js  Mongoose models (User, Product, Bid, Order)
│   ├── src/seedData.js 60 demo products (fictional brands, Pexels photos)
│   └── .env.example
├── netlify.toml       repo-root Netlify config (base = frontend)
└── render.yaml        Render Blueprint for the backend
```

## Run locally

```bash
# Terminal 1 — backend (no Atlas needed: in-memory MongoDB demo)
cd backend && npm install && npm start        # http://localhost:4000

# Terminal 2 — frontend
cd frontend && npm install && npm run dev     # http://localhost:5173
```

The backend seeds the 60 demo products automatically on first start.
Register the first account — that account is the admin.

## Free deployment, step by step

### 1. MongoDB Atlas (free database)
1. Create a free account at mongodb.com/atlas → **Build a Database** → **M0 Free** cluster.
2. **Database Access** → add a database user (username + password; save them).
3. **Network Access** → **Add IP Address** → **Allow access from anywhere** (`0.0.0.0/0`)
   (needed because Render's free IPs change).
4. **Connect** → **Drivers** → copy the connection string, e.g.
   `mongodb+srv://USER:PASSWORD@cluster0.xxxx.mongodb.net/bidbazaar?retryWrites=true&w=majority`
   Replace `USER`/`PASSWORD` with your database user. This is your `MONGODB_URI`.

### 2. Render (free backend)
1. Push this folder to a GitHub repo.
2. render.com → **New** → **Blueprint** → connect the repo (`render.yaml` is detected),
   **or** New → Web Service → root directory `backend`, build `npm install`, start `npm start`, plan **Free**.
3. Set environment variables (dashboard → your service → **Environment**):

   | Variable | Value |
   |---|---|
   | `MONGODB_URI` | your Atlas connection string from step 1 |
   | `JWT_SECRET` | any long random string (keep secret) |
   | `CLIENT_ORIGIN` | your Netlify URL, e.g. `https://bidbazaar.netlify.app` (add after step 3, then redeploy) |
   | `SIMULATED_BIDDERS` | `true` for demo, `false` for a real store |

4. Deploy. Your backend URL looks like `https://bidbazaar-backend.onrender.com`.
   Check `https://bidbazaar-backend.onrender.com/api/health` → `{"ok":true,...}`.
   Note: Render free services sleep after ~15 min idle; the first visit after sleep takes ~30–60s to wake.

### 3. Netlify (free frontend)
1. netlify.com → **Add new site** → **Import an existing project** → connect the same GitHub repo.
   The included `netlify.toml` sets base `frontend`, build `npm run build`, publish `dist`.
2. **Site settings → Environment variables** → add:
   `VITE_API_URL` = `https://bidbazaar-backend.onrender.com` (your Render URL, no trailing slash).
3. Deploy. Your store is live at `https://<your-site>.netlify.app` (rename the site in
   Site settings → Change site name, e.g. `bidbazaar`).
4. Go back to Render and set `CLIENT_ORIGIN` to your exact Netlify URL, then redeploy the backend.
5. **Open your store and register your account first** — you become the only admin.

## Environment variables summary

Backend (`backend/.env.example`): `PORT`, `MONGODB_URI` (`memory` = local in-memory demo),
`JWT_SECRET`, `CLIENT_ORIGIN`, `SIMULATED_BIDDERS`.
Frontend (`frontend/.env.example`): `VITE_API_URL`.

## Before selling / real use
- Set `SIMULATED_BIDDERS=false` and remove the demo label expectation (it hides automatically).
- Replace demo products/photos with real ones (admin panel can add lots; edit `backend/src/seedData.js` for the catalog).
- Checkout is a demo order form — connect a real payment provider (e.g. Stripe) to take money.
- Use a strong `JWT_SECRET`; never commit real `.env` files.
