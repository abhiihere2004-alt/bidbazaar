// 60 demo products: 6 categories x 10. Fictional demo brands.
// Photos: free Pexels image URLs (images.pexels.com). Replace with your own product photos for a real store.
const px = (id) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=800`;

const CATALOG = {
  Timepieces: {
    brands: ['Aurelion', 'Meridian Co.', 'Kestrel', 'Vantage', 'Ostro', 'Halden', 'Rook & Vale', 'Sable', 'Tempo Nine', 'Marlowe'],
    items: ['Chronograph Steel 42mm', 'Heritage Automatic', 'Minimal Dress Watch', 'Diver Pro 300m', 'Moonphase Classic', 'Skeleton Tourbillon Style', 'Leather Strap Field Watch', 'Rose Gold Slim', 'GMT Traveler', 'Ceramic Sport Watch'],
    photos: [190819, 277390, 1034063, 2113994, 125779, 280250, 364822, 47856, 997872, 1697214],
    base: 180,
  },
  Tech: {
    brands: ['Novatek', 'Pulsewave', 'Orbital', 'Kite Audio', 'Vertex', 'Lumen Labs', 'Drift', 'Echoform', 'Quantia', 'Northbeam'],
    items: ['Wireless Noise-Cancel Headphones', 'Smart Speaker Mini', '4K Action Camera', 'Mechanical Keyboard RGB', 'Ultra-Thin Laptop Stand + Hub', 'True-Wireless Earbuds Pro', 'Smartwatch Series X', 'Portable SSD 1TB', 'Drone 4K Foldable', 'Bluetooth Turntable'],
    photos: [356056, 18105, 699122, 2047905, 1649771, 1038916, 2582937, 159711, 1716861, 339465],
    base: 60,
  },
  Gaming: {
    brands: ['PixelForge', 'Roguebyte', 'Neonfall', 'Gamehaven', 'Voltplay', 'Arcade Works', 'Shadowline', 'Lootcrate Co.', 'Hyperion', 'Respawn'],
    items: ['Pro Wireless Controller', 'RGB Gaming Mouse', 'VR Headset Lite', 'Retro Arcade Console', 'Gaming Chair Ergo', 'Streamer Mic Kit', 'Ultrawide Monitor 34"', 'Collector Edition Game Bundle', 'LED Room Light Bars', 'Pro Racing Wheel'],
    photos: [275033, 791535, 3165335, 1298601, 1174746, 2599244, 3945656, 7862587, 4522994, 907230],
    base: 45,
  },
  Fashion: {
    brands: ['Atelier Noor', 'Velvetine', 'Casa Moda', 'Thread & Co.', 'Marisol', 'Urban Loom', 'Petal Studio', 'Denim District', 'Silk Route', 'Monochrome'],
    items: ['Tailored Wool Blazer', 'Leather Tote Bag', 'Limited Sneakers', 'Silk Evening Dress', 'Designer Sunglasses', 'Cashmere Sweater', 'Vintage Denim Jacket', 'Minimal Leather Wallet', 'Summer Linen Set', 'Statement Heels'],
    photos: [996329, 1152077, 1040945, 1884584, 1124468, 2043590, 1375736, 934070, 2983464, 1536619],
    base: 40,
  },
  Beauty: {
    brands: ['Maison Noir', 'Glowhaus', 'Petal & Pine', 'Lumière', 'Botanica', 'Velour Skin', 'Aurelia Beauty', 'Pure Ritual', 'Opal Cosmetics', 'Herbarium'],
    items: ['Signature Perfume 100ml', 'Vitamin C Serum Set', 'Luxury Lipstick Vault', '24K Gold Face Mask Kit', 'Organic Hair Oil Trio', 'Pro Makeup Brush Set', 'Night Repair Cream', 'Bath & Body Ritual Box', 'Eyeshadow Palette Deluxe', 'Spa Candle Collection'],
    photos: [5069432, 2113368, 1598507, 3737594, 4041392, 3685530, 7262997, 5069609, 725998, 3014850],
    base: 25,
  },
  Home: {
    brands: ['Haven & Oak', 'Nordhaus', 'Terra Living', 'Casa Calma', 'Willow Works', 'Stonefield', 'Amber Home', 'Kilo Living', 'Fern & Fiber', 'Loftline'],
    items: ['Scandi Lounge Chair', 'Ceramic Dinnerware Set 16pc', 'Smart Ambient Lamp', 'Handwoven Rug 5x7', 'Espresso Machine Compact', 'Linen Bedding Set', 'Wall Art Triptych', 'Aromatherapy Diffuser', 'Oak Side Table', 'Kitchen Knife Block Set'],
    photos: [1571460, 1643384, 271805, 1125136, 1571453, 276724, 2089698, 1454806, 1080721, 1866149],
    base: 50,
  },
};

function buildSeedProducts(now = Date.now()) {
  const products = [];
  let n = 0;
  for (const [category, cat] of Object.entries(CATALOG)) {
    cat.items.forEach((title, i) => {
      const startingBid = Math.round(cat.base * (1 + i * 0.35));
      products.push({
        title, brand: cat.brands[i], category,
        description: `${cat.brands[i]} ${title} — demo lot on the BidBazaar floor. Live bidding, anti-snipe clock, Buy Now available.`,
        image: px(cat.photos[i]),
        startingBid, currentBid: startingBid,
        buyNowPrice: Math.round(startingBid * 2.6),
        bidCount: 0,
        endsAt: new Date(now + (2 + (n % 22)) * 60 * 60 * 1000 + (n % 50) * 60 * 1000),
        spotlight: n === 0,
      });
      n++;
    });
  }
  return products;
}

module.exports = { buildSeedProducts, CATEGORIES: Object.keys(CATALOG) };
