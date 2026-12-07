# NANHI SI DUNIYA — static storefront

This project uses plain HTML, CSS and vanilla JavaScript. There is no build step, npm, React or framework.

## Preview on your computer
1. Extract `nanhi-si-duniya-website.zip`.
2. Open the `nanhi-si-duniya` folder.
3. Double-click `index.html` to open the homepage in Chrome, Edge or Firefox.
4. Try Shop → Add to cart → Cart → Checkout. The cart is saved in this browser using localStorage.

## Before publishing — required setup
1. Open `js/config.js`.
2. Replace `91XXXXXXXXXX` with your WhatsApp number (country code + number, digits only; no `+` or spaces).
3. Replace `+91-XXXXXXXXXX` with your public phone number.
4. Replace `YOUR-UPI-ID@BANK` with the verified merchant UPI ID only after confirming it with your bank/payment provider.
5. Replace placeholder SVGs in `images/` with actual product photos and update the paths in `js/products.js`.
6. Verify every product name, price, description, stock, size/variant and category in `js/products.js`.
7. Confirm shipping, COD, returns, cancellation, privacy and business policies before taking live orders.

## Edit products
Edit the `window.PRODUCTS` array in `js/products.js`. Prices are whole INR rupees. Keep each product `id` unique. Images should be placed in `images/` and referenced with a relative path, for example `images/my-baby-dress.jpg`.

## Static-hosting limitations — read before launch
- Cart and wishlist use browser localStorage. They are stored on the current device/browser only.
- Checkout opens WhatsApp with a prepared order request. It does not automatically create/confirm an order or charge a customer.
- UPI information and QR are placeholders. This project does not process online payments.
- `admin.html` is a local-only catalogue editor preview. It is not a secure login, and edits are saved only in that browser. They do not update the public catalogue for other visitors.
- Real owner/manager accounts, protected permissions, shared product editing, image uploads, stock/order management and customer accounts require a secure backend/database and authentication. Do not publish the local admin preview as a real secure admin system.
- Sample products and illustrations are placeholders, not confirmed stock or customer reviews.

## Pages included
Home, Shop, Product details, Cart, Checkout, About, Contact, Offers, FAQs, Shipping & Returns, Reviews, Customer Login information, My Orders information, Order Tracking information, Wishlist and Admin preview.
