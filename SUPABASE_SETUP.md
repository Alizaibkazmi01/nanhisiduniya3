# NANHI SI DUNIYA — Supabase setup (one-time)

This project remains plain HTML, CSS and vanilla JavaScript. Supabase provides the shared database, image storage and secure admin sign-in. Do not skip the SQL/RLS steps.

## 1. Create the Supabase project

1. Open https://supabase.com and sign in.
2. Create a new project named `nanhi-si-duniya`.
3. Choose a strong database password and save it somewhere private.
4. Wait until the project is ready.
5. Open **Project Settings → API** (or **Data API / API Keys**, depending on the dashboard version).
6. Copy the **Project URL** and the **publishable key** (or legacy `anon` key). These are the only Supabase values that belong in the public website. Never use a `service_role` or `secret` key in browser JavaScript.

## 2. Add the public connection values

Open `js/config.js` and replace:

- `YOUR_SUPABASE_PROJECT_URL` with your Project URL.
- `YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY` with your publishable/anon key.

Save the file. These two values are public browser configuration; security comes from the database policies in the SQL file, not from hiding the anon key.

## 3. Create the database and image bucket

1. In Supabase, open **SQL Editor → New query**.
2. Open `supabase/setup.sql` from this project and copy its entire contents.
3. Paste the SQL into the editor and click **Run**.
4. Confirm the query completes successfully. It creates the product, order and admin-role tables, security policies, the `product-images` bucket, and a secure guest-order function.

If you rerun the setup SQL after it has already succeeded, the table/policy statements are designed to be mostly repeatable. Review any SQL error rather than ignoring it.

## 4. Create the owner login

1. Open **Authentication → Users → Add user**.
2. Create the owner's email/password account. Use an email you control and a unique strong password.
3. Copy the user's **UUID** from the Users table.
4. Open **SQL Editor** and run this statement, replacing the UUID and display name:

```sql
insert into public.admin_profiles(user_id, role, display_name)
values ('PASTE-OWNER-UUID-HERE', 'owner', 'Shop Owner');
```

5. Open `https://nanhisiduniya.shop/admin.html` after the updated site is deployed and sign in with that email/password.

## 5. Create the manager login

Repeat Authentication → Users → Add user with the family member's own email and a separate password. Copy their UUID and run:

```sql
insert into public.admin_profiles(user_id, role, display_name)
values ('PASTE-MANAGER-UUID-HERE', 'manager', 'Store Manager');
```

The manager can manage products and orders. Only the owner should be allowed to add or change administrator roles. Do not share the owner's password.

## 6. Upload products

1. Sign in at `/admin.html`.
2. Select **Add product**.
3. Enter the product name, category, selling price, optional old price, stock and description.
4. Choose a JPG, PNG or WebP photo (maximum 5 MB).
5. Leave **Publish this product** checked to show it in the public shop.
6. Click **Save product**. The photo is uploaded to Supabase Storage and the product record is saved to the shared database.

Edit or delete existing items from the catalogue table. Changes become visible to shoppers after they refresh the storefront.

## 7. Orders and payment notes

Customer checkout creates a real order record through the database function. The dashboard lists those orders and lets an admin update the status. The checkout also opens a WhatsApp message to **+91 97604 85886**.

UPI QR display: copy the actual BharatPe QR image into this project's `images` folder and name it exactly `bharatpe-qr.jpg`, then deploy that file. The page displays that image. A QR scan is not automatic payment verification: the shop must check its BharatPe transaction before marking an order as paid/confirmed. Do not claim that payment is verified merely because the customer submitted the order.

## 8. Deploy the updated site

Upload/commit the complete contents of the `nanhi-si-duniya` folder to the root of the existing GitHub repository (the folder containing `index.html`, `css`, `js` and `images`). Push to `main`. GitHub Pages will publish the updated admin and storefront files. Keep the current custom-domain DNS records unchanged.

## Important security and scope notes

- `admin.html` is not secure merely because its URL is hard to guess. Supabase email/password authentication and the `admin_profiles` role table protect the data operations.
- Never add the Supabase service-role/secret key to `js/config.js`, GitHub, or any browser file.
- The public checkout stores customer name, phone and address in the private orders table. Only authenticated admins can read orders through the dashboard.
- Customer order lookup by phone is intentionally not exposed publicly because it could reveal another person's personal information. At present, the customer receives an order reference and WhatsApp confirmation; a secure customer login/OTP tracking flow is a separate feature.
- The public UPI QR is a payment instruction, not a payment gateway. For automated payment confirmation, integrate a supported payment provider and its server-side webhook.
- Before taking real orders, test with one low-value/test product and verify that the product appears on the public shop and the test order appears in the dashboard.
