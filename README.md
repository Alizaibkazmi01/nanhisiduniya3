# NANHI SI DUNIYA — Static storefront + Supabase admin

This is a static website built with HTML, CSS and vanilla JavaScript. It uses Supabase for shared products, product image storage, admin authentication and customer orders.

## Start here

1. Read `SUPABASE_SETUP.md` and complete the one-time Supabase setup.
2. Set the Project URL and publishable/anon key in `js/config.js`.
3. Deploy the full folder to the root of the GitHub Pages repository.
4. Open `/admin.html` and sign in using the owner account created in Supabase.

## Files

- `admin.html` — protected admin sign-in and dashboard
- `js/admin.js`, `css/admin.css` — catalogue and order management
- `supabase/setup.sql` — database schema, RLS policies, storage bucket and secure checkout function
- `js/main.js` — storefront catalogue sync and order creation
- `js/config.js` — public store contact and Supabase browser configuration

No framework, npm, build command or GitHub CLI is required. Use the existing static hosting setup.
