const crypto = require('crypto');
const { verifyPassword, hashPassword } = require('./db');

const COOKIE = 'mypak_admin';
const TTL_MS = 12 * 60 * 60 * 1000;

function parseCookies(header = '') {
  return Object.fromEntries(header.split(';').map((p) => p.trim().split('=')).filter((p) => p[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));
}

function makeAuth(db, { secureCookie = false } = {}) {
  const loginAttempts = new Map();

  function login(req, res) {
    const ip = req.ip || 'x';
    const now = Date.now();
    const rec = loginAttempts.get(ip) || { n: 0, t: now };
    if (now - rec.t > 15 * 60 * 1000) { rec.n = 0; rec.t = now; }
    if (rec.n >= 10) return res.status(429).json({ error: 'Terlalu banyak cubaan. Cuba lagi selepas 15 minit.' });
    const { username, password } = req.body || {};
    const row = typeof username === 'string' && db.prepare('SELECT * FROM admins WHERE username = ?').get(username);
    if (!row || typeof password !== 'string' || !verifyPassword(password, row.salt, row.hash)) {
      rec.n += 1; loginAttempts.set(ip, rec);
      return res.status(401).json({ error: 'Nama pengguna atau kata laluan salah.' });
    }
    loginAttempts.delete(ip);
    const token = crypto.randomBytes(32).toString('hex');
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now);
    db.prepare('INSERT INTO sessions (token, username, expires_at) VALUES (?, ?, ?)').run(token, row.username, now + TTL_MS);
    res.setHeader('Set-Cookie', `${COOKIE}=${token}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${TTL_MS / 1000}${secureCookie ? '; Secure' : ''}`);
    res.json({ username: row.username });
  }

  function current(req) {
    const token = parseCookies(req.headers.cookie)[COOKIE];
    if (!token) return null;
    const s = db.prepare('SELECT * FROM sessions WHERE token = ?').get(token);
    if (!s || s.expires_at < Date.now()) return null;
    return { username: s.username, token };
  }

  function requireAdmin(req, res, next) {
    const who = current(req);
    if (!who) return res.status(401).json({ error: 'Sila log masuk sebagai admin.' });
    req.admin = who;
    next();
  }

  function logout(req, res) {
    const who = current(req);
    if (who) db.prepare('DELETE FROM sessions WHERE token = ?').run(who.token);
    res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; Path=/; SameSite=Strict; Max-Age=0`);
    res.json({ ok: true });
  }

  function changePassword(req, res) {
    const { current: cur, next: nxt } = req.body || {};
    const row = db.prepare('SELECT * FROM admins WHERE username = ?').get(req.admin.username);
    if (typeof cur !== 'string' || !verifyPassword(cur, row.salt, row.hash)) return res.status(400).json({ error: 'Kata laluan semasa salah.' });
    if (typeof nxt !== 'string' || nxt.length < 8) return res.status(400).json({ error: 'Kata laluan baharu mesti sekurang-kurangnya 8 aksara.' });
    const { salt, hash } = hashPassword(nxt);
    db.prepare('UPDATE admins SET salt = ?, hash = ? WHERE username = ?').run(salt, hash, row.username);
    db.prepare('DELETE FROM sessions WHERE username = ? AND token != ?').run(row.username, req.admin.token);
    res.json({ ok: true });
  }

  return { login, logout, current, requireAdmin, changePassword };
}

module.exports = { makeAuth };
