import http from 'node:http';
import { readFileSync } from 'node:fs';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const demo = process.env.DEMO_MODE === '1';
const demoEmail = 'sophie@example.com';
const demoPassword = 'WelcomeKiara!';
const hashPassword = (password, salt) => scryptSync(password, salt, 64).toString('hex');
if (process.argv[2] === 'hash') {
  const password = readFileSync(0, 'utf8').replace(/\r?\n$/, '');
  if (!password) throw Error('Provide a password on standard input.');
  const salt = randomBytes(16).toString('hex');
  console.log(JSON.stringify({ salt, passwordHash: hashPassword(password, salt) }));
  process.exit();
}

const example = JSON.parse(readFileSync(new URL('./students.example.json', import.meta.url), 'utf8'));
const accounts = demo ? [{ ...example[0], email: demoEmail, salt: 'demo', passwordHash: hashPassword(demoPassword, 'demo') }]
  : JSON.parse(readFileSync(process.env.STUDENTS_FILE || './students.json', 'utf8'));
const database = new DatabaseSync(process.env.DATABASE_PATH || (demo ? 'demo.sqlite' : 'portal.sqlite'));
database.exec('CREATE TABLE IF NOT EXISTS homework (email TEXT, assignment TEXT, PRIMARY KEY (email, assignment))');
const sessions = new Map();
const attempts = new Map();
const maxAge = 60 * 60 * 12;
const cookie = (value, age) => `tk_session=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${age}${process.env.SECURE_COOKIES === '1' ? '; Secure' : ''}`;
const staticFiles = new Map([
  ['/', ['index.html', 'text/html']], ['/style.css', ['style.css', 'text/css']],
  ['/app.js', ['app.js', 'text/javascript']],
]);

async function readJson(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 4096) throw Error('Request too large');
  }
  return JSON.parse(body);
}

http.createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cache-Control', 'no-store');
  const json = (status, data) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
  };
  const token = req.headers.cookie?.match(/(?:^|; )tk_session=([a-f0-9]+)/)?.[1];
  const session = sessions.get(token);
  const account = session?.expires > Date.now() ? session.account : undefined;
  try {
    if (req.method === 'GET' && staticFiles.has(path)) {
      const [file, type] = staticFiles.get(path);
      const data = readFileSync(new URL('./public/' + file, import.meta.url));
      res.writeHead(200, { 'Content-Type': type });
      return res.end(data);
    }
    if (req.method === 'GET' && path === '/api/session') {
      if (!account && !demo) return json(401, {});
      const { passwordHash, salt, materials, ...student } = account || example[0];
      const completedHomework = account ? database.prepare('SELECT assignment FROM homework WHERE email = ?').all(account.email).map(row => row.assignment) : [];
      return json(200, { ...student, signedIn: Boolean(account), demo, completedHomework, materials: materials.map(({ content, ...material }) => material) });
    }
    if (req.method === 'POST' && path === '/api/login') {
      const key = req.socket.remoteAddress;
      const limit = attempts.get(key);
      if (limit?.count >= 8 && limit.until > Date.now()) return json(429, { error: 'Too many attempts. Try again in 15 minutes.' });
      const { email, password } = await readJson(req);
      if (typeof email !== 'string' || typeof password !== 'string') return json(400, { error: 'Enter your email and password.' });
      const user = accounts.find(item => item.email.toLowerCase() === email.trim().toLowerCase());
      const actual = Buffer.from(hashPassword(password, user?.salt || 'fallback'), 'hex');
      const expected = Buffer.from(user?.passwordHash || '0'.repeat(128), 'hex');
      if (!user || expected.length !== actual.length || !timingSafeEqual(actual, expected)) {
        const next = limit?.until > Date.now() ? limit : { count: 0, until: Date.now() + 900000 };
        next.count++;
        attempts.set(key, next);
        return json(401, { error: 'Check your email and password and try again.' });
      }
      attempts.delete(key);
      sessions.delete(token);
      const id = randomBytes(32).toString('hex');
      sessions.set(id, { account: user, expires: Date.now() + maxAge * 1000 });
      res.setHeader('Set-Cookie', cookie(id, maxAge));
      return json(200, {});
    }
    if (req.method === 'POST' && path === '/api/logout') {
      sessions.delete(token);
      res.setHeader('Set-Cookie', cookie('', 0));
      return json(200, {});
    }
    if (req.method === 'POST' && path === '/api/homework') {
      if (!account) return json(401, {});
      const { id, complete } = await readJson(req);
      if (!account.homework.some(item => item.id === id) || typeof complete !== 'boolean') return json(400, {});
      if (complete) database.prepare('INSERT OR IGNORE INTO homework VALUES (?, ?)').run(account.email, id);
      else database.prepare('DELETE FROM homework WHERE email = ? AND assignment = ?').run(account.email, id);
      return json(200, {});
    }
    if (req.method === 'GET' && path.startsWith('/api/materials/')) {
      if (!account && !demo) return json(401, {});
      const material = (account || example[0]).materials.find(item => path === '/api/materials/' + encodeURIComponent(item.id));
      if (!material) return json(404, {});
      const filename = material.filename.replace(/[^\w.-]/g, '_');
      res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename="${filename}"` });
      return res.end(Buffer.from(material.content, material.encoding === 'base64' ? 'base64' : 'utf8'));
    }
    return json(404, {});
  } catch (error) {
    if (!(error instanceof SyntaxError)) console.error(error.message);
    return json(error instanceof SyntaxError || error.message === 'Request too large' ? 400 : 500, { error: 'Unable to process the request.' });
  }
}).listen(Number(process.env.PORT || 3000), '0.0.0.0');

setInterval(() => {
  for (const [id, session] of sessions) if (session.expires <= Date.now()) sessions.delete(id);
  for (const [key, limit] of attempts) if (limit.until <= Date.now()) attempts.delete(key);
}, 60000).unref();
