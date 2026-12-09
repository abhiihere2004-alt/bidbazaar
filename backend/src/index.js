require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const { User, Product, Bid, Order } = require('./models');
const { buildSeedProducts } = require('./seedData');

const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-change-me';
const SIMULATED = String(process.env.SIMULATED_BIDDERS || 'true').toLowerCase() === 'true';
const origins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map(s => s.trim());

const app = express();
app.use(cors({ origin: origins, credentials: true }));
app.use(express.json());
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: origins } });

const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role, isFirstAdmin: u.isFirstAdmin, watchlist: u.watchlist });
const sign = (u) => jwt.sign({ id: u._id }, JWT_SECRET, { expiresIn: '7d' });

async function auth(req, res, next) {
  try {
    const token = (req.headers.authorization || '').replace('Bearer ', '');
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = await User.findById(payload.id);
    if (!req.user) return res.status(401).json({ error: 'User not found' });
    next();
  } catch { res.status(401).json({ error: 'Login required' }); }
}
// Admin panel + admin APIs: ONLY the first registered account.
function adminOnly(req, res, next) {
  if (!req.user?.isFirstAdmin) return res.status(403).json({ error: 'Admin access only' });
  next();
}

app.get('/api/health', (req, res) => res.json({ ok: true, simulatedBidders: SIMULATED }));
app.get('/api/config', (req, res) => res.json({ simulatedBidders: SIMULATED }));

// ---- Auth ----
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password || password.length < 6) return res.status(400).json({ error: 'Name, email and password (6+ chars) required' });
  if (await User.findOne({ email: email.toLowerCase() })) return res.status(400).json({ error: 'Email already registered' });
  const isFirst = (await User.countDocuments()) === 0;
  const user = await User.create({
    name, email, passwordHash: await bcrypt.hash(password, 10),
    role: isFirst ? 'admin' : 'user', isFirstAdmin: isFirst,
  });
  res.json({ token: sign(user), user: publicUser(user) });
});
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  const user = await User.findOne({ email: (email || '').toLowerCase() });
  if (!user || !(await bcrypt.compare(password || '', user.passwordHash))) return res.status(401).json({ error: 'Wrong email or password' });
  res.json({ token: sign(user), user: publicUser(user) });
});
app.get('/api/auth/me', auth, (req, res) => res.json({ user: publicUser(req.user) }));

// ---- Products ----
app.get('/api/products', async (req, res) => {
  const { search = '', category = 'All', sort = 'ending' } = req.query;
  const q = {};
  if (category !== 'All') q.category = category;
  if (search) q.$or = [{ title: new RegExp(search, 'i') }, { brand: new RegExp(search, 'i') }];
  let query = Product.find(q);
  if (sort === 'priceAsc') query = query.sort({ currentBid: 1 });
  else if (sort === 'priceDesc') query = query.sort({ currentBid: -1 });
  else if (sort === 'bids') query = query.sort({ bidCount: -1 });
  else query = query.sort({ endsAt: 1 });
  res.json(await query.lean());
});
app.get('/api/products/:id', async (req, res) => {
  const product = await Product.findById(req.params.id).lean();
  if (!product) return res.status(404).json({ error: 'Not found' });
  const bids = await Bid.find({ product: product._id }).sort({ createdAt: -1 }).limit(20).lean();
  res.json({ product, bids });
});

// ---- Bidding (anti-snipe: bid in last 30s extends clock by 30s) ----
async function placeBid(product, { user = null, bidderName, amount, simulated = false }) {
  if (product.ended || product.endsAt <= new Date()) throw new Error('This lot has ended');
  if (!(amount > product.currentBid)) throw new Error(`Bid must be above $${product.currentBid}`);
  product.currentBid = amount;
  product.bidCount += 1;
  product.highestBidder = user?._id || null;
  product.highestBidderName = bidderName;
  const msLeft = product.endsAt - Date.now();
  if (msLeft < 30_000) product.endsAt = new Date(Date.now() + 30_000);
  await product.save();
  const bid = await Bid.create({ product: product._id, user: user?._id || null, bidderName, amount, simulated });
  io.emit('bidUpdate', { product: product.toObject(), bid });
  return product;
}
app.post('/api/products/:id/bid', auth, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ error: 'Not found' });
    await placeBid(product, { user: req.user, bidderName: req.user.name, amount: Number(req.body.amount) });
    res.json({ product });
  } catch (e) { res.status(400).json({ error: e.message }); }
});

// ---- Watchlist ----
app.post('/api/watchlist/:productId', auth, async (req, res) => {
  const id = req.params.productId;
  const has = req.user.watchlist.some(w => String(w) === id);
  req.user.watchlist = has ? req.user.watchlist.filter(w => String(w) !== id) : [...req.user.watchlist, id];
  await req.user.save();
  res.json({ watchlist: req.user.watchlist });
});

// ---- Orders / checkout ----
app.post('/api/orders', auth, async (req, res) => {
  const { items = [], name, address, city, phone } = req.body || {};
  if (!items.length) return res.status(400).json({ error: 'Cart is empty' });
  const total = items.reduce((s, i) => s + i.price * (i.qty || 1), 0);
  const order = await Order.create({ user: req.user._id, items, total, name, address, city, phone });
  res.json({ order });
});
app.get('/api/orders/mine', auth, async (req, res) => res.json(await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).lean()));
app.get('/api/my-bids', auth, async (req, res) => {
  const bids = await Bid.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50).lean();
  const products = await Product.find({ _id: { $in: bids.map(b => b.product) } }).lean();
  res.json({ bids, products });
});

// ---- Admin (first account only) ----
app.get('/api/admin/stats', auth, adminOnly, async (req, res) => {
  const [products, users, orders, bids] = await Promise.all([Product.countDocuments(), User.countDocuments(), Order.countDocuments(), Bid.countDocuments()]);
  const revenue = (await Order.aggregate([{ $group: { _id: null, sum: { $sum: '$total' } } }]))[0]?.sum || 0;
  res.json({ products, users, orders, bids, revenue });
});
app.get('/api/admin/orders', auth, adminOnly, async (req, res) => res.json(await Order.find().sort({ createdAt: -1 }).lean()));
app.post('/api/admin/products', auth, adminOnly, async (req, res) => {
  const b = req.body;
  const product = await Product.create({
    title: b.title, brand: b.brand || '', category: b.category, description: b.description || '', image: b.image || '',
    startingBid: Number(b.startingBid), currentBid: Number(b.startingBid), buyNowPrice: Number(b.buyNowPrice),
    endsAt: new Date(Date.now() + (Number(b.hours) || 24) * 3600e3),
  });
  io.emit('productUpdate', { product });
  res.json({ product });
});
app.put('/api/admin/products/:id', auth, adminOnly, async (req, res) => {
  const product = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true });
  io.emit('productUpdate', { product });
  res.json({ product });
});
app.post('/api/admin/products/:id/end', auth, adminOnly, async (req, res) => {
  const product = await Product.findByIdAndUpdate(req.params.id, { ended: true, endsAt: new Date() }, { new: true });
  io.emit('productUpdate', { product });
  res.json({ product });
});
app.delete('/api/admin/products/:id', auth, adminOnly, async (req, res) => {
  await Product.findByIdAndDelete(req.params.id);
  io.emit('productDeleted', { id: req.params.id });
  res.json({ ok: true });
});

// ---- Simulated rival bidders (DEMO only, toggle with SIMULATED_BIDDERS=false) ----
const DEMO_BIDDERS = ['Ayesha K.', 'Marcus T.', 'Sofia R.', 'Kenji M.', 'Layla H.', 'Diego P.', 'Emma W.', 'Omar S.'];
function startSimulator() {
  if (!SIMULATED) return;
  setInterval(async () => {
    try {
      const live = await Product.find({ ended: false, endsAt: { $gt: new Date() } });
      if (!live.length) return;
      const p = live[Math.floor(Math.random() * live.length)];
      const next = Math.round(p.currentBid * (1.02 + Math.random() * 0.06));
      if (next >= p.buyNowPrice) return; // never bid past Buy Now
      await placeBid(p, { bidderName: DEMO_BIDDERS[Math.floor(Math.random() * DEMO_BIDDERS.length)], amount: next, simulated: true });
    } catch { /* lot ended mid-tick */ }
  }, 7000);
}

// Re-list ended demo lots so the floor stays alive (demo convenience).
setInterval(async () => {
  const ended = await Product.find({ ended: false, endsAt: { $lte: new Date() } });
  for (const p of ended) {
    p.endsAt = new Date(Date.now() + 12 * 3600e3); p.currentBid = p.startingBid; p.bidCount = 0; p.highestBidderName = '';
    await p.save(); io.emit('productUpdate', { product: p.toObject() });
  }
}, 60_000);

async function connectDb() {
  const uri = process.env.MONGODB_URI || 'memory';
  if (uri === 'memory') {
    // Local demo without Atlas: in-memory MongoDB (data resets on restart).
    const { MongoMemoryServer } = require('mongodb-memory-server');
    const mem = await MongoMemoryServer.create();
    await mongoose.connect(mem.getUri());
    console.log('Using in-memory MongoDB (demo). Set MONGODB_URI to your Atlas string for real data.');
  } else {
    await mongoose.connect(uri);
    console.log('Connected to MongoDB Atlas');
  }
  if ((await Product.countDocuments()) === 0) {
    await Product.insertMany(buildSeedProducts());
    console.log('Seeded 60 demo products (6 categories x 10)');
  }
}

connectDb().then(() => {
  server.listen(PORT, () => console.log(`BidBazaar backend on :${PORT} (simulated bidders: ${SIMULATED})`));
  startSimulator();
}).catch(err => { console.error('DB connection failed:', err.message); process.exit(1); });
