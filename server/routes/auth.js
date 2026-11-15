const express = require('express');
const auth = require('../auth');

const router = express.Router();
const signupEnabled = () => process.env.SIGNUP_ENABLED === 'true';

// GET /api/auth/config - what the login page should offer
router.get('/config', (req, res) => {
  res.json({ signupEnabled: signupEnabled() });
});

// GET /api/auth/me - who is logged in (401 if nobody)
router.get('/me', auth.requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// POST /api/auth/login { username, password, remember }
router.post('/login', async (req, res) => {
  const { username, password, remember } = req.body || {};
  if (!username || !password) throw auth.httpError(400, 'Please enter username and password');
  auth.loginLimiter.check(req.ip, username);

  const user = await auth.checkLogin(username, password);
  if (!user) {
    auth.loginLimiter.fail(req.ip, username);
    throw auth.httpError(401, 'Wrong username or password');
  }
  auth.loginLimiter.success(req.ip, username);
  auth.startSession(res, user.id, Boolean(remember));
  res.json({ user });
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  auth.endSession(req, res);
  res.status(204).end();
});

// POST /api/auth/register { username, password } - only when SIGNUP_ENABLED=true
router.post('/register', async (req, res) => {
  if (!signupEnabled()) throw auth.httpError(403, 'Sign-up is currently disabled');
  const { username, password } = req.body || {};
  auth.loginLimiter.check(req.ip, username);
  const { user } = await auth.createUser(username, password);
  auth.startSession(res, user.id, false);
  res.status(201).json({ user });
});

// POST /api/auth/change-password { currentPassword, newPassword }
// Logs out all other devices.
router.post('/change-password', auth.requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  const ok = await auth.checkLogin(req.user.username, currentPassword || '');
  if (!ok) throw auth.httpError(400, 'Current password is wrong');
  await auth.setPassword(req.user.id, newPassword);
  auth.endOtherSessions(req, req.user.id);
  res.status(204).end();
});

module.exports = router;
