const path = require('node:path');
const fs = require('node:fs');

// Load settings from server/.env (if the file exists)
try {
  process.loadEnvFile(path.join(__dirname, '.env'));
} catch {
  /* no .env file - use defaults */
}

const express = require('express');
const auth = require('./auth');
const authRouter = require('./routes/auth');
const applicationsRouter = require('./routes/applications');
const db = require('./db');

const PORT = Number(process.env.PORT) || 3000;
// Which network address to listen on. Not set = all addresses (IPv4 + IPv6), e.g. reachable
// via the VM's Tailscale IP. 127.0.0.1 = this machine only (when "tailscale serve" sits in front).
const HOST = process.env.HOST || undefined;
const IS_PROD = process.env.NODE_ENV === 'production';

const app = express();
app.disable('x-powered-by');
// Behind IIS / a reverse proxy: trust it for the real client IP and HTTPS
if (process.env.TRUST_PROXY === 'true') app.set('trust proxy', 'loopback');

// Basic security headers on every response
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy':
      "default-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'",
  });
  next();
});

app.use(express.json({ limit: '100kb' }));
app.use('/api', auth.sameOriginOnly);

// ---- API routes ----
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRouter);                                  // login, logout, register...
app.use('/api/applications', auth.requireAuth, applicationsRouter); // only for logged-in users
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// ---- Serve the built React app (after "npm run build") ----
const distDir = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (req, res) => res.sendFile(path.join(distDir, 'index.html')));
} else {
  app.get('/', (req, res) =>
    res.send('API is running. In development open http://localhost:5173 - or run "npm run build" first.')
  );
}

// ---- Error handler: turns thrown errors into JSON responses ----
app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Server error' : err.message });
});

// Check for applications that should become "No response" - at start and every hour
function runAutoClose() {
  const changed = db.autoCloseOverdue();
  if (changed) console.log(`Set ${changed} application(s) to "No response" (no reply after 2 follow-ups).`);
}
runAutoClose();
setInterval(() => {
  runAutoClose();
  auth.cleanupSessions(); // remove expired logins
}, 60 * 60 * 1000);

if (auth.userCount() === 0) {
  console.warn('No account exists yet. Create one with:  npm run create-user -- <username>');
}

app.listen(PORT, HOST, () => {
  console.log(`Job Tracker running on port ${PORT}, ${HOST ? `address ${HOST}` : 'all addresses'} (${IS_PROD ? 'production' : 'development'})`);
});
