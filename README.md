# ProjectVault

ig unzip and zip file tas ig butang an tanan na source code ini na location local disk, xampp, htdocs, tapos dida ig butang 

Responsive equipment rental workspace built with React, React Native for Web, and Vite, with a PHP 8 / MySQL API for XAMPP. The shell uses React Native primitives; browser forms and tables use semantic HTML. This is a web application, not a packaged Android/iOS app.

## Run

1. In this directory run `npm install`, then `npm run dev`. Open the URL printed by Vite.
2. For XAMPP hosting run `npm run build`, start Apache, and open `http://localhost/ProjectVault/dist/`.

Sign in to load your database workspace. The optional demo route uses sample records; its changes last only for the current page session. The administrator overview uses loaded rental and equipment records for summary counts, a six-month booking-value chart, and inventory availability. Booked value represents rental totals grouped by pickup month, not received payments.

## Connect MySQL

1. Start Apache and MySQL in XAMPP. Import `database/schema.sql` in phpMyAdmin.
2. Copy `api/config.example.php` to `api/config.local.php` and set database credentials.
3. Generate an encryption key with `C:/xampp/php/php.exe -r "echo bin2hex(random_bytes(32));"` and insert it into `encryption_key`. Keep this key private and backed up; replacing it prevents existing customer names from being decrypted.
4. Run `C:/xampp/php/php.exe api/create-admin.php` to create an administrator.
5. Open `http://localhost/ProjectVault/dist/#/login/admin` and sign in with the administrator account. New equipment and rentals then persist in MySQL. The database begins with one sample equipment item; add the rest through the UI.

## Separate administrator and customer access

- Admin login: `http://localhost/ProjectVault/dist/#/login/admin`
- Customer login (default landing page): `http://localhost/ProjectVault/dist/#/login/customer`
- Customer registration: `http://localhost/ProjectVault/dist/#/register/customer`
- Demo workspace: `http://localhost/ProjectVault/dist/#/demo` (sample records only).

For an existing database, run `C:/xampp/php/php.exe api/migrate-roles.php` once before signing in. This migration is safe to rerun and retains existing accounts as administrators. Fresh databases created from `database/schema.sql` already include the role fields.

Customers can select **Create an account** on customer sign-in or open the registration link directly. Registration requires a full name, unique valid email, password of 12–72 bytes, and matching password confirmation. Passwords are hashed on the server. Successful registration signs the customer in automatically. Registration always creates a customer account; administrator roles cannot be requested. You can also create customer accounts with `C:/xampp/php/php.exe api/create-customer.php`. Customers see only their account's rentals and cannot access administrator endpoints. The administrator and customer sign-in forms each reject the other account role.

When creating a rental as an administrator, select the **Customer portal account** to link it to that customer. A walk-in rental has no customer portal access. The administrator **Customers** page lists all registered customers, including accounts with no bookings; **Create rental** preselects their account. Existing rentals remain unlinked to avoid exposing records based only on matching names. Open a rental's details and use **Link account** to assign a verified customer. Reassigning a rental removes it from the previous customer's view.

Both dashboards refresh from the shared MySQL database every 10 seconds while visible and immediately when the tab regains focus. New registrations appear in the admin directory; linked bookings appear in the customer's history, summaries, and schedule. **Mark as returned** in admin rental details updates the customer's booking and completed-rental count. Customers cannot change rental ownership or return statuses. Polling requires Apache and MySQL to remain running. For simultaneous admin/customer testing, use separate browser profiles or a private window, since tabs in the same browser share one sign-in session.

## Customer rental requests

Customers can browse equipment photos, categories, descriptions, peso rates, and availability on **Overview** or **Browse equipment**. Select **Request rental**, enter pickup and return dates, optionally add project notes, and send the request. **My requests** shows Pending, Approved, and Declined requests and any message from the team. Pending requests do not reserve equipment.

Administrators see pending requests on Overview and all requests in the **Requests** sidebar page. Approving rechecks inventory and date availability, then atomically creates one linked rental at the quoted price. Declining records the decision without creating a rental. A reviewed request cannot be approved again. Customers automatically see approved rentals in **My rentals** and their summaries; all requests and bookings refresh every 10 seconds. Booked date ranges in the catalog do not expose other customers' names or rental records.

For an existing installation, run `C:/xampp/php/php.exe api/migrate-requests.php` once (safe to rerun). This workspace's database has already been upgraded. Fresh installations include the table in `database/schema.sql`. Equipment with request history cannot be deleted. Run `C:/xampp/php/php.exe scripts/test-rental-requests.php` for end-to-end request, approval, decline, quoted-price, conflict, and ownership checks using temporary accounts and equipment.

The customer dashboard includes live rental counts, total booked value, a pickup/return spotlight, a schedule, searchable rental history, status filters, and booking details with a downloadable calendar event. Totals come only from that customer's records; booked value does not indicate payment received. Overdue and upcoming statuses are derived from rental dates using the Asia/Shanghai calendar. New customers see an empty state until their first booking is linked. Run `node scripts/test-customer-rentals.mjs` to check date and status behavior.

Run `C:/xampp/php/php.exe scripts/test-auth.php` for local role and rental-isolation checks. It creates temporary test accounts and bookings, then removes them in a `finally` block.

## Security and scope

- Password hashing: Argon2id, with bcrypt fallback if PHP lacks Argon2id. Hashing is one-way protection, not reversible encryption.
- Sensitive customer names: AES-256-GCM authenticated encryption with random nonces and a server-side key.
- Prepared PDO queries, HttpOnly SameSite session cookies, authenticated API access, and server-side price / booking validation.
- Use HTTPS for a deployed installation. Configure Apache to deny web access to `/database/`, configuration files, and project source; serve only the build and API. The bundled `.htaccess` files protect configuration and SQL files when Apache permits overrides.
- Before public production use, add login throttling, password reset, audit logs, granular roles, and operational backups. This starter supports rental creation, customer assignment, inspection, and marking returns; payment workflows are not implemented. Customer records use registered accounts. Workspace settings are session-only. The Reports view exports rental CSV and summarizes the loaded records.

`npm run build` verifies the frontend production bundle. PHP files can be checked with `C:/xampp/php/php.exe -l api/index.php`.

## Desktop and mobile layouts

The sign-in and registration pages, both dashboards, inventory, customer directory, requests, rental history, reports, and shared dialogs adapt to phone, tablet, and desktop widths. Phones use labeled bottom navigation, single-column equipment cards on narrow screens, rental cards instead of the administrator's wide table, larger touch controls, and scrollable dialogs sized to the available viewport. Desktop retains the sidebar and wider grids. Form inputs use readable sizes that avoid automatic input zoom on phones.

To rerun browser layout checks, start `npm run dev -- --host 127.0.0.1 --port 5180 --strictPort`, then run `npm run test:responsive` in another terminal. The checks use Playwright with the locally installed Chrome on Windows, mocked API records, and seven viewports from 320×568 through 1920×1080, including landscape. They do not change MySQL records. Set `CHROME_PATH` for a different Chrome executable or `RESPONSIVE_BASE_URL` for a different local server. Screenshots and the JSON result report are written under the ignored `artifacts/responsive/` directory. Validation checks document overflow, dialog bounds, page navigation, and runtime errors; it is not a guarantee for every browser or physical device.

## Equipment photos and Philippine pesos

All displayed rates, rental totals, charts, and customer summaries use Philippine pesos (PHP / ₱). Rental CSV exports label totals as `Total (PHP)`. Existing numeric prices retain their values and are now treated as PHP; no exchange-rate conversion is performed.

In **Add equipment**, select **Upload equipment image** to choose and preview a photo. To replace an existing photo, open the equipment card's details using the top-right button, choose a replacement, and select **Save replacement image**. Images persist under `uploads/` and their URLs are stored in MySQL. Only administrators can upload or replace equipment images.

Accepted files are JPEG, PNG, or WebP up to 5 MB and 40 megapixels. The server inspects the file contents rather than trusting its filename. PHP's configured upload limits may be lower; to support the full 5 MB limit, set `upload_max_filesize=5M` and `post_max_size=8M` in XAMPP's PHP configuration and restart Apache. Back up `uploads/` with the database. Old replacement images are retained on disk. Demo photo changes last only in the current page session.

Equipment cards include a trash button with a confirmation dialog. Only administrators can delete equipment. Items marked as rented or associated with rental or request history cannot be deleted. Uploaded photos are retained on disk. Run `C:/xampp/php/php.exe scripts/test-delete-equipment.php` for permission, history-protection, and deletion checks using temporary fixtures.

Run `node scripts/test-currency.mjs` for peso formatting checks. The authentication integration checks also cover image upload, replacement, and role restrictions.
