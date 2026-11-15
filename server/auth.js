const crypto = require('node:crypto');

// Compare two strings in constant time (prevents timing attacks)
function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

const MAX_FAILURES = 10;
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes

// HTTP Basic Auth middleware with simple brute-force protection
function basicAuth(username, password) {
  const failures = new Map(); // ip -> { count, since }

  return (req, res, next) => {
    const ip = req.ip;
    const entry = failures.get(ip);
    if (entry && Date.now() - entry.since > WINDOW_MS) failures.delete(ip);
    if (failures.get(ip)?.count >= MAX_FAILURES) {
      return res.status(429).send('Too many failed logins. Try again in 15 minutes.');
    }

    const header = req.headers.authorization || '';
    if (header.startsWith('Basic ')) {
      const decoded = Buffer.from(header.slice(6), 'base64').toString('utf8');
      const sep = decoded.indexOf(':');
      const userOk = safeEqual(decoded.slice(0, sep), username);
      const passOk = safeEqual(decoded.slice(sep + 1), password);
      if (sep > -1 && userOk && passOk) {
        failures.delete(ip);
        return next();
      }
      const f = failures.get(ip) || { count: 0, since: Date.now() };
      f.count++;
      failures.set(ip, f);
    }

    res.set('WWW-Authenticate', 'Basic realm="Job Tracker", charset="UTF-8"');
    res.status(401).send('Login required');
  };
}

module.exports = basicAuth;
