# TrackJob – Job Application Tracker

A web app to track job applications: add, edit, delete, sort by any column,
filter by status, search, and export to CSV (opens directly in German Excel).

**Stack:** React (Vite) · Node.js / Express · SQLite (built into Node.js) · hosted on an Azure Windows Server VM

## Features
- Table sortable by company, position, status, date applied, days since applied, follow-up date …
- Status pipeline: Wishlist → Applied → Interview → Offer → Accepted / Rejected / No response
- Status counters that double as filters, plus a full-text search
- Overdue follow-ups highlighted
- Automatic follow-up reminders and auto-close (see below)
- CSV export
- Password protection (HTTP Basic Auth with brute-force lockout) and input validation

## Follow-up rules
| When | What happens |
|---|---|
| Application added as "Applied" | 1st follow-up reminder **2 weeks** after applying (if no date is entered) |
| 1st follow-up marked as done | Dated note added, 2nd reminder **2 weeks** later |
| 2nd follow-up marked as done | No more reminders – waiting for a reply |
| **4 weeks** after the 2nd follow-up, still "Applied" | Status set to **No response** automatically, with a note |

Change the status yourself at any time (e.g. Interview, Rejected) – the automatic steps stop.
On time, this means: follow-ups in week 2 and week 4, "No response" in week 8.
The numbers live in `server/rules.js` and `client/src/constants.js`.

## Mobile
On phones the table shows only company (with position), status and date applied.
Tap a row to open the full details with all fields, notes and actions.

## Project structure
```
trackjob/
├── client/            React frontend (Vite)
│   └── src/
│       ├── App.jsx            main page: state, sorting, filtering
│       ├── api.js             calls to the Express API
│       ├── utils.js           sort / filter / date / CSV helpers
│       ├── constants.js       statuses and table columns
│       └── components/        table, form, status chips, badge
└── server/            Express API
    ├── index.js               app setup, security, serves the React build
    ├── auth.js                login (Basic Auth)
    ├── db.js                  SQLite database
    ├── validate.js            input checks
    └── routes/applications.js REST routes
```

## API
| Method | Route                    | Description        |
|--------|--------------------------|--------------------|
| GET    | /api/applications        | List all           |
| POST   | /api/applications        | Create             |
| PUT    | /api/applications/:id    | Update             |
| DELETE | /api/applications/:id    | Delete             |
| POST   | /api/applications/:id/follow-up | Record a follow-up |

## Run locally (development)
Requires Node.js 22.13 or newer.
```
npm run install:all     # installs root, server and client packages
npm run dev             # starts API (port 3000) + React (port 5173)
```
Open http://localhost:5173

## Run in production (Azure VM)
```
npm run install:all
npm run build                         # builds React into client/dist
copy server\.env.example server\.env  # then edit: NODE_ENV=production, APP_PASSWORD=...
npm start                             # app + API on http://localhost:3000
```
The database is stored in `server/data/trackjob.db` – back up this folder.
