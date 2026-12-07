/* NANHI SI DUNIYA — shared storefront functionality */
(() => {
  'use strict';
  // IMPORTANT: Replace these placeholders before publishing the store.
  const CONFIG = window.STORE_CONFIG || {
    storeName: 'NANHI SI DUNIYA',
    whatsapp: '91XXXXXXXXXX', // digits only, including country code; e.g. 919876543210
    phone: '+91-XXXXXXXXXX',
    upiId: 'YOUR-UPI-ID@BANK',
    upiName: 'NANHI SI DUNIYA',
    currency: 'INR'
  };
  const CART_KEY = 'nsd_cart_v1';
  const WISH_KEY = 'nsd_wishlist_v1';
  const CATALOG_KEY = 'nsd_catalog_local_v1';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const money = amount => new Intl.NumberFormat('en-IN', {style:'currency', currency:'INR', maximumFractionDigits:0}).format(Number(amount) || 0);
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const baseProducts = () => Array.isArray(window.PRODUCTS) ? window.PRODUCTS : [];
  const products = () => window.NSD_PRODUCTS_CACHE || read(CATALOG_KEY, baseProducts());
  const supabaseReady = () => window.supabase && CONFIG.supabaseUrl && CONFIG.supabaseAnonKey && !String(CONFIG.supabaseUrl).startsWith('YOUR_') && !String(CONFIG.supabaseAnonKey).startsWith('YOUR_');
  async function loadSharedProducts() {
    if (!supabaseReady()) return;
    try { const client = window.supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey); const {data,error} = await client.from('products').select('*').eq('is_active', true).order('created_at', {ascending:false}); if (error) throw error; if (Array.isArray(data)) window.NSD_PRODUCTS_CACHE = data.map(p => ({...p, oldPrice:p.old_price, image:p.image_url, rating:4.8})); } catch (error) { console.warn('Shared catalogue unavailable; using bundled sample products.', error.message); }
  }
  const cart = () => read(CART_KEY, []);
  const saveCart = items => { write(CART_KEY, items); updateCartCount(); };
  const safe = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const validWhatsApp = () => /^\d{10,15}$/.test(CONFIG.whatsapp || '');

  function updateCartCount() {
    const count = cart().reduce((sum, item) => sum + Number(item.qty || 0), 0);
    $$('[data-cart-count]').forEach(node => { node.textContent = count; node.hidden = count === 0; });
  }
  function productCard(product) {
    const wished = read(WISH_KEY, []).map(String).includes(String(product.id));
    return `<article class="product-card">
      <a class="product-image" href="product.html?id=${encodeURIComponent(product.id)}" aria-label="View ${safe(product.name)}">
        ${product.tag ? `<span class="product-tag">${safe(product.tag)}</span>` : ''}
        <img src="${safe(product.image)}" alt="${safe(product.name)}" loading="lazy">
      </a>
      <div class="product-info">
        <p class="eyebrow">${safe(product.category)}</p>
        <h3><a href="product.html?id=${encodeURIComponent(product.id)}">${safe(product.name)}</a></h3>
        <div class="rating">★ ${safe(product.rating || '4.8')} <span>·</span> <span class="muted">Lovely little find</span></div>
        <div class="price-line"><strong>${money(product.price)}</strong>${product.oldPrice ? `<del>${money(product.oldPrice)}</del>` : ''}</div>
        <div class="product-actions">
          <button class="button button-small" type="button" data-add="${safe(product.id)}">Add to cart</button>
          <button class="icon-button ${wished ? 'is-wished' : ''}" type="button" data-wish="${safe(product.id)}" aria-label="${wished ? 'Remove from' : 'Add to'} wishlist">${wished ? '♥' : '♡'}</button>
        </div>
      </div>
    </article>`;
  }
  function renderProducts(target, list) {
    if (!target) return;
    target.innerHTML = list.length ? list.map(productCard).join('') : '<div class="empty-state"><span>♡</span><h3>No products found</h3><p>Try another search or category.</p></div>';
  }
  function addToCart(id) {
    const product = products().find(item => String(item.id) === String(id));
    if (!product) return;
    const items = cart();
    const existing = items.find(item => String(item.id) === String(id));
    if (existing) existing.qty = Math.min(99, Number(existing.qty) + 1);
    else items.push({id:String(id), qty:1});
    saveCart(items); toast(`${product.name} added to your cart`);
  }
  function toast(message) {
    let node = $('#toast');
    if (!node) { node = document.createElement('div'); node.id = 'toast'; node.className = 'toast'; node.setAttribute('role','status'); document.body.append(node); }
    node.textContent = message; node.classList.add('show'); clearTimeout(window.__nsdToastTimer);
    window.__nsdToastTimer = setTimeout(() => node.classList.remove('show'), 2400);
  }
  function toggleWish(id) {
    const list = read(WISH_KEY, []).map(String); const number = String(id);
    const next = list.includes(number) ? list.filter(item => item !== number) : [...list, number];
    write(WISH_KEY, next); toast(next.includes(number) ? 'Saved to your wishlist' : 'Removed from wishlist');
    document.dispatchEvent(new CustomEvent('nsd:wishlist-updated'));
  }
  function header() {
    const toggle = $('[data-menu-toggle]'); const nav = $('[data-main-nav]');
    if (toggle && nav) toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!open)); nav.classList.toggle('is-open', !open);
    });
    updateCartCount();
  }
  function productPage() {
    const target = $('#product-detail'); if (!target) return;
    const id = new URLSearchParams(location.search).get('id');
    const product = products().find(item => String(item.id) === String(id));
    if (!product) { target.innerHTML = '<div class="empty-state"><h2>Product not found</h2><p>This product may have moved or is no longer available.</p><a class="button" href="shop.html">Browse the shop</a></div>'; return; }
    document.title = `${product.name} | NANHI SI DUNIYA`;
    target.innerHTML = `<div class="detail-image"><img src="${safe(product.image)}" alt="${safe(product.name)}"></div>
      <div class="detail-copy"><p class="eyebrow">${safe(product.category)}</p><h1>${safe(product.name)}</h1>
      <div class="rating">★ ${safe(product.rating || '4.8')} <span>·</span> Customer favourite</div>
      <div class="detail-price">${money(product.price)} ${product.oldPrice ? `<del>${money(product.oldPrice)}</del>` : ''}</div>
      <p>${safe(product.description)}</p><p class="stock-note">${Number(product.stock) > 0 ? 'Availability: Please confirm current stock with our team.' : 'Please contact us to check availability.'}</p>
      <div class="detail-actions"><label class="sr-only" for="detail-qty">Quantity</label><input id="detail-qty" class="qty-input" type="number" min="1" max="99" value="1"><button class="button" type="button" data-detail-add="${safe(product.id)}">Add to cart</button></div>
      <p class="small-note">Product photographs and details are illustrative until verified against the shop's actual stock.</p><a class="text-link" href="shop.html">← Continue shopping</a></div>`;
  }
  function cartPage() {
    const target = $('#cart-content'); if (!target) return;
    const items = cart(); const all = products();
    if (!items.length) { target.innerHTML = '<div class="empty-state"><span>♡</span><h2>Your cart is waiting for a little joy</h2><p>You have not added anything yet.</p><a class="button" href="shop.html">Explore the shop</a></div>'; return; }
    const rows = items.map(item => { const product = all.find(p => String(p.id) === String(item.id)); if (!product) return ''; return `<article class="cart-row" data-cart-row="${product.id}"><img src="${safe(product.image)}" alt="${safe(product.name)}"><div class="cart-product"><h3>${safe(product.name)}</h3><p>${money(product.price)} each</p><button class="remove-link" type="button" data-remove="${product.id}">Remove</button></div><div class="cart-quantity"><label class="sr-only" for="qty-${product.id}">Quantity for ${safe(product.name)}</label><input id="qty-${product.id}" type="number" min="1" max="99" value="${Number(item.qty)}" data-qty="${product.id}"></div><strong class="cart-line-total">${money(product.price * item.qty)}</strong></article>`; }).join('');
    const subtotal = items.reduce((sum,item) => { const p = all.find(product => String(product.id) === String(item.id)); return sum + (p ? p.price * item.qty : 0); }, 0);
    target.innerHTML = `<div class="cart-list">${rows}</div><aside class="cart-summary"><h2>Order summary</h2><div class="summary-line"><span>Subtotal</span><strong>${money(subtotal)}</strong></div><div class="summary-line"><span>Delivery</span><span>Confirmed on WhatsApp</span></div><div class="summary-line summary-total"><span>Estimated total</span><strong>${money(subtotal)}</strong></div><p class="small-note">Delivery charges, availability and final total will be confirmed by the store.</p><a class="button button-full" href="checkout.html">Continue to checkout</a><a class="text-link" href="shop.html">Continue shopping</a></aside>`;
  }
  function checkoutPage() {
    const target = $('#checkout-items'); if (!target) return;
    const items = cart(); const all = products();
    if (!items.length) { target.innerHTML = '<p>Your cart is empty. <a href="shop.html">Browse products</a>.</p>'; const form = $('#checkout-form'); if (form) form.hidden = true; return; }
    let subtotal = 0;
    target.innerHTML = items.map(item => { const p = all.find(product => String(product.id) === String(item.id)); if (!p) return ''; subtotal += p.price * item.qty; return `<div class="checkout-item"><span>${safe(p.name)} × ${item.qty}</span><strong>${money(p.price * item.qty)}</strong></div>`; }).join('') + `<div class="summary-line summary-total"><span>Subtotal</span><strong>${money(subtotal)}</strong></div><p class="small-note">Delivery charge will be confirmed by the shop.</p>`;
    const form = $('#checkout-form'); if (form) form.addEventListener('submit', async event => {
      event.preventDefault(); if (!supabaseReady()) { toast('Online ordering is not active yet. Please contact the shop on WhatsApp.'); return; } if (!validWhatsApp()) { toast('Store WhatsApp number is not configured yet. Please call the shop.'); return; }
      const submit = form.querySelector('[type=submit]'); submit.disabled = true; submit.textContent = 'Placing order…';
      try {
        const data = new FormData(form); const lines = items.map(item => { const p = all.find(product => String(product.id) === String(item.id)); return p ? `• ${p.name} × ${item.qty} — ${money(p.price * item.qty)}` : ''; }).filter(Boolean).join('\n');
        const total = items.reduce((sum,item) => { const p = all.find(product => String(product.id) === String(item.id)); return sum + (p ? p.price * item.qty : 0); }, 0);
        const paymentChoice = String(data.get('payment') || 'Cash on Delivery');
        let orderNumber = `NSD-${Date.now().toString().slice(-8)}`;
        if (supabaseReady()) {
          const client = window.supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey);
          const method = paymentChoice.includes('UPI') ? 'UPI' : paymentChoice.includes('Cash') ? 'COD' : 'WhatsApp';
          const orderItems = items.map(item => ({product_id:String(item.id),quantity:Number(item.qty)}));
          const {data:createdOrder,error} = await client.rpc('create_public_order',{p_customer_name:String(data.get('name')).trim(),p_phone:String(data.get('phone')).trim(),p_address:String(data.get('address')).trim(),p_payment_method:method,p_items:orderItems});
          if (error) throw error; orderNumber = createdOrder;
        }
        const message = `Namaste ${CONFIG.storeName}! I have placed an order request.\nOrder: ${orderNumber}\n\n${lines}\n\nSubtotal: ${money(total)}\nCustomer: ${data.get('name')}\nPhone: ${data.get('phone')}\nAddress: ${data.get('address')}\nPayment preference: ${paymentChoice}\n\nPlease confirm stock, delivery charges and payment.`;
        window.open(`https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
        localStorage.setItem('nsd_last_order', JSON.stringify({orderNumber,customer:String(data.get('name')),phone:String(data.get('phone')),total,placedAt:new Date().toISOString()}));
        localStorage.removeItem(CART_KEY); updateCartCount();
        form.innerHTML = `<div class="order-success"><p class="eyebrow">THANK YOU</p><h2>Your order is placed!</h2><p>Your order request <strong>${safe(orderNumber)}</strong> has been recorded. Our team will contact you to confirm availability, delivery and payment.</p><p><strong>Order total: ${money(total)}</strong></p><a class="button button-full" href="shop.html">Continue shopping</a></div>`;
      } catch (error) { console.error(error); toast(error.message || 'Could not save your order. Please try again.'); submit.disabled = false; submit.textContent = 'Send order on WhatsApp'; }
    });
  }
  function shopPage() {
    const grid = $('#shop-grid'); if (!grid) return;
    const search = $('#shop-search'); const category = $('#shop-category'); const sort = $('#shop-sort');
    const requestedCategory = new URLSearchParams(location.search).get('category'); if (requestedCategory && category && [...category.options].some(option => option.value === requestedCategory || option.text === requestedCategory)) category.value = requestedCategory;
    const apply = () => { let list = products(); const term = (search?.value || '').trim().toLowerCase(); const cat = category?.value || 'all';
      if (term) list = list.filter(p => `${p.name} ${p.category} ${p.description}`.toLowerCase().includes(term));
      if (cat !== 'all') list = list.filter(p => p.category === cat);
      if (sort?.value === 'low') list.sort((a,b) => a.price-b.price); if (sort?.value === 'high') list.sort((a,b) => b.price-a.price); if (sort?.value === 'name') list.sort((a,b) => a.name.localeCompare(b.name));
      renderProducts(grid,list); const count = $('#shop-count'); if (count) count.textContent = `${list.length} products`;
    };
    [search,category,sort].filter(Boolean).forEach(node => node.addEventListener(node === search ? 'input' : 'change', apply)); apply();
  }
  function wishlistPage() {
    const target = $('#wishlist-grid'); if (!target) return;
    const render = () => { const ids = read(WISH_KEY, []); renderProducts(target, products().filter(p => ids.map(String).includes(String(p.id)))); };
    render(); document.addEventListener('nsd:wishlist-updated', render);
  }
  function adminPage() {
    const target = $('#admin-product-list'); if (!target) return;
    const role = $('#admin-role'); const form = $('#admin-product-form');
    const render = () => { const list = products(); target.innerHTML = list.map(p => `<div class="admin-product"><img src="${safe(p.image)}" alt=""><div><strong>${safe(p.name)}</strong><small>${safe(p.category)} · ${money(p.price)} · Stock ${safe(p.stock)}</small></div><button class="button button-ghost button-small" type="button" data-edit="${p.id}">Edit</button><button class="remove-link" type="button" data-delete="${p.id}">Delete</button></div>`).join(''); };
    render();
    if (role) role.addEventListener('change', () => { const ownerOnly = $$('.owner-only'); ownerOnly.forEach(node => node.hidden = role.value !== 'owner'); });
    target.addEventListener('click', event => { const edit = event.target.closest('[data-edit]'); const del = event.target.closest('[data-delete]'); let list = products();
      if (edit) { const p = list.find(item => Number(item.id) === Number(edit.dataset.edit)); if (!p) return; Object.keys(p).forEach(key => { const field = form.elements.namedItem(key); if (field) field.value = p[key]; }); form.elements.namedItem('id').value = p.id; window.scrollTo({top:0,behavior:'smooth'}); }
      if (del) { if (!confirm('Remove this product from this browser preview?')) return; list = list.filter(p => Number(p.id) !== Number(del.dataset.delete)); write(CATALOG_KEY,list); render(); toast('Product removed from this browser preview'); }
    });
    if (form) form.addEventListener('submit', event => { event.preventDefault(); const data = new FormData(form); const id = Number(data.get('id')) || Date.now(); const item = {id,name:data.get('name'),category:data.get('category'),price:Number(data.get('price')),oldPrice:Number(data.get('oldPrice')) || 0,stock:Number(data.get('stock')) || 0,rating:4.8,tag:'',description:data.get('description'),image:data.get('image') || 'images/product-frock.svg',featured:false}; const list = products(); const index = list.findIndex(p => Number(p.id) === id); if (index >= 0) list[index] = {...list[index],...item}; else list.unshift(item); write(CATALOG_KEY,list); form.reset(); form.elements.namedItem('id').value = ''; render(); toast('Saved in this browser only'); });
    $('#admin-reset')?.addEventListener('click', () => { localStorage.removeItem(CATALOG_KEY); render(); toast('Original sample catalogue restored'); });
  }
  async function init() {
    await loadSharedProducts();
    header(); productPage(); cartPage(); checkoutPage(); shopPage(); wishlistPage(); adminPage();
    // Populate business contact links from js/config.js once the real details are supplied.
    $$('[data-whatsapp-link], .whatsapp-float').forEach(link => { link.href = validWhatsApp() ? `https://wa.me/${CONFIG.whatsapp}` : 'contact.html'; });
    $$('[data-phone-link]').forEach(link => { link.href = /^\+?[0-9 -]{8,18}$/.test(CONFIG.phone || '') && !String(CONFIG.phone).includes('X') ? `tel:${CONFIG.phone.replace(/[^0-9+]/g,'')}` : 'contact.html'; });
    const upiNode = $('#store-upi-id'); if (upiNode) upiNode.textContent = CONFIG.upiId || 'UPI ID to be configured';
    document.addEventListener('click', event => {
      const add = event.target.closest('[data-add]'); if (add) addToCart(add.dataset.add);
      const detailAdd = event.target.closest('[data-detail-add]'); if (detailAdd) { const qty = Math.max(1,Math.min(99,Number($('#detail-qty')?.value)||1)); for (let i=0;i<qty;i++) addToCart(detailAdd.dataset.detailAdd); }
      const wish = event.target.closest('[data-wish]'); if (wish) { toggleWish(wish.dataset.wish); wish.classList.toggle('is-wished'); wish.textContent = wish.classList.contains('is-wished') ? '♥' : '♡'; }
      const remove = event.target.closest('[data-remove]'); if (remove) { saveCart(cart().filter(item => String(item.id) !== String(remove.dataset.remove))); cartPage(); }
    });
    document.addEventListener('change', event => { const input = event.target.closest('[data-qty]'); if (!input) return; const id = String(input.dataset.qty); const qty = Math.max(1,Math.min(99,Number(input.value)||1)); const items = cart(); const item = items.find(entry => String(entry.id) === id); if (item) item.qty = qty; saveCart(items); cartPage(); });
  }
  document.addEventListener('DOMContentLoaded', init);
  window.NSD = {money, products, cart, addToCart, CONFIG};
})();
