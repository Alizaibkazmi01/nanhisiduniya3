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
    try { const client = window.supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey); const {data,error} = await client.from('products').select('*').eq('is_active', true).order('created_at', {ascending:false}); if (error) throw error; if (Array.isArray(data)) window.NSD_PRODUCTS_CACHE = data.map(p => ({...p, oldPrice:p.old_price, image:p.image_url, rating:4.8})); document.documentElement.dataset.catalog = 'live'; } catch (error) { console.warn('Shared catalogue unavailable; using bundled sample products.', error.message); }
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
    return `<article class="product-card${outOfStock(product) ? ' is-soldout' : ''}">
      <a class="product-image" href="product.html?id=${encodeURIComponent(product.id)}" aria-label="View ${safe(product.name)}">
        ${outOfStock(product) ? '<span class="product-tag sold-tag">Out of stock</span>' : product.tag ? `<span class="product-tag">${safe(product.tag)}</span>` : ''}
        <img src="${safe(product.image)}" alt="${safe(product.name)}" loading="lazy">
      </a>
      <div class="product-info">
        <p class="eyebrow">${safe(product.category)}</p>
        <h3><a href="product.html?id=${encodeURIComponent(product.id)}">${safe(product.name)}</a></h3>
        <div class="rating">★ ${safe(product.rating || '4.8')} <span>·</span> <span class="muted">Lovely little find</span></div>
        <div class="price-line"><strong>${money(product.price)}</strong>${product.oldPrice ? `<del>${money(product.oldPrice)}</del>` : ''}</div>
        <div class="product-actions">
          ${outOfStock(product) ? '<button class="button button-small" type="button" disabled>Out of stock</button>' : (product.sizes || []).length ? `<a class="button button-small" href="product.html?id=${encodeURIComponent(product.id)}">Choose size</a>` : `<button class="button button-small" type="button" data-add="${safe(product.id)}">Add to cart</button>`}
          <button class="icon-button ${wished ? 'is-wished' : ''}" type="button" data-wish="${safe(product.id)}" aria-label="${wished ? 'Remove from' : 'Add to'} wishlist">${wished ? '♥' : '♡'}</button>
        </div>
      </div>
    </article>`;
  }
  function renderProducts(target, list) {
    if (!target) return;
    target.innerHTML = list.length ? [...list].sort((a, b) => outOfStock(a) - outOfStock(b)).map(productCard).join('') : '<div class="empty-state"><span>♡</span><h3>No products found</h3><p>Try another search or category.</p></div>';
  }
  function homePage() {
    const target = $('#featured-products'); if (!target) return;
    const list = products().filter(p => p.featured).slice(0, 4);
    if (!list.length && document.documentElement.dataset.catalog === 'live') { const box = target.closest('section'); if (box) box.hidden = true; return; }
    renderProducts(target, list);
  }
  const lineKey = item => `${item.id}|${item.size || ''}`;
  const sizesOf = p => p.sizes || [];
  const outOfStock = p => p.stock !== undefined && p.stock !== null && Number(p.stock) <= 0;
  const availableFor = (p, size) => sizesOf(p).length ? Number((p.size_stock || {})[size] || 0) : (p.stock === undefined || p.stock === null ? 99 : Number(p.stock));
  function addToCart(id, size = '', qty = 1) {
    const product = products().find(item => String(item.id) === String(id));
    if (!product) return;
    const items = cart();
    const existing = items.find(item => lineKey(item) === `${id}|${size}`);
    const max = availableFor(product, size), have = existing ? Number(existing.qty) : 0;
    if (have >= max) { toast(max <= 0 ? 'Sorry, this item is out of stock' : `Only ${max} available`); return; }
    qty = Math.min(qty, max - have, 99 - have);
    if (existing) existing.qty = have + qty; else items.push({id:String(id), size, qty});
    saveCart(items); toast(`${product.name}${size ? ' (' + size + ')' : ''} added to your cart`);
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
    const sizes = product.sizes || [], guide = (CONFIG.sizeGuides || {})[product.size_type];
    const sizeBlock = sizes.length ? `<fieldset class="size-picker"><legend>Select size</legend><div class="size-row">${sizes.map(s => `<label class="size-pill${availableFor(product, s) <= 0 ? ' is-out' : ''}"><input type="radio" name="size" value="${safe(s)}"${availableFor(product, s) <= 0 ? ' disabled' : ''}><span>${safe(s)}</span></label>`).join('')}</div>${sizes.some(s => availableFor(product, s) <= 0) ? '<p class="small-note">Crossed-out sizes are sold out.</p>' : ''}</fieldset>${guide ? `<details class="size-guide"><summary>Size guide</summary><table><thead><tr>${guide.head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${guide.rows.map(row => `<tr>${row.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="small-note">${guide.note || ''}</p></details>` : ''}` : '';
    target.innerHTML = `<div class="detail-image"><img src="${safe(product.image)}" alt="${safe(product.name)}"></div>
      <div class="detail-copy"><p class="eyebrow">${safe(product.category)}</p><h1>${safe(product.name)}</h1>
      <div class="rating">★ ${safe(product.rating || '4.8')} <span>·</span> Customer favourite</div>
      <div class="detail-price">${money(product.price)} ${product.oldPrice ? `<del>${money(product.oldPrice)}</del>` : ''}</div>
      <p>${safe(product.description)}</p><p class="stock-note ${outOfStock(product) ? 'is-out' : ''}">${outOfStock(product) ? 'Out of stock. This item is unavailable until restocked.' : sizesOf(product).length ? 'Select a size to see availability.' : Number(product.stock) <= 5 ? `Only ${Number(product.stock)} left` : 'In stock'}</p>
      ${sizeBlock}<div class="detail-actions"><label class="sr-only" for="detail-qty">Quantity</label><input id="detail-qty" class="qty-input" type="number" min="1" max="99" value="1">${outOfStock(product) ? '<button class="button" type="button" disabled>Out of stock</button>' : `<button class="button" type="button" data-detail-add="${safe(product.id)}">Add to cart</button>`}</div>
      <p class="small-note sample-note">Product photographs and details are illustrative until verified against the shop's actual stock.</p><a class="text-link" href="shop.html">← Continue shopping</a></div>`;
  }
  function cartPage() {
    const target = $('#cart-content'); if (!target) return;
    const items = cart(); const all = products();
    if (!items.length) { target.innerHTML = '<div class="empty-state"><span>♡</span><h2>Your cart is waiting for a little joy</h2><p>You have not added anything yet.</p><a class="button" href="shop.html">Explore the shop</a></div>'; return; }
    const rows = items.map((item, n) => { const product = all.find(p => String(p.id) === String(item.id)); if (!product) return ''; const k = safe(lineKey(item)); return `<article class="cart-row"><img src="${safe(product.image)}" alt="${safe(product.name)}"><div class="cart-product"><h3>${safe(product.name)}</h3>${item.size ? `<p class="cart-size">Size: ${safe(item.size)}</p>` : ''}${availableFor(product, item.size || '') <= 0 ? '<p class="cart-size is-out">Out of stock. Please remove this item.</p>' : ''}<p>${money(product.price)} each</p><button class="remove-link" type="button" data-remove="${k}">Remove</button></div><div class="cart-quantity"><label class="sr-only" for="qty-${n}">Quantity for ${safe(product.name)}</label><input id="qty-${n}" type="number" min="1" max="99" value="${Number(item.qty)}" data-qty="${k}"></div><strong class="cart-line-total">${money(product.price * item.qty)}</strong></article>`; }).join('');
    const subtotal = items.reduce((sum,item) => { const p = all.find(product => String(product.id) === String(item.id)); return sum + (p ? p.price * item.qty : 0); }, 0);
    target.innerHTML = `<div class="cart-list">${rows}</div><aside class="cart-summary"><h2>Order summary</h2><div class="summary-line"><span>Subtotal</span><strong>${money(subtotal)}</strong></div><div class="summary-line"><span>Delivery</span><span>Confirmed on WhatsApp</span></div><div class="summary-line summary-total"><span>Estimated total</span><strong>${money(subtotal)}</strong></div><p class="small-note">Delivery charges, availability and final total will be confirmed by the store.</p><a class="button button-full" href="checkout.html">Continue to checkout</a><a class="text-link" href="shop.html">Continue shopping</a></aside>`;
  }
  function checkoutPage() {
    const target = $('#checkout-items'); if (!target) return;
    const form = $('#checkout-form');
    const all = products();
    const lines = cart().map(i => ({size: i.size || '', p: all.find(x => String(x.id) === String(i.id)), qty: Math.max(1, Number(i.qty) || 1)})).filter(l => l.p);
    const total = lines.reduce((sum, l) => sum + l.p.price * l.qty, 0);
    if (!lines.length) { target.innerHTML = '<p>Your cart is empty. <a href="shop.html">Browse products</a>.</p>'; if (form) form.hidden = true; return; }
    target.innerHTML = lines.map(l => `<div class="checkout-item"><span>${safe(l.p.name)}${l.size ? ' (Size ' + safe(l.size) + ')' : ''} × ${l.qty}</span><strong>${money(l.p.price * l.qty)}</strong></div>`).join('') + `<div class="summary-line summary-total"><span>Subtotal</span><strong>${money(total)}</strong></div><p class="small-note">Delivery charge, if any, is confirmed by the shop before dispatch.</p>`;
    if (!form || form.dataset.ready) return; form.dataset.ready = '1';
    const c0 = getClient();
    if (c0) c0.auth.getSession().then(({data}) => { const u = data && data.session && data.session.user, note = $('#account-note'); if (!note) return;
      if (u) { note.innerHTML = `Signed in as <strong>${safe(u.email)}</strong>. This order will appear in <a href="orders.html">My Orders</a>.`; const md = u.user_metadata || {}; if (!form.elements.name.value && md.full_name) form.elements.name.value = md.full_name; if (!form.elements.phone.value && md.phone) form.elements.phone.value = md.phone; }
      else note.innerHTML = '<a href="login.html?next=checkout.html">Sign in or create an account</a> to see this order later in My Orders. You can also continue as a guest.'; });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const err = $('#checkout-error'), btn = form.querySelector('[type=submit]'), f = new FormData(form);
      const v = key => String(f.get(key) || '').trim();
      const phone = v('phone').replace(/[\s-]/g, '').replace(/^(\+91|91|0)(?=\d{10}$)/, '');
      const fail = text => { err.textContent = text; err.scrollIntoView({block: 'center'}); };
      err.textContent = '';
      if (v('name').length < 2) return fail('Please enter your full name.');
      if (!/^[6-9]\d{9}$/.test(phone)) return fail('Please enter a valid 10-digit mobile number.');
      if (v('address').length < 8) return fail('Please enter your full address (house, street, area).');
      if (v('city').length < 2) return fail('Please enter your city or town.');
      if (!/^[1-9]\d{5}$/.test(v('pin'))) return fail('Please enter a valid 6-digit PIN code.');
      if (!supabaseReady()) return fail('Online ordering is not active yet. Please message us on WhatsApp.');
      const choice = v('payment') || 'COD';
      const address = `${v('address')}, ${v('city')} - ${v('pin')}`;
      btn.disabled = true; btn.textContent = 'Placing your order…';
      try {
        const client = getClient(); const sess = (await client.auth.getSession()).data.session;
        const {data: orderNumber, error} = await client.rpc('create_public_order', {p_customer_name: v('name'), p_phone: phone, p_address: address, p_payment_method: choice, p_items: lines.map(l => ({product_id: String(l.p.id), quantity: l.qty, size: l.size}))});
        if (error) throw error;
        orderDone({orderNumber, name: v('name'), phone, address, choice, total, lines, loggedIn: !!sess});
      } catch (e) {
        console.error(e);
        const m = String(e.message || '');
        fail(/stock|no longer available|cart is empty|valid size/i.test(m) ? m : 'We could not place your order right now. Please try again, or message us on WhatsApp.');
        btn.disabled = false; btn.textContent = 'Place order';
      }
    });
  }
  function orderDone(o) {
    localStorage.removeItem(CART_KEY); updateCartCount();
    const itemText = o.lines.map(l => `• ${l.p.name}${l.size ? ' (Size ' + l.size + ')' : ''} × ${l.qty} = ${money(l.p.price * l.qty)}`).join('\n');
    const payText = {COD: 'Cash on Delivery', UPI: 'UPI', WhatsApp: 'To be discussed'}[o.choice];
    const msg = `Namaste ${CONFIG.storeName}! I placed order ${o.orderNumber}.\n\n${itemText}\n\nTotal: ${money(o.total)}\nPayment: ${payText}\nName: ${o.name}\nPhone: ${o.phone}\nAddress: ${o.address}\n\nPlease confirm availability and delivery.`;
    const wa = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(msg)}`;
    const upiLink = `upi://pay?pa=${encodeURIComponent(CONFIG.upiId)}&pn=${encodeURIComponent(CONFIG.upiPayeeName || CONFIG.upiName)}&am=${o.total.toFixed(2)}&cu=INR&tn=${encodeURIComponent(o.orderNumber)}`;
    const pay = o.choice === 'UPI'
      ? `<div class="upi-panel"><strong>Pay ${money(o.total)} by UPI</strong><p>UPI ID: <code>${safe(CONFIG.upiId)}</code></p><a class="button button-full upi-app-btn" href="${safe(upiLink)}">Open my UPI app to pay</a><img class="upi-qr" src="images/bharatpe-qr.jpg" alt="NANHI SI DUNIYA UPI QR code" onerror="this.hidden=true"><p class="small-note">Scan the QR with any UPI app, enter ${money(o.total)} and add ${safe(o.orderNumber)} as the note. After paying, send the payment screenshot to us on WhatsApp. The shop confirms your order only after checking the payment.</p></div>`
      : o.choice === 'COD' ? '<p>Please keep the cash ready for when your order is delivered.</p>' : '';
    const box = $('#checkout-layout'); box.classList.add('is-done');
    box.innerHTML = `<div class="checkout-card order-done"><p class="eyebrow">ORDER PLACED</p><h2>Thank you, ${safe(o.name)}!</h2><p>Your order number is <strong>${safe(o.orderNumber)}</strong> (total ${money(o.total)}). It is saved with the shop. Please keep this number.</p>${pay}<a class="button button-full" href="${safe(wa)}" target="_blank" rel="noopener">Send order details on WhatsApp</a><p class="small-note">Sending the message helps us confirm faster. Availability, delivery charge and the final amount are confirmed by the shop.</p>${o.loggedIn ? '<a class="text-link" href="orders.html">View this order in My Orders</a>' : '<a class="text-link" href="login.html?next=orders.html">Create an account to track future orders</a>'}<a class="text-link" href="shop.html">Continue shopping</a></div>`;
    window.scrollTo({top: 0, behavior: 'smooth'});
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
  let _client;
  const getClient = () => _client || (supabaseReady() ? (_client = window.supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey)) : null);
  async function accountPage() {
    const box = $('#account-box'); if (!box) return;
    const client = getClient(), msg = $('#auth-msg');
    if (!client) { msg.textContent = 'Customer accounts are not active yet.'; return; }
    const n = new URLSearchParams(location.search).get('next') || '';
    const next = /^[a-z-]+\.html$/.test(n) ? n : 'orders.html';
    const go = url => { window.__go = url; location.href = url; };
    const {data: {session}} = await client.auth.getSession();
    if (session) { box.innerHTML = `<div class="auth-card"><p>You are signed in as <strong>${safe(session.user.email)}</strong>.</p><a class="button" href="orders.html">View my orders</a> <button class="button button-ghost" id="logout-btn" type="button">Sign out</button></div>`; $('#logout-btn').onclick = async () => { await client.auth.signOut(); location.reload(); }; return; }
    const show = (ok, text) => { msg.className = ok ? 'form-ok' : 'form-error'; msg.textContent = text; };
    const friendly = e => { const t = String(e.message || ''); return /already registered/i.test(t) ? 'This email already has an account. Please sign in.' : /invalid login/i.test(t) ? 'Email or password is not correct.' : /not confirmed/i.test(t) ? 'Please confirm your email first, then sign in.' : /rate|too many/i.test(t) ? 'Too many attempts. Please wait a minute and try again.' : /password/i.test(t) ? t : 'Something went wrong. Please try again.'; };
    document.querySelectorAll('[data-auth-tab]').forEach(btn => btn.addEventListener('click', () => { document.querySelectorAll('[data-auth-tab]').forEach(b => b.classList.toggle('is-active', b === btn)); $('#signin-form').hidden = btn.dataset.authTab !== 'signin'; $('#signup-form').hidden = btn.dataset.authTab !== 'signup'; show(false, ''); }));
    $('#signin-form').addEventListener('submit', async e => {
      e.preventDefault(); const f = new FormData(e.target); show(false, '');
      const {error} = await client.auth.signInWithPassword({email: String(f.get('email')).trim(), password: String(f.get('password'))});
      if (error) return show(false, friendly(error)); go(next);
    });
    $('#signup-form').addEventListener('submit', async e => {
      e.preventDefault(); const f = new FormData(e.target); show(false, '');
      const name = String(f.get('name')).trim(), phone = String(f.get('phone')).replace(/\D/g, '').replace(/^91(?=\d{10}$)/, ''), email = String(f.get('email')).trim(), password = String(f.get('password'));
      if (name.length < 2) return show(false, 'Please enter your name.');
      if (!/^[6-9]\d{9}$/.test(phone)) return show(false, 'Please enter a valid 10-digit mobile number.');
      if (password.length < 8) return show(false, 'Password must be at least 8 characters.');
      const {data, error} = await client.auth.signUp({email, password, options: {data: {full_name: name, phone}}});
      if (error) return show(false, friendly(error));
      if (data.session) go(next); else show(true, 'Account created. Please check your email to confirm it, then sign in.');
    });
  }
  const orderCard = o => `<article class="order-card"><div class="order-top"><div><strong>${safe(o.order_number)}</strong><small>${new Date(o.created_at).toLocaleDateString('en-IN', {day: 'numeric', month: 'short', year: 'numeric'})}</small></div><span class="order-status status-${safe(String(o.status).toLowerCase())}">${safe(o.status)}</span></div><ul class="order-items">${(o.order_items || []).map(i => `<li><span>${safe(i.product_name)}${i.size ? ` (Size ${safe(i.size)})` : ''} × ${i.quantity}</span><span>${money(i.unit_price * i.quantity)}</span></li>`).join('')}</ul><div class="order-meta"><span>Total <strong>${money(o.total)}</strong></span><span>Payment: ${safe({COD: 'Cash on Delivery', UPI: 'UPI', WhatsApp: 'To be discussed'}[o.payment_method] || o.payment_method)}</span></div><p class="small-note">Delivery address: ${safe(o.address)}</p><a class="button button-ghost button-small" target="_blank" rel="noopener" href="https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent('Hello! I have a question about my order ' + o.order_number)}">Ask about this order</a></article>`;
  async function ordersPage() {
    const box = $('#orders-view'); if (!box) return;
    const client = getClient();
    if (!client) { box.innerHTML = '<p>Customer accounts are not active yet.</p>'; return; }
    const {data: {session}} = await client.auth.getSession();
    if (!session) { box.innerHTML = '<div class="empty-state"><span>♡</span><h3>Please sign in</h3><p>Sign in to see the orders you placed with your account.</p><a class="button" href="login.html?next=orders.html">Sign in or create account</a></div>'; return; }
    const {data, error} = await client.from('orders').select('*, order_items(*)').order('created_at', {ascending: false});
    if (error) { console.error(error); box.innerHTML = '<p class="form-error">We could not load your orders right now. Please try again in a moment.</p>'; return; }
    box.innerHTML = `<div class="orders-head"><p>Signed in as <strong>${safe(session.user.email)}</strong></p><button class="button button-ghost button-small" id="logout-btn" type="button">Sign out</button></div>` + (data.length ? data.map(orderCard).join('') : '<div class="empty-state"><span>♡</span><h3>No orders yet</h3><p>Orders you place while signed in will appear here.</p><a class="button" href="shop.html">Start shopping</a></div>');
    $('#logout-btn').onclick = async () => { await client.auth.signOut(); location.reload(); };
  }
  async function init() {
    await loadSharedProducts();
    header(); homePage(); productPage(); cartPage(); checkoutPage(); shopPage(); wishlistPage(); accountPage(); ordersPage(); adminPage();
    // Populate business contact links from js/config.js once the real details are supplied.
    $$('[data-whatsapp-link], .whatsapp-float').forEach(link => { link.href = validWhatsApp() ? `https://wa.me/${CONFIG.whatsapp}` : 'contact.html'; });
    $$('[data-phone-link]').forEach(link => { link.href = /^\+?[0-9 -]{8,18}$/.test(CONFIG.phone || '') && !String(CONFIG.phone).includes('X') ? `tel:${CONFIG.phone.replace(/[^0-9+]/g,'')}` : 'contact.html'; });
    const upiNode = $('#store-upi-id'); if (upiNode) upiNode.textContent = CONFIG.upiId || 'UPI ID to be configured';
    document.addEventListener('click', event => {
      const add = event.target.closest('[data-add]'); if (add) addToCart(add.dataset.add);
      const detailAdd = event.target.closest('[data-detail-add]'); if (detailAdd) { const qty = Math.max(1,Math.min(99,Number($('#detail-qty')?.value)||1)); const prod = products().find(x => String(x.id) === String(detailAdd.dataset.detailAdd)); const size = $('input[name=size]:checked')?.value || ''; if ((prod?.sizes || []).length && !size) { toast('Please choose a size first'); $('.size-picker')?.scrollIntoView({block:'center'}); return; } addToCart(detailAdd.dataset.detailAdd, size, qty); }
      const wish = event.target.closest('[data-wish]'); if (wish) { toggleWish(wish.dataset.wish); wish.classList.toggle('is-wished'); wish.textContent = wish.classList.contains('is-wished') ? '♥' : '♡'; }
      const remove = event.target.closest('[data-remove]'); if (remove) { saveCart(cart().filter(item => lineKey(item) !== remove.dataset.remove)); cartPage(); }
    });
    document.addEventListener('change', event => { const sz = event.target.closest('input[name=size]'); if (sz) { const prod = products().find(p => String(p.id) === String($('[data-detail-add]')?.dataset.detailAdd)); const box = $('#detail-qty'); if (prod && box) { const max = Math.max(1, availableFor(prod, sz.value)); box.max = max; box.value = Math.min(Number(box.value) || 1, max); } } });
    document.addEventListener('change', event => { const input = event.target.closest('[data-qty]'); if (!input) return; const id = String(input.dataset.qty); const qty = Math.max(1,Math.min(99,Number(input.value)||1)); const items = cart(); const item = items.find(entry => lineKey(entry) === id); if (item) { const prod = products().find(p => String(p.id) === String(item.id)); item.qty = Math.min(qty, Math.max(1, prod ? availableFor(prod, item.size || '') : 99)); } saveCart(items); cartPage(); });
  }
  document.addEventListener('DOMContentLoaded', init);
  window.NSD = {money, products, cart, addToCart, CONFIG};
})();
