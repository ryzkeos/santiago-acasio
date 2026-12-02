# Robinsons Parking Slot Grabber System

Smart Parking Slot Assignment

## About

A web app for managing a three-floor parking lot. The lot is held in fixed-size arrays (`lot[floor][type][slot]`) and every search, issue, and release uses plain linear search or direct index access. Built for a data structures and algorithms course.

- Staff and admin both park and release vehicles. Click an open slot to issue a ticket, click a taken slot to release it and print the receipt.
- Admin also manages staff accounts, sets prices per vehicle type (first hour and next hours), adds or removes slots in any floor section, and adds new vehicle categories.
- Fee = first hour price + (billed hours - 1) x next hours price. Every started hour is billed.

Stack: React 19, Vite, Tailwind CSS v4 (client). Node.js 22, Express 4, SQLite via `better-sqlite3` (server).

## Installation

Needs Node.js 22 or newer.

```bash
cd server && npm install && npm run dev
cd client && npm install && npm run dev
```

API runs on http://localhost:3001 and the client on http://localhost:5173. Sign in as `admin` / `admin123`, then create staff accounts from the Staff Accounts tab.

Optional: copy `server/.env.example` to `server/.env` to set `PORT`, `JWT_SECRET`, `ADMIN_USERNAME`, and `ADMIN_PASSWORD`. The admin login is read only when the database is first created. To change it later, delete `server/parking.db*` (this erases all data) and restart. Set your own `JWT_SECRET` before deploying.

## Usage

- Dashboard: Vehicle Entry, Vehicle Exit, and the floor map. Open slot opens the entry dialog, taken slot opens the exit dialog.
- Pricing & Slots (admin): save prices, add or remove slots (1 to 24 per section, removed slots must be empty), add a vehicle category (name, prices, slots per floor). Every category has a delete button in the Pricing rows (blocked while vehicles are parked in it).
- Staff Accounts (admin): add, edit, reset password, deactivate, delete.
- Floor Map (admin): live read-only view.
- Engine test: `cd server && node test.js` (delete `parking.db*` first).

## Credits

Built for a data structures and algorithms course.

## Version History

- v0.3.1: delete any vehicle category, including the starting three
- v0.3: toast messages, remove slots, vehicle categories, one-line latest ticket table
- v0.2: admin can park and release, per-type pricing (first hour, next hours), add slots, entry dialog, title case labels
- v0.1: staff dashboard, admin staff accounts, floor map, receipts
