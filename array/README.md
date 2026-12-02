# Robinsons Parking Slot Grabber System

A web app for managing a three-floor parking lot. Staff issue parking tickets to the first free slot for a vehicle type (motorcycle, electric, or car) and release them when the vehicle leaves. An admin manages staff accounts and watches a live map of every floor.

<<<<<<< HEAD
The parking lot is held in fixed-size arrays (`lot[floor][type][slot]`), and finding, issuing, and releasing slots uses plain linear search over those arrays. The project was built for a data structures and algorithms course.
=======
- **Stack:** React 19 + Vite + Tailwind CSS v4 (client) · Node.js 22 + Express 4 + SQLite via `better-sqlite3` (server)
- **Design:** Clean Minimal. Light neutrals, one blue accent, everything on a 12-column grid
>>>>>>> 534696c83b56ac3970cec487ac5a9688da51c0aa

**Stack:** React 19, Vite, and Tailwind CSS v4 for the client. Node.js 22, Express 4, and SQLite (`better-sqlite3`) for the server.

## Installation

You need **Node.js 22 or newer**.

```bash
git clone https://github.com/weimodein/robinsons-parking-slot-grabber.git
cd robinsons-parking-slot-grabber
```

<<<<<<< HEAD
Start the API server, which runs on http://localhost:3001:

```bash
cd server
npm install
npm run dev
```
=======
Admin login: set `ADMIN_USERNAME` and `ADMIN_PASSWORD` in `server/.env` (defaults `admin` / `admin123`). Create staff accounts (for example `juan`) from the admin page.

Optional settings: copy `server/.env.example` to `server/.env` to set `PORT`, `JWT_SECRET`, and the admin login. The admin login is only read when the admin account is first created, so after changing it delete `server/parking.db*` (this erases all data) and restart. The npm scripts load it automatically (Node 22.9+); without it the dev defaults are used. Set your own `JWT_SECRET` before deploying anywhere real.

>>>>>>> 534696c83b56ac3970cec487ac5a9688da51c0aa

In a second terminal, start the client, which runs on http://localhost:5173:

<<<<<<< HEAD
```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173 and sign in as the admin (`admin` / `admin123`). Create staff accounts from the admin page.

### Optional configuration

Copy `server/.env.example` to `server/.env` to set `PORT`, `JWT_SECRET`, `ADMIN_USERNAME`, and `ADMIN_PASSWORD`. The admin login is read only when the database is first created. To apply a new one, delete `server/parking.db*` and restart; this erases all data. Set your own `JWT_SECRET` before deploying.
=======
```text
parking-grabber/
├─ server/
│  ├─ index.js                # Express app, routes, error handler   (M1, M4, M5, M7)
│  ├─ db.js                   # SQLite tables, seed admin, queries   (M2)
│  ├─ parkingLot.js           # arrays + the 3 algorithms             (M3)
│  ├─ auth.js                 # login, requireAuth, requireRole      (M4)
│  ├─ test.js                 # array engine test script              (M3)
│  └─ parking.db              # created on first run (git-ignored)
└─ client/
   ├─ index.html              # Inter font link
   ├─ vite.config.js          # React + Tailwind plugins, /api proxy
   └─ src/
      ├─ index.css            # @import "tailwindcss" + @theme tokens
      ├─ main.jsx
      ├─ App.jsx              # routes + role guard                   (M4)
      ├─ api.js               # fetch wrapper with the token          (M4)
      ├─ pages/               # Login, StaffDashboard, AdminStaff, AdminMap
      └─ components/          # ui.jsx (shared pieces) + dashboard components
```
>>>>>>> 534696c83b56ac3970cec487ac5a9688da51c0aa
