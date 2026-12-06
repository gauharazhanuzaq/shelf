const hour = 3_600_000;
const day = 24 * hour;
const checkoutLifetime = 30 * 60_000;
const photoLimit = 5_000_000;
const missingFields = 'Please fill in all required fields';
const invalidPhoto = 'Invalid file format or size';
const photoPath = /^\/media\/([a-f0-9-]{36})$/;
const cookie = '__Host-shelf';
const encoder = new TextEncoder();
const categories = ['Tools', 'Home & Garden', 'Equipment', 'Electronics', 'Audio', 'Outdoor', 'Sports', 'Other'];
const legacyCategories = new Map([
  ['camera', 'Electronics'], ['cameras', 'Electronics'], ['photography', 'Electronics'],
  ['tool', 'Tools'], ['power tools', 'Tools'], ['hand tools', 'Tools'],
  ['home', 'Home & Garden'], ['garden', 'Home & Garden'], ['gardening', 'Home & Garden'],
  ['camping', 'Outdoor'], ['sport', 'Sports'],
]);
const categoryKey = value => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').toLowerCase() : '';
const readCategory = key => categories.find(category => category.toLowerCase() === key);
const listingCategory = value => readCategory(categoryKey(value)) ??
  fail(400, 'Choose a category from the list');
const catalogCategory = value => {
  const key = categoryKey(value);
  return readCategory(key) ?? legacyCategories.get(key) ?? 'Other';
};
const demoEmails = ['admin@shelf-demo.example', 'emma@shelf-demo.example', 'john@shelf-demo.example'];
const routes = {item: 'items', users: 'users', booking: 'bookings', lockers: 'lockers', deposits: 'deposits'};
const headers = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
};

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const fail = (status, message) => { throw new RequestError(status, message); };
const json = (data, status = 200, extra = {}) => Response.json(data, {status, headers: {...headers, ...extra}});
const dateAt = (offset = 0) => new Intl.DateTimeFormat('en-CA', {
  year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Almaty',
}).format(new Date(Date.now() + offset * day));
const newId = () => crypto.getRandomValues(new Uint32Array(1))[0] + 1000;
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
const sha256 = async text => hex(await crypto.subtle.digest('SHA-256', encoder.encode(text)));

async function derivePassword(password, salt) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({
    name: 'PBKDF2', salt: encoder.encode(salt), iterations: 100_000, hash: 'SHA-256',
  }, key, 256));
}
async function passwordRecord(password) {
  if (typeof password !== 'string' || password.length < 12 || password.length > 120) {
    fail(400, 'Use a password of 12 to 120 characters');
  }
  const salt = crypto.randomUUID();
  return {salt, hash: await derivePassword(password, salt), credentialVersion: crypto.randomUUID()};
}
async function correctPassword(password, user) {
  const hash = await derivePassword(password, user?.salt ?? 'shelf-missing-account');
  const expected = user?.hash ?? '0'.repeat(64);
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) mismatch |= hash.charCodeAt(i) ^ expected.charCodeAt(i);
  return Boolean(user) && mismatch === 0;
}

function seedData(config) {
  if (!Array.isArray(config) || config.length !== demoEmails.length ||
      config.some(entry => !/^[0-9a-f-]{36}$/.test(entry?.salt) || !/^[0-9a-f]{64}$/.test(entry?.hash))) {
    throw new Error('Invalid demo account configuration');
  }
  const emails = config.map((entry, index) => address(entry.email ?? demoEmails[index]));
  if (new Set(emails).size !== demoEmails.length) throw new Error('Demo account emails must be unique');
  const users = ['Alex Morgan', 'Emma Wilson', 'John Smith'].map((name, index) => ({
    id: 201 + index, name, email: emails[index], role: index === 0 ? 'admin' : 'member',
    created: dateAt(-8 + index), demo: true, salt: config[index].salt, hash: config[index].hash,
    credentialVersion: crypto.randomUUID(),
  }));
  return {
    users,
    items: [
      {id: 101, name: 'Canon EOS R50', category: 'Electronics', depositAmount: 90, qty: 5},
      {id: 102, name: 'Sony WH-1000XM5', category: 'Audio', depositAmount: 30, qty: 8},
      {id: 103, name: 'Epson Home Cinema Projector', category: 'Equipment', depositAmount: 60, qty: 3},
      {id: 104, name: 'Coleman Sundome Tent', category: 'Outdoor', depositAmount: 44, qty: 12},
      {id: 105, name: 'MacBook Air', category: 'Electronics', depositAmount: 100, qty: 4},
      {id: 106, name: 'JBL Charge 5', category: 'Audio', depositAmount: 24, qty: 10},
    ],
    bookings: [
      {id: 301, itemId: 101, userId: 202, date: dateAt(-6), days: 3, status: 'done', depositAmount: 90},
      {id: 302, itemId: 105, userId: 203, date: dateAt(1), days: 2, status: 'active', depositAmount: 100},
      {id: 303, itemId: 106, userId: 202, date: dateAt(-4), days: 2, status: 'done', depositAmount: 24},
      {id: 304, itemId: 104, userId: 203, date: dateAt(-2), days: 1, status: 'cancelled', depositAmount: 44},
      {id: 305, itemId: 103, userId: 202, date: dateAt(), days: 2, status: 'active', depositAmount: 60},
    ],
    lockers: [
      {id: 401, no: 'A-01', size: 'S', status: 'occupied', userId: 202},
      {id: 402, no: 'A-02', size: 'M', status: 'free', userId: null},
      {id: 403, no: 'B-03', size: 'L', status: 'occupied', userId: 203},
      {id: 404, no: 'A-03', size: 'M', status: 'free', userId: null},
      {id: 405, no: 'B-01', size: 'L', status: 'free', userId: null},
    ],
    deposits: [
      {id: 501, userId: 202, amount: 200, date: dateAt(-6), status: 'returned'},
      {id: 502, userId: 203, amount: 150, date: dateAt(), status: 'held'},
    ],
  };
}

async function clearExpiredDemo(env, row, now) {
  const photos = JSON.parse(row.data)?.items.filter(item => item.photoKey).map(item => item.photoKey) ?? [];
  if (photos.length) await env.BUCKET.delete(photos);
  await env.DB.batch([
    env.DB.prepare('UPDATE shelf_demo SET data = NULL WHERE id = 1 AND window_id = ? AND expires_at <= ?')
      .bind(row.window_id, now),
    env.DB.prepare('DELETE FROM shelf_sessions WHERE EXISTS (SELECT 1 FROM shelf_demo WHERE id = 1 AND window_id = ? AND expires_at <= ?)')
      .bind(row.window_id, now),
    env.DB.prepare('DELETE FROM shelf_rate WHERE EXISTS (SELECT 1 FROM shelf_demo WHERE id = 1 AND window_id = ? AND expires_at <= ?)')
      .bind(row.window_id, now),
  ]);
}
async function readDemo(env) {
  const windowId = env.DEMO_WINDOW_ID ?? 'original';
  const select = () => env.DB.prepare('SELECT window_id, expires_at, revision, data FROM shelf_demo WHERE id = 1').first();
  let row = await select();
  const now = Date.now();
  if (!row || (row.window_id !== windowId && row.expires_at <= now)) {
    const data = JSON.stringify(seedData(JSON.parse(env.DEMO_ACCOUNT_HASHES ?? 'null')));
    if (!row) {
      await env.DB.prepare('INSERT OR IGNORE INTO shelf_demo (id, window_id, expires_at, data) VALUES (1, ?, ?, ?)')
        .bind(windowId, now + 2 * day, data).run();
    } else {
      if (row.data !== null) await clearExpiredDemo(env, row, now);
      await env.DB.prepare(
        'UPDATE shelf_demo SET window_id = ?, expires_at = ?, revision = revision + 1, data = ? ' +
        'WHERE id = 1 AND window_id = ? AND expires_at <= ?',
      ).bind(windowId, now + 2 * day, data, row.window_id, now).run();
    }
    row = await select();
  }
  if (row.window_id !== windowId) fail(503, 'This Shelf demo is being updated');
  if (Date.now() >= row.expires_at) {
    if (row.data !== null) {
      try { await clearExpiredDemo(env, row, Date.now()); }
      catch (error) { console.error('Expired demo cleanup failed:', error.message); }
    }
    return {expiresAt: row.expires_at, expired: true};
  }
  return {expiresAt: row.expires_at, revision: row.revision, data: JSON.parse(row.data)};
}
async function writeDemo(env, change) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const demo = await readDemo(env);
    if (demo.expired) fail(410, 'This Shelf demo has ended.');
    const result = change(demo.data);
    syncLockers(demo.data);
    const now = Date.now();
    const updated = await env.DB.prepare(
      'UPDATE shelf_demo SET data = ?, revision = revision + 1 WHERE id = 1 AND revision = ? AND expires_at > ?',
    ).bind(JSON.stringify(demo.data), demo.revision, now).run();
    if (updated.meta.changes === 1) return {demo, result};
  }
  fail(409, 'Another update is in progress. Please try again.');
}
async function rateLimit(request, env) {
  const since = Math.floor(Date.now() / (10 * 60_000)) * (10 * 60_000);
  const bucket = await sha256(since + ':' + (request.headers.get('CF-Connecting-IP') ?? 'local'));
  const row = await env.DB.prepare(
    'INSERT INTO shelf_rate (bucket, hits, expires_at) VALUES (?, 1, ?) ' +
    'ON CONFLICT(bucket) DO UPDATE SET hits = hits + 1 WHERE hits < 45 RETURNING hits',
  ).bind(bucket, since + 10 * 60_000).first();
  if (!row) fail(429, 'Too many sign-in attempts. Try again in a few minutes.');
}
function sessionCookie(token, seconds) {
  return cookie + '=' + token + '; Path=/; Max-Age=' + seconds + '; HttpOnly; Secure; SameSite=Lax';
}
async function getSession(request, env) {
  const token = (request.headers.get('Cookie') ?? '').match(/(?:^|;\s*)__Host-shelf=([a-f0-9]{64})(?:;|$)/)?.[1];
  if (!token) return null;
  const hash = await sha256(token);
  const session = await env.DB.prepare(
    'SELECT user_id, credential_version FROM shelf_sessions WHERE token_hash = ? AND expires_at > ?',
  ).bind(hash, Date.now()).first();
  return session && {...session, hash};
}
function findActor(demo, session) {
  return session && demo.users.find(user =>
    user.id === session.user_id && user.credentialVersion === session.credential_version);
}
async function signIn(env, demo, user) {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const now = Date.now();
  const expiry = Math.min(demo.expiresAt, now + 12 * hour);
  if (expiry <= now) fail(410, 'This Shelf demo has ended.');
  await env.DB.prepare(
    'INSERT INTO shelf_sessions (token_hash, user_id, credential_version, expires_at) ' +
    'SELECT ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM shelf_demo WHERE id = 1 AND expires_at > ? AND data IS NOT NULL)',
  ).bind(await sha256(token), user.id, user.credentialVersion, expiry, now).run();
  return json(project(demo, user), 200, {'Set-Cookie': sessionCookie(token, Math.ceil((expiry - now) / 1000))});
}
const displayUser = ({id, name, email, role, created, demo}) => ({id, name, email, role, created, demo});
function project(demo, actor) {
  if (!actor) return {expiresAt: demo.expiresAt, me: null};
  const data = demo.data;
  const admin = actor.role === 'admin';
  const selected = rows => admin ? rows : rows.filter(row => row.userId === actor.id);
  const userNames = new Map(data.users.map(user => [user.id, user.name]));
  const itemNames = new Map(data.items.map(item => [item.id, item.name]));
  const withNames = row => ({...row, user: userNames.get(row.userId) ?? '', item: itemNames.get(row.itemId) ?? ''});
  const payments = new Map(data.deposits.filter(row => row.bookingId).map(row => [row.bookingId, row]));
  const displayBooking = ({checkout, returnLink, ...booking}) => {
    const handoff = handoffState(data, booking);
    const locker = bookingLocker(data, booking.id);
    return {
      ...withNames(booking), price: 0,
      depositAmount: depositForPrice(booking),
      payment: displayPayment(payments.get(booking.id)),
      handoff,
      // The member who booked sees the locker only after the owner has placed the item.
      lockerNo: locker && (admin || handoff === 'ready') ? locker.no : null,
    };
  };
  const bookingDates = new Map(data.bookings.map(booking => [booking.id, booking.date]));
  const displayLocker = ({ownerId, ...locker}) => ({
    ...withNames(locker),
    bookingDate: bookingDates.get(locker.bookingId) ?? null,
    ...(admin ? {ownerId, owner: locker.bookingId ? userNames.get(ownerId) ?? 'Shelf (admin)' : ''} : {}),
  });
  const visibleLockers = admin ? data.lockers : data.lockers.filter(locker =>
    locker.userId === actor.id || (locker.status === 'reserved' && locker.ownerId === actor.id));
  const today = Date.parse(dateAt());
  const inUse = new Map();
  for (const booking of data.bookings) {
    if (booking.status === 'active' && Date.parse(booking.date) + booking.days * day > today) {
      inUse.set(booking.itemId, (inUse.get(booking.itemId) ?? 0) + 1);
    }
  }
  return {
    expiresAt: demo.expiresAt, me: actor.email,
    users: (admin ? data.users : [actor]).map(displayUser),
    categories,
    items: data.items.map(({photoKey, ...item}) => ({
      ...item, category: catalogCategory(item.category), price: 0,
      depositAmount: depositForPrice(item), photoUrl: photoKey ? '/media/' + photoKey : null,
      available: Math.max(0, item.qty - (inUse.get(item.id) ?? 0)),
    })),
    bookings: selected(data.bookings).map(displayBooking),
    lockers: visibleLockers.map(displayLocker),
    deposits: selected(data.deposits).map(withNames),
  };
}
const depositForPrice = record => record.depositAmount ?? Math.max(20, Math.round((record.price ?? 0) * 200) / 100);
const requireBorrowableOwner = (item, userId) => {
  if (item.ownerId === userId) fail(403, 'You cannot book your own item');
};
const displayPayment = deposit => deposit ? {
  amount: deposit.amount, status: deposit.status, receipt: deposit.receipt, date: deposit.date,
} : null;

function depositFor(data, bookingId) {
  return data.deposits.find(row => row.bookingId === bookingId);
}

/* ---------- locker handoff ----------
 * 1. A member books an item and pays the deposit (or the item needs none).
 * 2. The nearest free locker is reserved for the booking; the item owner sees its number.
 * 3. The owner (or an admin) confirms the item is inside; only then does the member see the locker.
 * 4. When the booking is returned, cancelled or closed, the locker is freed again.
 */
const lockerOrder = (a, b) => a.no.localeCompare(b.no, 'en', {numeric: true, sensitivity: 'base'});
function bookingLocker(data, bookingId) {
  return data.lockers.find(locker => locker.bookingId === bookingId);
}
function readyForLocker(data, booking) {
  return booking.status === 'active' && (depositForPrice(booking) === 0 || depositFor(data, booking.id)?.status === 'held');
}
function handoffState(data, booking) {
  if (booking.status !== 'active') return null;
  if (!readyForLocker(data, booking)) return 'deposit';
  const locker = bookingLocker(data, booking.id);
  if (!locker) return 'no-locker';
  return locker.status === 'occupied' ? 'ready' : 'placing';
}
function freeLocker(locker) {
  for (const key of ['bookingId', 'itemId', 'ownerId', 'reservedOn', 'placedOn']) delete locker[key];
  locker.status = 'free';
  locker.userId = null;
}
function syncLockers(data) {
  for (const locker of data.lockers) {
    if (locker.bookingId == null) continue;
    const booking = data.bookings.find(row => row.id === locker.bookingId);
    if (!booking || booking.status !== 'active') freeLocker(locker);
  }
  const waiting = data.bookings.filter(booking => readyForLocker(data, booking) && !bookingLocker(data, booking.id));
  for (const booking of waiting) {
    const locker = data.lockers.filter(row => row.status === 'free').sort(lockerOrder)[0];
    if (!locker) break;
    Object.assign(locker, {
      status: 'reserved', userId: null, bookingId: booking.id, itemId: booking.itemId,
      ownerId: data.items.find(item => item.id === booking.itemId)?.ownerId ?? null, reservedOn: dateAt(),
    });
  }
}
function placeInLocker(data, actor, id) {
  const locker = record(data.lockers, id);
  if (locker.status !== 'reserved' || locker.bookingId == null) fail(409, 'This locker is not waiting for an item');
  if (actor.role !== 'admin' && locker.ownerId !== actor.id) fail(403, 'Only the item owner or an admin can confirm this');
  const booking = record(data.bookings, locker.bookingId);
  if (booking.status !== 'active') fail(409, 'This booking is closed');
  locker.status = 'occupied';
  locker.userId = booking.userId;
  locker.placedOn = dateAt();
}
function checkoutDetails(data, booking) {
  return {
    amount: depositForPrice(booking),
    equipment: record(data.items, booking.itemId).name,
    bookingStatus: booking.status,
    payment: displayPayment(depositFor(data, booking.id)),
  };
}
function releaseDeposit(data, bookingId) {
  const deposit = depositFor(data, bookingId);
  if (deposit?.status === 'held') {
    deposit.status = 'returned';
    deposit.returnedOn = dateAt();
  }
}
function scheduledReturn(booking) {
  return new Date(Date.parse(booking.date) + booking.days * day).toISOString().slice(0, 10);
}
function returnDetails(data, booking) {
  return {
    equipment: record(data.items, booking.itemId).name,
    status: booking.status,
    dueDate: scheduledReturn(booking),
    returnedOn: booking.returnedOn ?? null,
    payment: displayPayment(depositFor(data, booking.id)),
  };
}
function ensureReturnable(booking) {
  if (booking.status !== 'active') fail(409, 'This booking is closed');
  if (booking.date > dateAt()) fail(409, 'A return is available from the booking start date');
}
function createReturnLink(data, actor, bookingId) {
  const booking = record(data.bookings.filter(row => row.userId === actor.id), bookingId);
  ensureReturnable(booking);
  const now = Date.now();
  if (!booking.returnLink || booking.returnLink.expiresAt <= now) {
    booking.returnLink = {token: hex(crypto.getRandomValues(new Uint8Array(24))), expiresAt: now + checkoutLifetime};
  }
  return {...returnDetails(data, booking), ...booking.returnLink};
}
function getReturnBooking(data, actor, token) {
  if (typeof token !== 'string' || !/^[a-f0-9]{48}$/.test(token)) fail(404, 'This return link is invalid');
  const booking = data.bookings.find(row => row.userId === actor.id && row.returnLink?.token === token);
  if (!booking || booking.returnLink.expiresAt <= Date.now()) fail(404, 'This return link is unavailable or has expired');
  return booking;
}
function confirmReturn(data, actor, token) {
  const booking = getReturnBooking(data, actor, token);
  if (!booking.returnedOn) {
    ensureReturnable(booking);
    booking.status = 'done';
    booking.returnedOn = dateAt();
    releaseDeposit(data, booking.id);
  }
  return returnDetails(data, booking);
}
function createDepositLink(data, userId, bookingId) {
  const booking = record(data.bookings.filter(row => row.userId === userId), bookingId);
  const checkout = checkoutDetails(data, booking);
  if (checkout.payment) return checkout;
  if (booking.status !== 'active') fail(409, 'This booking is closed');
  if (checkout.amount === 0) fail(409, 'This booking does not require a deposit');
  const now = Date.now();
  if (!booking.checkout || booking.checkout.expiresAt <= now) {
    booking.checkout = {
      token: hex(crypto.getRandomValues(new Uint8Array(24))),
      expiresAt: now + checkoutLifetime,
    };
  }
  return {...checkout, ...booking.checkout};
}
function checkoutBooking(data, token) {
  if (typeof token !== 'string' || !/^[a-f0-9]{48}$/.test(token)) fail(404, 'This checkout link is invalid');
  const booking = data.bookings.find(entry => entry.checkout?.token === token);
  if (!booking || booking.checkout.expiresAt <= Date.now()) fail(404, 'This checkout link has expired');
  return booking;
}
function payDeposit(data, token) {
  const booking = checkoutBooking(data, token);
  if (depositFor(data, booking.id)) return checkoutDetails(data, booking);
  if (booking.status !== 'active') fail(409, 'This booking is closed');
  const amount = depositForPrice(booking);
  if (amount === 0) fail(409, 'This booking does not require a deposit');
  if (data.deposits.length >= 1000) fail(409, 'The demo deposit limit has been reached');
  data.deposits.push({
    id: newId(), bookingId: booking.id, userId: booking.userId, amount,
    date: dateAt(), status: 'held', method: 'demo-qr', receipt: 'SH-' + hex(crypto.getRandomValues(new Uint8Array(6))).toUpperCase(),
  });
  return checkoutDetails(data, booking);
}
function label(value, limit) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > limit) fail(400, 'Enter a valid value');
  return value.trim();
}
function address(value) {
  const email = label(value, 120).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Enter a valid email address');
  return email;
}
function number(value, min, max) {
  if (!Number.isSafeInteger(value) || value < min || value > max) fail(400, 'Enter a valid number');
  return value;
}
function moneyValue(value, message = 'Enter a valid deposit amount') {
  const raw = typeof value === 'number' ? String(value) : value;
  if (typeof raw !== 'string' || !/^\d+(?:\.\d{1,2})?$/.test(raw) || Number(raw) > 100_000) {
    fail(400, message);
  }
  return Number(raw);
}
function choice(value, allowed) {
  if (!allowed.includes(value)) fail(400, 'Choose a valid option');
  return value;
}
function calendarDate(value) {
  if (typeof value !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(value)) fail(400, 'Enter a valid date');
  const time = Date.parse(value);
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== value) fail(400, 'Enter a valid date');
  return value;
}
function record(rows, id) {
  const row = rows.find(entry => entry.id === id);
  if (!row) fail(404, 'This record could not be found');
  return row;
}
function userFields(data, current, fields) {
  const email = address(fields.email);
  if (current?.demo && email !== current.email) fail(400, 'Shared demo accounts keep their assigned email');
  if (data.users.some(user => user.email === email && user.id !== current?.id)) fail(409, 'Email already in use');
  return {name: label(fields.name, 70), email};
}
function bookingFields(data, fields, id, actor, previous) {
  const item = record(data.items, fields.itemId);
  const date = calendarDate(fields.date);
  const days = number(fields.days, 1, 30);
  const status = actor.role === 'member' ? 'active' : choice(fields.status, ['active', 'done', 'cancelled']);
  const user = actor.role === 'member' ? actor : record(data.users, fields.userId);
  if (!previous || previous.itemId !== item.id || previous.userId !== user.id) requireBorrowableOwner(item, user.id);
  if (actor.role === 'member') validateBookingDate(date);
  if (status === 'active' && !hasCapacity(data, item, date, days, id)) fail(409, 'Item not available for these dates');
  const depositAmount = previous?.itemId === item.id ? depositForPrice(previous) : depositForPrice(item);
  return {id, itemId: item.id, userId: user.id, date, days, status, depositAmount};
}
function validateBookingDate(date) {
  if (date < dateAt() || date > dateAt(180)) fail(400, 'Choose a start date within the next 180 days');
}
function availablePerDay(data, item, date, days, exclude) {
  const start = Date.parse(date);
  const changes = new Int32Array(days + 1);
  for (const booking of data.bookings) {
    if (booking.itemId !== item.id || booking.status !== 'active' || booking.id === exclude) continue;
    const offset = (Date.parse(booking.date) - start) / day;
    const first = Math.max(0, offset);
    const end = Math.min(days, offset + booking.days);
    if (first < end) {
      changes[first]++;
      changes[end]--;
    }
  }
  let occupied = 0;
  const capacity = new Int32Array(days);
  for (let offset = 0; offset < days; offset++) {
    occupied += changes[offset];
    capacity[offset] = Math.max(0, item.qty - occupied);
  }
  return capacity;
}
function hasCapacity(data, item, date, days, exclude) {
  return availablePerDay(data, item, date, days, exclude).every(count => count > 0);
}
function bookingAvailability(data, fields, actor) {
  const item = record(data.items, fields?.itemId);
  requireBorrowableOwner(item, actor.id);
  const date = calendarDate(fields?.date);
  const days = number(fields?.days, 1, 30);
  validateBookingDate(date);
  const lastOffset = (Date.parse(dateAt(180)) - Date.parse(date)) / day;
  const capacity = availablePerDay(data, item, date, lastOffset + days);
  const available = Math.min(...capacity.slice(0, days));
  const nextOffset = available ? -1 : capacity.findIndex((count, index) =>
    index <= lastOffset && count > 0 && capacity.slice(index, index + days).every(units => units > 0));
  const nextDate = nextOffset < 0 ? null : new Date(Date.parse(date) + nextOffset * day).toISOString().slice(0, 10);
  return {available, nextDate};
}
function updateAction(data, actor, input, password) {
  const {action, fields = {}, entity, id} = input;
  if (action === 'profile') {
    Object.assign(actor, userFields(data, actor, fields));
    if (password) Object.assign(actor, password);
    return;
  }
  if (action === 'locker-placed') {
    placeInLocker(data, actor, id);
    return;
  }
  if (action === 'book' && actor.role === 'member') {
    if (data.bookings.length >= 1000) fail(409, 'The demo booking limit has been reached');
    data.bookings.push(bookingFields(data, fields, newId(), actor));
    return;
  }
  if (action === 'cancel' && actor.role === 'member') {
    const booking = record(data.bookings.filter(row => row.userId === actor.id), id);
    if (booking.status !== 'active') fail(409, 'Only active bookings can be cancelled');
    booking.status = 'cancelled';
    releaseDeposit(data, booking.id);
    return;
  }
  if (actor.role !== 'admin') fail(403, 'Admin access required');
  if (!Object.hasOwn(routes, entity)) fail(400, 'Unknown record type');
  const key = routes[entity];
  const rows = data[key];
  const existing = id == null ? null : record(rows, id);
  if (key === 'deposits' && existing?.bookingId) {
    fail(409, 'This deposit follows its booking. Close the booking to return it.');
  }
  if (key === 'lockers' && existing?.bookingId != null) {
    fail(409, 'This locker follows its booking. Close or cancel the booking to free it.');
  }
  if (action === 'delete') {
    if (!existing) fail(400, 'Select a record to delete');
    if (key === 'users' && (existing.demo || existing.id === actor.id)) fail(400, 'This account is reserved for the demo');
    if (key === 'bookings' && depositFor(data, id)) fail(409, 'Close this booking to retain its deposit receipt');
    const references = key === 'users' ? [...data.bookings, ...data.lockers, ...data.deposits] : data.bookings;
    if ((key === 'users' && references.some(row => row.userId === id)) ||
        (key === 'items' && references.some(row => row.itemId === id))) {
      fail(409, 'Remove the related records before deleting this entry');
    }
    data[key] = rows.filter(row => row.id !== id);
    return key === 'items' ? existing.photoKey : undefined;
  }
  if (action !== 'save') fail(400, 'Unknown action');
  if (!existing && rows.length >= 1000) fail(409, 'The demo record limit has been reached');
  const targetId = existing?.id ?? newId();
  let next;
  switch (key) {
    case 'users': {
      const role = choice(fields.role, ['admin', 'member']);
      if ((existing?.demo || existing?.id === actor.id) && role !== existing.role) {
        fail(400, 'This account keeps its assigned role');
      }
      next = {id: targetId, role, ...userFields(data, existing, fields)};
      if (!existing) Object.assign(next, password, {created: dateAt()});
      break;
    }
    case 'items': {
      if (!existing) fail(400, missingFields);
      if (rows.some(row => row.name.toLowerCase() === String(fields.name).trim().toLowerCase() && row.id !== targetId)) {
        fail(409, 'Equipment names must be unique');
      }
      next = {id: targetId, name: label(fields.name, 100), category: listingCategory(fields.category),
        qty: number(fields.qty, 0, 1000)};
      if (fields.depositAmount !== undefined) next.depositAmount = moneyValue(fields.depositAmount);
      const future = data.bookings.filter(row => row.itemId === targetId && row.status === 'active'
        && Date.parse(row.date) + row.days * day > Date.parse(dateAt()));
      if (future.some(row => !hasCapacity(data, next, row.date, row.days, row.id))) {
        fail(409, 'The quantity would conflict with active bookings');
      }
      break;
    }
    case 'bookings': {
      next = bookingFields(data, fields, targetId, actor, existing);
      const payment = existing && depositFor(data, targetId);
      const reassigned = existing && (existing.itemId !== next.itemId || existing.userId !== next.userId);
      if (existing?.returnedOn && (reassigned || next.status !== 'done' || existing.date !== next.date || existing.days !== next.days)) {
        fail(409, 'Returned bookings keep their original reservation details');
      }
      if (payment && reassigned) fail(409, 'A booking with a deposit keeps its equipment and member');
      if (payment?.status === 'returned' && next.status === 'active') fail(409, 'Create a new booking after returning the deposit');
      if (reassigned) {
        next.checkout = null;
        next.returnLink = null;
      }
      if (next.status !== 'active') releaseDeposit(data, targetId);
      break;
    }
    case 'lockers': {
      const status = choice(fields.status, ['free', 'occupied']);
      const userId = fields.userId == null ? null : record(data.users, fields.userId).id;
      if (Boolean(userId) !== (status === 'occupied')) fail(400, 'Assign a user only when the locker is occupied');
      const no = label(fields.no, 25);
      if (rows.some(row => row.no.toLowerCase() === no.toLowerCase() && row.id !== targetId)) fail(409, 'Locker number already exists');
      next = {id: targetId, no, status, userId, size: choice(fields.size, ['S', 'M', 'L'])};
      break;
    }
    case 'deposits':
      next = {id: targetId, userId: record(data.users, fields.userId).id, amount: moneyValue(fields.amount),
        date: calendarDate(fields.date), status: choice(fields.status, ['held', 'returned'])};
      break;
  }
  if (existing) Object.assign(existing, next);
  else rows.push(next);
}
function requireOrigin(request, url, env) {
  const origin = request.headers.get('Origin');
  if (!origin || (origin !== url.origin && origin !== env.APP_ORIGIN)) {
    fail(403, 'Open Shelf directly to submit this request');
  }
}
async function readInput(request, url, env) {
  requireOrigin(request, url, env);
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) fail(415, 'Expected JSON');
  const reader = request.body?.getReader();
  if (!reader) fail(400, 'Missing request');
  const decoder = new TextDecoder();
  let source = '';
  let size = 0;
  for (;;) {
    const {value, done} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 8192) {
      await reader.cancel();
      fail(413, 'Request is too large');
    }
    source += decoder.decode(value, {stream: true});
  }
  let input;
  try { input = JSON.parse(source + decoder.decode()); }
  catch { fail(400, 'Invalid request'); }
  if (!input || typeof input.action !== 'string' ||
      ('fields' in input && (!input.fields || typeof input.fields !== 'object' || Array.isArray(input.fields)))) {
    fail(400, 'Invalid action');
  }
  return input;
}

function detectPhotoType(bytes) {
  if (bytes.length < 24) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a && hasPngImageData(view)) return 'image/png';
  if (view.getUint16(0) === 0xffd8 && view.getUint16(bytes.length - 2) === 0xffd9 &&
      hasJpegImageData(view)) return 'image/jpeg';
  if (view.getUint32(0) === 0x52494646 && view.getUint32(8) === 0x57454250 &&
      view.getUint32(4, true) === bytes.length - 8 && hasWebpImageData(view, 12, bytes.length, true)) return 'image/webp';
  return null;
}
function hasPngImageData(view) {
  const header = 0x49484452;
  const data = 0x49444154;
  const end = 0x49454e44;
  if (view.getUint32(8) !== 13 || view.getUint32(12) !== header ||
      !view.getUint32(16) || !view.getUint32(20)) return false;
  let dataLength = 0;
  for (let offset = 33; offset + 12 <= view.byteLength;) {
    const length = view.getUint32(offset);
    const type = view.getUint32(offset + 4);
    const next = offset + 12 + length;
    if (next > view.byteLength || type === header) return false;
    if (type === data) dataLength += length;
    if (type === end) {
      return length === 0 && dataLength > 0 && next === view.byteLength &&
        view.getUint32(offset + 8) === 0xae426082;
    }
    offset = next;
  }
  return false;
}
const jpegFrames = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
function hasJpegImageData(view) {
  let frame = false;
  for (let offset = 2; offset + 3 < view.byteLength;) {
    if (view.getUint8(offset++) !== 0xff) return false;
    while (offset < view.byteLength && view.getUint8(offset) === 0xff) offset++;
    if (offset + 3 >= view.byteLength) return false;
    const marker = view.getUint8(offset++);
    if (marker === 0x01) continue;
    if (marker < 0xc0 || (marker >= 0xd0 && marker <= 0xd9)) return false;
    const length = view.getUint16(offset);
    const next = offset + length;
    if (length < 2 || next > view.byteLength - 2) return false;
    if (jpegFrames.has(marker)) {
      if (length < 11 || !view.getUint16(offset + 5) || length !== 8 + 3 * view.getUint8(offset + 7)) return false;
      frame = true;
    }
    if (marker === 0xda) {
      return frame && length >= 8 && length === 6 + 2 * view.getUint8(offset + 2) && next < view.byteLength - 2;
    }
    offset = next;
  }
  return false;
}
function hasWebpImageData(view, start, end, extended) {
  let image = false, animation = false, animationHeader = false;
  let offset = start;
  for (; offset + 8 <= end;) {
    const type = view.getUint32(offset);
    const length = view.getUint32(offset + 4, true);
    const payload = offset + 8;
    const next = payload + length + (length % 2);
    if (next > end) return false;
    switch (type) {
      case 0x56503820: // VP8 lossy
        if (length <= 10 || (view.getUint8(payload) & 1) ||
            view.getUint8(payload + 3) !== 0x9d || view.getUint16(payload + 4) !== 0x012a) return false;
        image = true;
        break;
      case 0x5650384c: // VP8L lossless
        if (length <= 5 || view.getUint8(payload) !== 0x2f ||
            view.getUint8(payload + 4) >> 5 !== 0) return false;
        image = true;
        break;
      case 0x56503858: // VP8X extended header
        if (!extended || offset !== start || length !== 10) return false;
        animation = Boolean(view.getUint8(payload) & 2);
        break;
      case 0x414e494d: // ANIM
        if (!animation || length !== 6) return false;
        animationHeader = true;
        break;
      case 0x414e4d46: // ANMF
        if (!animationHeader || length < 16 || !hasWebpImageData(view, payload + 16, payload + length, false)) return false;
        image = true;
        break;
    }
    offset = next;
  }
  return offset === end && image;
}
async function readListing(request) {
  const limit = photoLimit + 32_768;
  const reader = request.body?.getReader();
  if (!reader) fail(400, missingFields);
  if (Number(request.headers.get('Content-Length')) >= limit) fail(413, invalidPhoto);
  const chunks = [];
  let size = 0;
  for (;;) {
    const {value, done} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size >= limit) {
      await reader.cancel();
      fail(413, invalidPhoto);
    }
    chunks.push(value);
  }
  let form;
  try {
    form = await new Response(new Blob(chunks), {headers: {'Content-Type': request.headers.get('Content-Type')}}).formData();
  } catch { fail(400, invalidPhoto); }
  const field = key => {
    const value = form.get(key);
    return typeof value === 'string' ? value.trim() : '';
  };
  const title = field('title');
  const category = field('category');
  const deposit = field('depositAmount');
  const photo = form.get('photo');
  if (!title || !category || !deposit || !photo || (!photo.name && photo.size === 0)) fail(400, missingFields);
  const itemCategory = listingCategory(category);
  if (typeof photo.arrayBuffer !== 'function' || photo.size === 0 || photo.size >= photoLimit) fail(400, invalidPhoto);
  const bytes = new Uint8Array(await photo.arrayBuffer());
  const contentType = detectPhotoType(bytes);
  const declaredType = ['image/jpg', 'image/pjpeg'].includes(photo.type) ? 'image/jpeg' : photo.type;
  if (!contentType || (declaredType && declaredType !== contentType && declaredType !== 'application/octet-stream')) {
    fail(400, invalidPhoto);
  }
  const item = {
    id: newId(), name: label(title, 100), category: itemCategory, depositAmount: moneyValue(deposit),
    qty: number(Number(field('qty') || '1'), 1, 1000),
    photoKey: crypto.randomUUID(),
  };
  return {item, bytes, contentType};
}
async function publishItem(request, env, session) {
  const {item, bytes, contentType} = await readListing(request);
  await env.BUCKET.put(item.photoKey, bytes, {httpMetadata: {contentType}});
  try {
    const published = await writeDemo(env, data => {
      const actor = findActor(data, session);
      if (!actor) fail(401, 'Sign in to continue');
      if (data.items.length >= 1000) fail(409, 'The demo record limit has been reached');
      if (data.items.some(record => record.name.toLowerCase() === item.name.toLowerCase())) {
        fail(409, 'Equipment names must be unique');
      }
      data.items.unshift({...item, ownerId: actor.id});
      return actor;
    });
    return json({...project(published.demo, published.result), publishedItemId: item.id}, 201);
  } catch (error) {
    // Keep a referenced photo if the catalog write succeeded but its response was interrupted.
    try {
      const snapshot = await readDemo(env);
      if (!snapshot.data?.items.some(record => record.photoKey === item.photoKey)) await env.BUCKET.delete(item.photoKey);
    } catch (cleanupError) {
      console.error('Item photo cleanup failed:', cleanupError.message);
    }
    throw error;
  }
}
async function itemPhoto(request, env, demo, key) {
  if (request.method !== 'GET' && request.method !== 'HEAD') fail(405, 'Method not allowed');
  if (!findActor(demo.data, await getSession(request, env))) fail(401, 'Sign in to continue');
  if (!demo.data.items.some(item => item.photoKey === key)) fail(404, 'Photo not found');
  const photo = request.method === 'HEAD' ? await env.BUCKET.head(key) : await env.BUCKET.get(key);
  if (!photo) fail(404, 'Photo not found');
  return new Response(photo.body ?? null, {headers: {
    ...headers,
    'Content-Type': photo.httpMetadata.contentType,
    'Content-Length': String(photo.size),
  }});
}
async function api(request, url, env, demo) {
  const session = await getSession(request, env);
  const actor = findActor(demo.data, session);
  if (request.method === 'GET') return json(project(demo, actor));
  if (request.method !== 'POST') fail(405, 'Method not allowed');
  if (request.headers.get('Content-Type')?.startsWith('multipart/form-data;')) {
    requireOrigin(request, url, env);
    if (!actor) fail(401, 'Sign in to continue');
    return publishItem(request, env, session);
  }
  const input = await readInput(request, url, env);
  if (input.action === 'deposit-status') {
    return json(checkoutDetails(demo.data, checkoutBooking(demo.data, input.token)));
  }
  if (input.action === 'deposit-pay') {
    const {result} = await writeDemo(env, data => payDeposit(data, input.token));
    return json(result);
  }
  if (input.action === 'login' || input.action === 'signup') await rateLimit(request, env);
  if (input.action === 'login') {
    const email = address(input.email);
    const user = demo.data.users.find(entry => entry.email === email);
    if (typeof input.password !== 'string' || !input.password || input.password.length > 120 || !await correctPassword(input.password, user)) {
      fail(401, 'Wrong email or password');
    }
    if (session) await env.DB.prepare('DELETE FROM shelf_sessions WHERE token_hash = ?').bind(session.hash).run();
    return signIn(env, demo, user);
  }
  if (input.action === 'signup') {
    const password = await passwordRecord(input.password);
    const updated = await writeDemo(env, data => {
      if (data.users.length >= 100) fail(409, 'The demo account limit has been reached');
      const user = {id: newId(), ...userFields(data, null, input), role: 'member', created: dateAt(), ...password};
      data.users.push(user);
      return user;
    });
    if (session) await env.DB.prepare('DELETE FROM shelf_sessions WHERE token_hash = ?').bind(session.hash).run();
    return signIn(env, updated.demo, updated.result);
  }
  if (input.action === 'logout') {
    if (session) await env.DB.prepare('DELETE FROM shelf_sessions WHERE token_hash = ?').bind(session.hash).run();
    return json({me: null, expiresAt: demo.expiresAt}, 200, {'Set-Cookie': sessionCookie('', 0)});
  }
  if (!actor) fail(401, 'Sign in to continue');
  if (input.action === 'availability') return json(bookingAvailability(demo.data, input.fields, actor));
  if (input.action === 'return-status') {
    return json(returnDetails(demo.data, getReturnBooking(demo.data, actor, input.token)));
  }
  if (input.action === 'return-link' || input.action === 'return-confirm') {
    const {result} = await writeDemo(env, data => {
      const user = findActor(data, session);
      if (!user || user.role !== 'member') fail(403, 'Sign in as the member who booked this equipment');
      return input.action === 'return-link' ? createReturnLink(data, user, input.id) : confirmReturn(data, user, input.token);
    });
    return json(result);
  }
  if (input.action === 'deposit-link') {
    const {result} = await writeDemo(env, data => {
      const user = findActor(data, session);
      if (!user || user.role !== 'member') fail(403, 'Sign in as the member who booked this equipment');
      return createDepositLink(data, user.id, input.id);
    });
    return json(result);
  }
  let password;
  if (input.action === 'profile' && input.fields?.password) {
    if (actor.demo) fail(400, 'Shared demo accounts keep their assigned password');
    await rateLimit(request, env);
    if (typeof input.fields.currentPassword !== 'string' || !input.fields.currentPassword || input.fields.currentPassword.length > 120 ||
        !await correctPassword(input.fields.currentPassword, actor)) fail(401, 'Incorrect current password');
    if (input.fields.password === input.fields.currentPassword) fail(400, 'Choose a new password different from your current password');
    password = await passwordRecord(input.fields.password);
  }
  if (input.action === 'save' && input.entity === 'users' && input.id == null && actor.role === 'admin') {
    password = await passwordRecord(input.fields?.password);
  }
  const updated = await writeDemo(env, data => {
    const user = findActor(data, session);
    if (!user) fail(401, 'Sign in to continue');
    const removedPhoto = updateAction(data, user, input, password);
    return {user, removedPhoto};
  });
  if (updated.result.removedPhoto) {
    try { await env.BUCKET.delete(updated.result.removedPhoto); }
    catch (error) { console.error('Item photo cleanup failed:', error.message); }
  }
  if (password && input.action === 'profile') {
    await env.DB.prepare('DELETE FROM shelf_sessions WHERE user_id = ?').bind(actor.id).run();
    return signIn(env, updated.demo, updated.result.user);
  }
  return json(project(updated.demo, updated.result.user));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const photo = photoPath.exec(url.pathname);
    if (!photo && !['/', '/api'].includes(url.pathname)) return new Response('Not found', {status: 404, headers});
    try {
      const demo = await readDemo(env);
      if (demo.expired) {
        if (url.pathname === '/api' || photo) return json({error: 'This Shelf demo has ended.'}, 410, {'Set-Cookie': sessionCookie('', 0)});
        return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><title>Shelf demo ended</title><h1>The Shelf demo has ended</h1><p>The 48-hour testing period is complete.</p></html>',
          {status: 410, headers: {...headers, 'Content-Type': 'text/html; charset=utf-8', 'Set-Cookie': sessionCookie('', 0)}});
      }
      if (url.pathname === '/api') return await api(request, url, env, demo);
      if (photo) return await itemPhoto(request, env, demo, photo[1]);
      if (request.method !== 'GET' && request.method !== 'HEAD') fail(405, 'Method not allowed');
      return new Response(request.method === 'HEAD' ? null : page, {headers: {...headers, 'Content-Type': 'text/html; charset=utf-8'}});
    } catch (error) {
      if (error instanceof RequestError) return json({error: error.message}, error.status);
      console.error('Shelf request failed:', error.name, error.message);
      return json({error: 'Shelf is temporarily unavailable'}, 500);
    }
  },
};
