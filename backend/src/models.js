const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  // Only the very first registered account gets role "admin" + isFirstAdmin.
  // The admin panel is shown ONLY to that account.
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  isFirstAdmin: { type: Boolean, default: false },
  watchlist: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
}, { timestamps: true });

const productSchema = new mongoose.Schema({
  title: { type: String, required: true },
  brand: { type: String, default: '' },
  category: { type: String, required: true, index: true },
  description: { type: String, default: '' },
  image: { type: String, default: '' },
  startingBid: { type: Number, required: true },
  currentBid: { type: Number, required: true },
  buyNowPrice: { type: Number, required: true },
  bidCount: { type: Number, default: 0 },
  highestBidder: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  highestBidderName: { type: String, default: '' },
  endsAt: { type: Date, required: true },
  ended: { type: Boolean, default: false },
  spotlight: { type: Boolean, default: false },
}, { timestamps: true });

const bidSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  bidderName: { type: String, required: true },
  amount: { type: Number, required: true },
  simulated: { type: Boolean, default: false },
}, { timestamps: true });

const orderSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  items: [{
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    title: String, brand: String, image: String,
    price: Number, qty: { type: Number, default: 1 },
  }],
  total: { type: Number, required: true },
  name: String, address: String, city: String, phone: String,
  status: { type: String, default: 'placed' },
}, { timestamps: true });

module.exports = {
  User: mongoose.model('User', userSchema),
  Product: mongoose.model('Product', productSchema),
  Bid: mongoose.model('Bid', bidSchema),
  Order: mongoose.model('Order', orderSchema),
};
