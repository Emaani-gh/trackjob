// Authentication: users, password hashing, login sessions.
const crypto = require('node:crypto');
const { promisify } = require('node:util');
const { raw: db } = require('./db');

const scrypt = promisify(crypto.scrypt);
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 };

const SESSION_COOKIE = 'tj_session';
const SESSION_HOURS = 12;   // normal login: 12 hours, ends when the browser closes
const REMEMBER_DAYS = 30;   // "Remember me": 30 days
const USERNAME_RE = /^[a-z0-9._-]{3,32}$/;
const MIN_PASSWORD_LENGTH = 8;

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// ---------- Passwords (scrypt with a random salt per user) ----------
async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, 64, SCRYPT_OPTIONS);
  return `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`;
}

async function verifyPassword(password, stored) {
  const [algorithm, salt, hash] = String(stored).split('$');
  if (algorithm !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64');
  const actual = await scrypt(password, Buffer.from(salt, 'base64'), expected.length, SCRYPT_OPTIONS);
  return crypto.timingSafeEqual(actual, expected);
}

// Used when the username doesn't exist, so a wrong username takes as long as a wrong password
let dummyHash = null;
hashPassword('not-a-real-password').then((h) => { dummyHash = h; });

// ---------- Validation ----------
function normalizeUsername(value) {
  return String(value ?? '').trim().toLowerCase();
}

function validateUsername(username) {
  if (!USERNAME_RE.test(username)) {
    throw httpError(400, 'Username must be 3–32 characters: letters, numbers, dot, dash or underscore');
  }
}

function validatePassword(password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    throw httpError(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }
  if (password.length > 200) throw httpError(400, 'Password is too long');
}

// ---------- Database ----------
const stmt = {
  userByName: db.prepare('SELECT id, username, password_hash AS passwordHash, disabled_at AS disabledAt FROM users WHERE username = :username'),
  userById: db.prepare('SELECT id, username, password_hash AS passwordHash, disabled_at AS disabledAt FROM users WHERE id = :id'),
  insertUser: db.prepare('INSERT INTO users (username, password_hash) VALUES (:username, :passwordHash)'),
  updatePassword: db.prepare('UPDATE users SET password_hash = :passwordHash WHERE id = :id'),
  countUsers: db.prepare('SELECT COUNT(*) AS n FROM users'),
  claimOrphans: db.prepare('UPDATE applications SET user_id = :userId WHERE user_id IS NULL'),

  insertSession: db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (:tokenHash, :userId, :expiresAt)'),
  getSession: db.prepare(`
    SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = :tokenHash AND s.expires_at > :now AND u.disabled_at IS NULL
  `),
  deleteSession: db.prepare('DELETE FROM sessions WHERE token_hash = :tokenHash'),
  deleteOtherSessions: db.prepare('DELETE FROM sessions WHERE user_id = :userId AND token_hash != :keep'),
  deleteAllSessions: db.prepare('DELETE FROM sessions WHERE user_id = :userId'),
  deleteExpired: db.prepare('DELETE FROM sessions WHERE expires_at <= :now'),
};

const sqlTime = (date) => date.toISOString().replace('T', ' ').slice(0, 19); // UTC, like datetime('now')
const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

const userCount = () => stmt.countUsers.get().n;

async function createUser(rawUsername, password) {
  const username = normalizeUsername(rawUsername);
  validateUsername(username);
  validatePassword(password);
  if (stmt.userByName.get({ username })) throw httpError(409, 'This username is already taken');
  const isFirstUser = userCount() === 0;
  const { lastInsertRowid } = stmt.insertUser.run({ username, passwordHash: await hashPassword(password) });
  const id = Number(lastInsertRowid);
  // The first account takes over applications created before logins existed
  const claimed = isFirstUser ? stmt.claimOrphans.run({ userId: id }).changes : 0;
  return { user: { id, username }, claimed };
}

async function setPassword(userId, password) {
  validatePassword(password);
  stmt.updatePassword.run({ id: userId, passwordHash: await hashPassword(password) });
}

function findUser(rawUsername) {
  return stmt.userByName.get({ username: normalizeUsername(rawUsername) }) || null;
}

// Returns the user if username + password are correct, otherwise null
async function checkLogin(rawUsername, password) {
  const user = findUser(rawUsername);
  if (!user || user.disabledAt) {
    if (dummyHash) await verifyPassword(String(password), dummyHash); // same timing as a real check
    return null;
  }
  return (await verifyPassword(String(password), user.passwordHash)) ? { id: user.id, username: user.username } : null;
}

// ---------- Sessions (random token in an httpOnly cookie, only its hash is stored) ----------
const cookieOptions = () => ({
  httpOnly: true,                                   // JavaScript in the browser can't read it
  sameSite: 'lax',                                  // not sent with requests from other websites
  secure: process.env.COOKIE_SECURE === 'true',     // set to true once the site runs on HTTPS
  path: '/',
});

function startSession(res, userId, remember) {
  const token = crypto.randomBytes(32).toString('base64url');
  const lifetimeMs = remember ? REMEMBER_DAYS * 86_400_000 : SESSION_HOURS * 3_600_000;
  stmt.insertSession.run({ tokenHash: sha256(token), userId, expiresAt: sqlTime(new Date(Date.now() + lifetimeMs)) });
  // Without "remember me" the cookie has no maxAge, so it's deleted when the browser closes
  res.cookie(SESSION_COOKIE, token, remember ? { ...cookieOptions(), maxAge: lifetimeMs } : cookieOptions());
  return sha256(token);
}

function readToken(req) {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === SESSION_COOKIE) return decodeURIComponent(rest.join('='));
  }
  return null;
}

function endSession(req, res) {
  const token = readToken(req);
  if (token) stmt.deleteSession.run({ tokenHash: sha256(token) });
  res.clearCookie(SESSION_COOKIE, cookieOptions());
}

const endOtherSessions = (req, userId) => {
  const token = readToken(req);
  stmt.deleteOtherSessions.run({ userId, keep: token ? sha256(token) : '' });
};
const endAllSessions = (userId) => stmt.deleteAllSessions.run({ userId });
const cleanupSessions = () => stmt.deleteExpired.run({ now: sqlTime(new Date()) }).changes;

// ---------- Middleware ----------
// Puts the logged-in user on req.user, or answers 401
function requireAuth(req, res, next) {
  const token = readToken(req);
  const user = token ? stmt.getSession.get({ tokenHash: sha256(token), now: sqlTime(new Date()) }) : null;
  if (!user) return res.status(401).json({ error: 'Please log in' });
  req.user = { id: user.id, username: user.username };
  next();
}

// Blocks requests that change data when they come from another website (CSRF protection).
// The browser's "Origin" must match the address the page was loaded from. In development the
// Vite proxy (port 5173) forwards to this server (port 3000) and passes the original address
// in "X-Forwarded-Host" - a header other websites can't set on a user's browser.
function sameOriginOnly(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (origin) {
    let originHost = null;
    try { originHost = new URL(origin).host; } catch { /* invalid origin */ }
    const allowed = [req.get('host'), req.get('x-forwarded-host')].filter(Boolean);
    if (!allowed.includes(originHost)) return res.status(403).json({ error: 'Request blocked (different origin)' });
  }
  next();
}

// ---------- Brute-force protection for the login ----------
const MAX_FAILURES = 10;
const LOCK_MS = 15 * 60 * 1000;
const failures = new Map(); // "ip:..." / "user:..." -> { count, since }

function isLocked(key) {
  const f = failures.get(key);
  if (!f) return false;
  if (Date.now() - f.since > LOCK_MS) { failures.delete(key); return false; }
  return f.count >= MAX_FAILURES;
}
function recordFailure(key) {
  const f = failures.get(key);
  if (!f || Date.now() - f.since > LOCK_MS) failures.set(key, { count: 1, since: Date.now() });
  else f.count++;
}

const loginLimiter = {
  check(ip, username) {
    if (isLocked(`ip:${ip}`) || isLocked(`user:${normalizeUsername(username)}`)) {
      throw httpError(429, 'Too many failed logins. Please wait 15 minutes and try again.');
    }
  },
  fail(ip, username) {
    recordFailure(`ip:${ip}`);
    recordFailure(`user:${normalizeUsername(username)}`);
  },
  success(ip, username) {
    failures.delete(`ip:${ip}`);
    failures.delete(`user:${normalizeUsername(username)}`);
  },
};

module.exports = {
  httpError, hashPassword, verifyPassword, createUser, setPassword, findUser, checkLogin, userCount,
  startSession, endSession, endOtherSessions, endAllSessions, cleanupSessions,
  requireAuth, sameOriginOnly, loginLimiter, userById: (id) => stmt.userById.get({ id }),
};
