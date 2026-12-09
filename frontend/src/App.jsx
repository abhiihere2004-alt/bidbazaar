import { useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';

const API = import.meta.env.VITE_API_URL || 'http://localhost:4000';
const CATEGORIES = ['All', 'Timepieces', 'Tech', 'Gaming', 'Fashion', 'Beauty', 'Home'];
const money = (n) => '$' + Number(n || 0).toLocaleString();
function timeLeft(endsAt, now) {
  let s = Math.max(0, Math.floor((new Date(endsAt) - now) / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m ${String(sec).padStart(2, '0')}s`;
}
const Logo = ({ size = 40 }) => (
  <span className="logo"><svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
    <path d="M8 56 V30 a24 24 0 0 1 48 0 V56" fill="none" stroke="#d4a017" strokeWidth="5" strokeLinecap="round"/>
    <g transform="rotate(-35 32 34)"><rect x="20" y="26" width="24" height="9" rx="3" fill="#d4a017"/><rect x="29" y="35" width="6" height="14" rx="3" fill="#f3d27a"/></g>
    <rect x="18" y="52" width="28" height="5" rx="2" fill="#d4a017"/></svg>
    <span>Bid<em>Bazaar</em></span></span>
);

export default function App() {
  const [products, setProducts] = useState([]);
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('bb_user') || 'null'));
  const [token, setToken] = useState(localStorage.getItem('bb_token') || '');
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('ending');
  const [view, setView] = useState('shop'); // shop | cart | orders | mybids | admin
  const [cart, setCart] = useState(() => JSON.parse(localStorage.getItem('bb_cart') || '[]'));
  const [authOpen, setAuthOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [toast, setToast] = useState('');
  const [simulated, setSimulated] = useState(true);
  const [now, setNow] = useState(Date.now());
  const [orders, setOrders] = useState([]);
  const [myBids, setMyBids] = useState({ bids: [], products: [] });
  const socketRef = useRef(null);

  const headers = token ? { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` } : { 'Content-Type': 'application/json' };
  const say = (m) => { setToast(m); setTimeout(() => setToast(''), 3500); };

  async function loadProducts() {
    const r = await fetch(`${API}/api/products?category=${encodeURIComponent(category)}&search=${encodeURIComponent(search)}&sort=${sort}`);
    if (r.ok) setProducts(await r.json());
  }
  useEffect(() => { loadProducts(); }, [category, search, sort]);
  useEffect(() => { fetch(`${API}/api/config`).then(r => r.json()).then(d => setSimulated(d.simulatedBidders)).catch(() => {}); }, []);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { localStorage.setItem('bb_cart', JSON.stringify(cart)); }, [cart]);

  useEffect(() => {
    const s = io(API); socketRef.current = s;
    s.on('bidUpdate', ({ product, bid }) => {
      setProducts(ps => ps.map(p => p._id === product._id ? product : p));
      setDetail(d => d && d.product._id === product._id ? { product, bids: [bid, ...d.bids] } : d);
      if (user && bid.bidderName !== user.name) say(`New bid ${money(bid.amount)} on ${product.title}`);
    });
    s.on('productUpdate', ({ product }) => setProducts(ps => {
      const exists = ps.some(p => p._id === product._id);
      return exists ? ps.map(p => p._id === product._id ? product : p) : [product, ...ps];
    }));
    s.on('productDeleted', ({ id }) => setProducts(ps => ps.filter(p => p._id !== id)));
    return () => s.close();
  }, [user?.name]);

  const spotlight = useMemo(() => products.find(p => p.spotlight) || products[0], [products]);
  const watchlist = user?.watchlist || [];

  async function bid(p, amount) {
    if (!user) return setAuthOpen(true);
    const r = await fetch(`${API}/api/products/${p._id}/bid`, { method: 'POST', headers, body: JSON.stringify({ amount }) });
    const d = await r.json();
    if (!r.ok) return say(d.error || 'Bid failed');
    say(`You're leading on ${p.title} at ${money(amount)} 🔨`);
  }
  function buyNow(p) {
    setCart(c => c.some(i => i.product === p._id) ? c : [...c, { product: p._id, title: p.title, brand: p.brand, image: p.image, price: p.buyNowPrice, qty: 1 }]);
    say('Added to cart'); setView('cart');
  }
  async function toggleWatch(p) {
    if (!user) return setAuthOpen(true);
    const r = await fetch(`${API}/api/watchlist/${p._id}`, { method: 'POST', headers });
    if (r.ok) { const d = await r.json(); const u = { ...user, watchlist: d.watchlist }; setUser(u); localStorage.setItem('bb_user', JSON.stringify(u)); }
  }
  async function openDetail(p) {
    const r = await fetch(`${API}/api/products/${p._id}`);
    if (r.ok) setDetail(await r.json());
  }
  async function loadOrders() { const r = await fetch(`${API}/api/orders/mine`, { headers }); if (r.ok) setOrders(await r.json()); }
  async function loadMyBids() { const r = await fetch(`${API}/api/my-bids`, { headers }); if (r.ok) setMyBids(await r.json()); }
  useEffect(() => { if (view === 'orders') loadOrders(); if (view === 'mybids') loadMyBids(); }, [view]);

  function logout() { setUser(null); setToken(''); localStorage.removeItem('bb_user'); localStorage.removeItem('bb_token'); setView('shop'); }

  return (
    <div className="app">
      <header>
        <button className="brand" onClick={() => setView('shop')}><Logo /></button>
        <input className="search" placeholder="Search lots or brands…" value={search} onChange={e => setSearch(e.target.value)} />
        <nav>
          <button onClick={() => setView('shop')}>Shop</button>
          <button onClick={() => user ? setView('mybids') : setAuthOpen(true)}>My Bids</button>
          <button onClick={() => setView('cart')}>Cart ({cart.length})</button>
          <button onClick={() => user ? setView('orders') : setAuthOpen(true)}>Orders</button>
          {/* Admin panel: ONLY the first registered account sees this */}
          {user?.isFirstAdmin && <button className="adminBtn" onClick={() => setView('admin')}>Admin</button>}
          {user ? <><span className="hi">Hi, {user.name}</span><button onClick={logout}>Logout</button></>
                : <button className="primary" onClick={() => setAuthOpen(true)}>Login / Register</button>}
        </nav>
      </header>

      {simulated && <div className="demoBar">DEMO: rival bidders are simulated so the floor stays alive. Set SIMULATED_BIDDERS=false on the backend for a real store.</div>}
      {toast && <div className="toast">{toast}</div>}

      {view === 'shop' && <>
        {spotlight && <section className="spotlight">
          <div className="spotLogo"><Logo size={110} /><p>Every price is made by bidding.</p></div>
          <div className="spotInfo">
            <span className="tag">Spotlight lot</span>
            <h1 onClick={() => openDetail(spotlight)}>{spotlight.title}</h1>
            <p>{spotlight.brand} · {spotlight.category}</p>
            <div className="spotNums"><div><label>Current bid</label><strong>{money(spotlight.currentBid)}</strong></div>
            <div><label>Buy Now</label><strong>{money(spotlight.buyNowPrice)}</strong></div>
            <div><label>Ends in</label><strong className="timer">{timeLeft(spotlight.endsAt, now)}</strong></div></div>
            <BidControls p={spotlight} onBid={bid} onBuy={buyNow} />
          </div>
        </section>}

        <div className="filters">
          {CATEGORIES.map(c => <button key={c} className={category === c ? 'chip on' : 'chip'} onClick={() => setCategory(c)}>
            {c}{c !== 'All' ? ` (${products.filter(p => p.category === c).length || 10})` : ` (${products.length})`}</button>)}
          <select value={sort} onChange={e => setSort(e.target.value)}>
            <option value="ending">Ending soon</option><option value="priceAsc">Price: low → high</option>
            <option value="priceDesc">Price: high → low</option><option value="bids">Most bids</option>
          </select>
        </div>

        <main className="grid">
          {products.map(p => <article key={p._id} className="card">
            <img src={p.image} alt={p.title} loading="lazy" onClick={() => openDetail(p)} />
            <button className="watch" onClick={() => toggleWatch(p)} title="Watchlist">{watchlist.includes(p._id) ? '★' : '☆'}</button>
            <div className="cardBody">
              <small>{p.brand} · {p.category}</small>
              <h3 onClick={() => openDetail(p)}>{p.title}</h3>
              <div className="row"><span>Bid <strong>{money(p.currentBid)}</strong></span><span>{p.bidCount} bids</span></div>
              <div className="row"><span>Buy Now {money(p.buyNowPrice)}</span><span className="timer">⏳ {timeLeft(p.endsAt, now)}</span></div>
              {p.highestBidderName && <small>Leading: {p.highestBidderName}{user && p.highestBidderName === user.name ? ' (you)' : ''}</small>}
              <BidControls p={p} onBid={bid} onBuy={buyNow} compact />
            </div>
          </article>)}
          {!products.length && <p className="empty">No lots found. Is the backend running at {API}?</p>}
        </main>
      </>}

      {view === 'cart' && <Cart cart={cart} setCart={setCart} user={user} headers={headers} say={say} setAuthOpen={setAuthOpen} setView={setView} />}
      {view === 'orders' && <section className="panel"><h2>Order history</h2>
        {orders.map(o => <div key={o._id} className="order"><strong>Order #{String(o._id).slice(-6)}</strong> · {money(o.total)} · {o.status}
          {o.items.map((i, x) => <div key={x}>{i.title} × {i.qty} — {money(i.price)}</div>)}</div>)}
        {!orders.length && <p>No orders yet.</p>}</section>}
      {view === 'mybids' && <section className="panel"><h2>My bids</h2>
        {myBids.bids.map(b => { const p = myBids.products.find(x => x._id === b.product); return (
          <div key={b._id} className="order">{p?.title || 'Lot'} — you bid {money(b.amount)} {p && p.highestBidderName === user?.name ? '· Winning ✅' : '· Outbid'}</div>); })}
        {!myBids.bids.length && <p>No bids yet. Go win something 🔨</p>}</section>}
      {view === 'admin' && user?.isFirstAdmin && <Admin headers={headers} say={say} products={products} reload={loadProducts} />}

      <footer><Logo size={30} /><p>BidBazaar — live bidding store. Demo catalog with fictional brands; photos from Pexels.</p></footer>

      {authOpen && <AuthModal close={() => setAuthOpen(false)} onDone={(d) => {
        setUser(d.user); setToken(d.token); localStorage.setItem('bb_user', JSON.stringify(d.user)); localStorage.setItem('bb_token', d.token);
        setAuthOpen(false); say(`Welcome, ${d.user.name}`); }} />}
      {detail && <Detail detail={detail} close={() => setDetail(null)} now={now} onBid={bid} onBuy={buyNow} />}
    </div>
  );
}

function BidControls({ p, onBid, onBuy, compact }) {
  const [custom, setCustom] = useState('');
  const quick = [5, 10, 25].map(x => p.currentBid + x);
  return <div className={compact ? 'bidBox compact' : 'bidBox'}>
    <div className="quick">{quick.map(a => <button key={a} onClick={() => onBid(p, a)}>{money(a)}</button>)}</div>
    <div className="custom"><input type="number" placeholder={`> ${p.currentBid}`} value={custom} onChange={e => setCustom(e.target.value)} />
      <button className="primary" onClick={() => custom && onBid(p, Number(custom))}>Bid</button>
      <button onClick={() => onBuy(p)}>Buy Now</button></div>
  </div>;
}

function AuthModal({ close, onDone }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState('');
  async function submit() {
    const r = await fetch(`${API}/api/auth/${mode}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const d = await r.json();
    if (!r.ok) return setErr(d.error || 'Failed');
    onDone(d);
  }
  return <div className="modalBg" onClick={close}><div className="modal" onClick={e => e.stopPropagation()}>
    <h2>{mode === 'login' ? 'Login' : 'Register'}</h2>
    {mode === 'register' && <input placeholder="Full name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />}
    <input placeholder="Email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
    <input type="password" placeholder="Password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
    {err && <p className="err">{err}</p>}
    <button className="primary big" onClick={submit}>{mode === 'login' ? 'Login' : 'Create account'}</button>
    <button className="link" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
      {mode === 'login' ? 'New here? Register' : 'Already have an account? Login'}</button>
    <small>First registered account becomes the admin.</small>
  </div></div>;
}

function Detail({ detail, close, now, onBid, onBuy }) {
  const p = detail.product;
  return <div className="modalBg" onClick={close}><div className="modal wide" onClick={e => e.stopPropagation()}>
    <img className="detailImg" src={p.image} alt={p.title} />
    <h2>{p.title}</h2><p>{p.brand} · {p.category}</p><p>{p.description}</p>
    <div className="row"><span>Current bid <strong>{money(p.currentBid)}</strong></span><span className="timer">⏳ {timeLeft(p.endsAt, now)}</span></div>
    <BidControls p={p} onBid={onBid} onBuy={onBuy} />
    <h3>Bid history</h3>
    {detail.bids.map(b => <div key={b._id} className="row"><span>{b.bidderName}{b.simulated ? ' (demo)' : ''}</span><span>{money(b.amount)}</span></div>)}
    {!detail.bids.length && <p>No bids yet — be the first.</p>}
    <button className="link" onClick={close}>Close</button>
  </div></div>;
}

function Cart({ cart, setCart, user, headers, say, setAuthOpen, setView }) {
  const [form, setForm] = useState({ name: user?.name || '', address: '', city: '', phone: '' });
  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  async function checkout() {
    if (!user) return setAuthOpen(true);
    const r = await fetch(`${API}/api/orders`, { method: 'POST', headers, body: JSON.stringify({ items: cart, ...form }) });
    const d = await r.json();
    if (!r.ok) return say(d.error || 'Checkout failed');
    setCart([]); say('Order placed 🎉'); setView('orders');
  }
  return <section className="panel"><h2>Cart</h2>
    {cart.map(i => <div key={i.product} className="order row"><span>{i.title}</span><span>{money(i.price)}
      <button onClick={() => setCart(cart.filter(x => x.product !== i.product))}>Remove</button></span></div>)}
    {!cart.length && <p>Cart is empty.</p>}
    {!!cart.length && <><h3>Total {money(total)}</h3>
      {['name', 'address', 'city', 'phone'].map(f => <input key={f} placeholder={f[0].toUpperCase() + f.slice(1)} value={form[f]} onChange={e => setForm({ ...form, [f]: e.target.value })} />)}
      <button className="primary big" onClick={checkout}>Place order (demo checkout)</button></>}
  </section>;
}

function Admin({ headers, say, products, reload }) {
  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState({ title: '', brand: '', category: 'Timepieces', image: '', startingBid: 100, buyNowPrice: 300, hours: 24, description: '' });
  useEffect(() => {
    fetch(`${API}/api/admin/stats`, { headers }).then(r => r.json()).then(setStats);
    fetch(`${API}/api/admin/orders`, { headers }).then(r => r.json()).then(setOrders);
  }, []);
  async function addLot() {
    const r = await fetch(`${API}/api/admin/products`, { method: 'POST', headers, body: JSON.stringify(form) });
    if (r.ok) { say('New lot is live on the floor 🔨'); reload(); } else say('Failed to add lot');
  }
  async function act(id, action) {
    const r = await fetch(`${API}/api/admin/products/${id}${action === 'end' ? '/end' : ''}`, { method: action === 'delete' ? 'DELETE' : 'POST', headers });
    if (r.ok) { say('Done'); reload(); }
  }
  return <section className="panel"><h2>Admin panel <small>(only your account sees this)</small></h2>
    {stats && <div className="stats">{Object.entries(stats).map(([k, v]) => <div key={k}><label>{k}</label><strong>{k === 'revenue' ? money(v) : v}</strong></div>)}</div>}
    <h3>Add a lot</h3>
    <div className="adminForm">
      <input placeholder="Title" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
      <input placeholder="Brand" value={form.brand} onChange={e => setForm({ ...form, brand: e.target.value })} />
      <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
        {CATEGORIES.slice(1).map(c => <option key={c}>{c}</option>)}</select>
      <input placeholder="Image URL" value={form.image} onChange={e => setForm({ ...form, image: e.target.value })} />
      <input type="number" placeholder="Starting bid" value={form.startingBid} onChange={e => setForm({ ...form, startingBid: e.target.value })} />
      <input type="number" placeholder="Buy Now" value={form.buyNowPrice} onChange={e => setForm({ ...form, buyNowPrice: e.target.value })} />
      <input type="number" placeholder="Hours" value={form.hours} onChange={e => setForm({ ...form, hours: e.target.value })} />
      <button className="primary" onClick={addLot}>Add lot</button>
    </div>
    <h3>Lots ({products.length})</h3>
    {products.map(p => <div key={p._id} className="order row"><span>{p.title} · {money(p.currentBid)}</span>
      <span><button onClick={() => act(p._id, 'end')}>End</button> <button onClick={() => act(p._id, 'delete')}>Delete</button></span></div>)}
    <h3>Orders</h3>
    {orders.map(o => <div key={o._id} className="order">#{String(o._id).slice(-6)} · {o.name} · {money(o.total)} · {o.status}</div>)}
  </section>;
}
