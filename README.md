# TrackJob – Job Application Tracker

A full-stack web app to track job applications: a dashboard with charts, automatic follow-up
reminders, an archive, user accounts – and a mobile-friendly layout.
Built with **React**, **Node.js / Express** and **SQLite**, deployed on an **Azure Windows Server VM**.

---

## Features

**Applications**
- Add, edit and view applications: company, position, location, status, dates, source, salary, contact, job link, notes
- Status pipeline: *Wishlist → Applied → Interview → Offer → Accepted / Rejected / No response*
- Table sortable by any column, filter by status, full-text search
- CSV export (semicolon-separated with BOM, opens directly in German Excel)

**Dashboard**
- Key figures: applications, response rate, interviews, follow-ups due
- **Pipeline** donut chart by status – hover for details, click to filter the table
- **Activity** chart: applications sent per week (labelled by the week's Monday, e.g. "2 Nov"), last 8 weeks

**Follow-ups** (see [Follow-up rules](#follow-up-rules))
- Automatic reminders in a **To do** box, one click to mark a follow-up as done
- Status set to *No response* automatically when there is no reply after two follow-ups

**Delete & Archive**
- *Delete* moves an application to the **Archive**, with **Undo**
- Restore from the archive, or delete permanently (with confirmation)

**Accounts & security** (see [Login & accounts](#login--accounts))
- Login with username and password, each user sees only their own data
- Hashed passwords, secure session cookies, CSRF and brute-force protection

**Mobile**
- On phones the table shows only company, status and date applied – tap a row for full details in a bottom sheet

---

## Tech stack

| Part | Technology |
|---|---|
| Frontend | React 19, Vite, plain CSS (no UI library) |
| Backend | Node.js 22+, Express 5 |
| Database | SQLite via Node's built-in `node:sqlite` (no database server, no native build) |
| Auth | Session cookies, passwords hashed with scrypt (`node:crypto`) |
| Hosting | Azure Windows Server VM (planned: IIS reverse proxy with HTTPS) |

---

## Getting started (local development)

Requires **Node.js 22.13 or newer** (`node -v`).

```bash
npm run install:all                 # install root, server and client packages

cd server
npm run create-user -- <username>   # once: create your account (asks for a password)
npm run seed                        # optional: add 5 sample applications
cd ..

npm run dev                         # starts API (port 3000) + React (port 5173)
```

Open **http://localhost:5173** and log in.

### Scripts

| Where | Command | What it does |
|---|---|---|
| root | `npm run install:all` | Install all packages |
| root | `npm run dev` | Start API + React with live reload |
| root | `npm run build` | Build React into `client/dist` |
| root | `npm start` | Start the server in production mode (serves the built React app) |
| server | `npm run create-user -- <name>` | Create an account |
| server | `npm run create-user -- <name> --reset` | Set a new password (logs out all devices) |
| server | `npm run seed` | Add sample data to the first account (`-- --force` to add again) |

---

## Configuration

Copy `server/.env.example` to `server/.env` and adjust:

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | Port of the server |
| `NODE_ENV` | `development` | Set to `production` on the VM |
| `SIGNUP_ENABLED` | `false` | `true` shows "Create an account" on the login page |
| `COOKIE_SECURE` | `false` | `true` once the site runs on HTTPS (cookie only sent over HTTPS) |
| `TRUST_PROXY` | `false` | `true` when running behind IIS / a reverse proxy on the same machine |
| `DB_PATH` | `server/data/trackjob.db` | Optional: other location for the database file |

---

## Follow-up rules

| When | What happens |
|---|---|
| Application saved as *Applied*, follow-up field empty | 1st reminder **2 weeks** after applying |
| 1st follow-up marked as done | Dated note added, 2nd reminder **2 weeks** later |
| 2nd follow-up marked as done | No more automatic reminders – waiting for a reply |
| Further follow-ups (3rd, 4th …) | Always possible – each one adds a dated note and restarts the countdown |
| Follow-up date set by hand after the 2nd follow-up | Reminder on that date; automatic *No response* is paused until then |
| **4 weeks** after the latest follow-up (or the later date you set), still *Applied* | Status set to **No response** automatically, with a note |

- On time this means: follow-ups in week 2 and week 4, *No response* in week 8.
- Example: HR says "decision in 6 weeks" → set the follow-up date accordingly; you get a reminder then,
  and *No response* only comes 4 weeks after that date (or after your next follow-up).
- Change the status yourself at any time (Interview, Rejected …) – the automatic steps stop.
- A follow-up date you enter yourself is never overwritten. If the application date changes and the
  follow-up was still the automatic one, it moves along.
- The check runs when the server starts, every hour, and whenever the list is loaded.
- Timings are in `server/rules.js` and `client/src/constants.js`.

---|---|
| Application saved as *Applied*, follow-up field empty | 1st reminder **2 weeks** after applying |
| 1st follow-up marked as done | Dated note added, 2nd reminder **2 weeks** later |
| 2nd follow-up marked as done | No more reminders – waiting for a reply |
| **4 weeks** after the 2nd follow-up, still *Applied* | Status set to **No response** automatically, with a note |

- On time this means: follow-ups in week 2 and week 4, *No response* in week 8.
- Change the status yourself at any time (Interview, Rejected …) – the automatic steps stop.
- The follow-up date can always be set by hand (e.g. "they'll reply by 1 Dec"); a manual date is never overwritten.
  If the application date changes and the follow-up was still the automatic one, it moves along.
- The check runs when the server starts, every hour, and whenever the list is loaded.
- Timings are in `server/rules.js` and `client/src/constants.js`.

---

## Login & accounts

- **Authentication:** username + password. Passwords are hashed with **scrypt** and a random salt per user.
  After login the server sets an **httpOnly, SameSite=Lax** session cookie. Only a SHA-256 hash of the
  session token is stored in the database.
- **Sessions:** 12 hours (ends when the browser closes), or 30 days with *Remember me*.
- **Authorization:** every application belongs to a user. All application routes require a valid session
  and only return or change the user's own applications – other ids return 404.
- **Sign-up is disabled by default.** Accounts are created on the server with `npm run create-user`.
  The first account takes over all applications created before logins existed.
- **Change password** in the user menu (logs out all other devices). Forgotten password: `--reset` on the server.

### Security measures
| Threat | Protection |
|---|---|
| Stolen database | Passwords hashed (scrypt), session tokens hashed (SHA-256) |
| Password guessing | 10 failed logins → 15 minutes lockout per IP and per username; same response time for unknown users |
| Cookie theft via JavaScript (XSS) | `httpOnly` cookie, Content-Security-Policy, React escapes all output, only `http(s)` links allowed |
| Requests from other websites (CSRF) | `SameSite=Lax` cookie + server checks the `Origin` header on every change |
| Clickjacking | `X-Frame-Options: DENY`, `frame-ancestors 'none'` |
| Oversized / invalid input | Body limit 100 KB, length and format checks on every field |

---

## Database

A single SQLite file: **`server/data/trackjob.db`** (plus `-wal` / `-shm` helper files while running).
It is excluded from Git. Tables and new columns are created automatically on start.

| Table | Contents |
|---|---|
| `applications` | Applications incl. follow-up state, archive date and owner (`user_id`) |
| `users` | Username and password hash |
| `sessions` | Active logins (token hashes and expiry) |

To look inside: [DB Browser for SQLite](https://sqlitebrowser.org) or the VS Code extension *SQLite Viewer*
(only edit while the app is stopped).

**Backup:** stop the app and copy the `server/data` folder.

---

## API

All `/api/applications` routes require a logged-in session.

### Applications
| Method | Route | Description |
|---|---|---|
| GET | `/api/applications` | List the user's applications (active + archived) |
| POST | `/api/applications` | Create |
| PUT | `/api/applications/:id` | Update |
| POST | `/api/applications/:id/follow-up` | Record a follow-up |
| POST | `/api/applications/:id/archive` | Move to archive ("Delete" in the app) |
| POST | `/api/applications/:id/restore` | Restore from archive |
| DELETE | `/api/applications/:id` | Delete permanently (only archived applications) |

### Auth
| Method | Route | Description |
|---|---|---|
| GET | `/api/auth/config` | Is sign-up enabled? |
| GET | `/api/auth/me` | Logged-in user (401 if none) |
| POST | `/api/auth/login` | `{ username, password, remember }` |
| POST | `/api/auth/logout` | End the session |
| POST | `/api/auth/register` | Create account (only if `SIGNUP_ENABLED=true`) |
| POST | `/api/auth/change-password` | `{ currentPassword, newPassword }` |
| GET | `/api/health` | Health check (public) |

---

## Project structure

```
trackjob/
├── package.json                 scripts for the whole project
├── client/                      React frontend (Vite)
│   ├── vite.config.js           dev server + /api proxy to port 3000
│   └── src/
│       ├── main.jsx             entry point
│       ├── App.jsx              main page: data, views, sorting, filtering
│       ├── api.js               calls to the Express API
│       ├── constants.js         statuses, columns, follow-up rules
│       ├── utils.js             sort / filter / date / CSV helpers
│       ├── index.css            all styles
│       └── components/
│           ├── AuthGate.jsx             login page or app
│           ├── LoginPage.jsx            login / create account
│           ├── UserMenu.jsx             avatar menu: change password, log out
│           ├── ChangePasswordDialog.jsx
│           ├── Reminders.jsx            "To do" box
│           ├── StatsCards.jsx           key figures
│           ├── StatusChart.jsx          pipeline donut chart
│           ├── ActivityChart.jsx        applications per week
│           ├── ApplicationTable.jsx     sortable table
│           ├── ApplicationDetails.jsx   details dialog / mobile bottom sheet
│           ├── ApplicationForm.jsx      add / edit form
│           ├── StatusBadge.jsx, IconButton.jsx, Toast.jsx
└── server/                      Express API
    ├── index.js                 app setup, security headers, routes, serves the React build
    ├── auth.js                  users, password hashing, sessions, auth middleware
    ├── db.js                    SQLite: tables, migrations, queries
    ├── rules.js                 follow-up timing
    ├── validate.js              input checks
    ├── create-user.js           create an account / reset a password
    ├── seed.js                  sample data
    ├── .env.example             configuration template
    └── routes/
        ├── auth.js              login, logout, register, change password
        └── applications.js      application routes
```

---

## Deployment (Azure Windows Server VM)

```powershell
git clone <repo-url> C:\apps\trackjob
cd C:\apps\trackjob
npm run install:all
npm run build                           # React -> client/dist
copy server\.env.example server\.env    # set NODE_ENV=production
cd server
npm run create-user -- <username>
cd ..
npm start                               # http://localhost:3000
```

Checklist:
1. **Windows Firewall + NSG:** open only the port you need, ideally restricted to your own IP.
2. **Run as a service:** Task Scheduler (at startup, as SYSTEM) or NSSM, so the app restarts after a reboot.
3. **HTTPS:** IIS as reverse proxy + a free Let's Encrypt certificate (win-acme).
   Then set `COOKIE_SECURE=true` and `TRUST_PROXY=true` and close port 3000 to the internet.
4. **Backups:** copy `server/data` daily (e.g. `azcopy` to Azure Blob Storage) and/or enable Azure Backup.
5. **Updates:** `git pull`, `npm run install:all`, `npm run build`, restart the service.

---

## Roadmap

- [x] Applications CRUD, sorting, filtering, search, CSV export
- [x] Dashboard: key figures, pipeline donut, weekly activity
- [x] Follow-up reminders and automatic *No response*
- [x] Archive with undo / restore / permanent delete
- [x] Mobile layout with details bottom sheet
- [x] User accounts, sessions, per-user data
- [ ] Deploy to the Azure VM with HTTPS
- [ ] Automated backups to Azure Blob Storage
- [ ] Email reminders for due follow-ups
- [ ] Open sign-up / admin role for multiple users
- [ ] Docker image + Azure Container Apps
