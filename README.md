# TrackJob – Job Application Tracker

A web app to track job applications: add, edit, delete, sort by any column,
filter by status, search, and export to CSV (opens directly in German Excel).

**Stack:** React (Vite) · Node.js / Express · SQLite (built into Node.js) · hosted on an Azure Windows Server VM

## Features
- Table sortable by company, position, status, date applied, days since applied, follow-up date …
- Status pipeline: Wishlist → Applied → Interview → Offer → Accepted / Rejected / No response
- Status counters that double as filters, plus a full-text search
- Overdue follow-ups highlighted
- CSV export
- Password protection (HTTP Basic Auth with brute-force lockout) and input validation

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
