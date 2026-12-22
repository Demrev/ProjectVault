# ProjectVault

ig unzip and zip file tas ig butang an tanan na source code ini na location local disk, xampp, htdocs, tapos dida ig butang 

Responsive school equipment borrowing workspace built with React, React Native for Web, and Vite, with a PHP 8 / MySQL API for XAMPP. The shell uses React Native primitives; browser forms and tables use semantic HTML. This is a web application, not a packaged Android/iOS app.

## Run

1. In this directory run `npm install`, then `npm run dev`. Open the URL printed by Vite.
2. For XAMPP hosting run `npm run build`, start Apache, and open `http://localhost/ProjectVault/dist/`.

Sign in to load your database workspace. The optional demo route uses sample records; its changes last only for the current page session. The overview reports loan counts by pickup month, upcoming returns, requests and equipment availability.

## Connect MySQL

1. Start Apache and MySQL in XAMPP. Import `database/schema.sql` in phpMyAdmin.
2. Copy `api/config.example.php` to `api/config.local.php` and set database credentials.
3. Generate an encryption key with `C:/xampp/php/php.exe -r "echo bin2hex(random_bytes(32));"` and insert it into `encryption_key`. Keep this key private and backed up; replacing it prevents existing customer names from being decrypted.
4. Run `C:/xampp/php/php.exe api/create-admin.php` to create an administrator.
5. Open `http://localhost/ProjectVault/dist/#/login/admin` and sign in with the administrator account. New equipment and loans persist in MySQL. A fresh database starts empty.

## Navigation and account management

On existing installations run `php api/migrate-workspace.php` after the school migration. Fresh installations include these tables in the schema.

Administrators can open **Management > Users** or **More > Users** on mobile. Choose **Add user** to create a Student / Faculty or Administrator account. Select an existing user to update details, reset a password, change roles, or suspend and restore access. Saving changes revokes the other account's sessions. Resolve open loans and pending requests before changing roles. Use **Settings** to edit your own profile with your current password. The **Borrowers** directory lists active borrowers for issuing loans.

**Categories** manages category rules. **Returns** records inspections and sends damaged equipment to **Maintenance**. **Reservations** shows approved future pickups. **Activity logs** lists the latest 100 successful changes recorded through the app since installation. The borrower menu includes reservation and return lists, in-app notifications from requests and loans, current guidelines, and profile settings. Run `php scripts/test-workspace.php` for temporary account and access checks.

## School inventory and lending

To publish one available unit per template to both live dashboards, run `php api/import-school.php` after setting up the school inventory fields. This creates real, requestable assets. Rerunning skips matching asset tags and preserves existing photos, condition and service status. A conflicting tag or name cancels the import. The borrower overview shows four items. **Browse equipment** opens the full catalog.

Existing installations should run `php api/migrate-school.php` once after the roles and requests migrations. The migration adds asset metadata and supervisor fields and retains existing records. Fresh installations include those fields.

Open **Equipment > Add equipment** and choose a category and template, or enter a custom name. Register each unit separately. Each asset has a unique tag appended to its name so earlier name-based records stay linked. Use the equipment menu to edit condition, storage, brand, model, serial number and service status. Borrowed and Reserved reflect active and future loans. Damaged, Lost, Pending inspection and Under maintenance block new lending. Open `http://localhost/ProjectVault/dist/#/demo` to explore all 86 examples without changing school stock.

The 14 categories in `database/school.json` share defaults between React and PHP. Each entry lists a tag prefix, maximum days, review policy and suggested equipment. Sports, art and office equipment allow one day, event equipment two, and computers, audio, cameras, presentation, networking and instruments three. Books allow 7 to 14 days. Science, robotics and tools must return the same day. Staff record the supervising faculty member when issuing or approving these items. Same-day loans reserve the entire date. Standard and admin requests both go through staff review. Students and faculty share the existing borrower account type. Older categories keep staff-selected dates. New equipment defaults to free borrowing. Historical amounts remain in the database.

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

Customers can browse equipment photos, categories, descriptions, borrowing limits, and availability on **Overview** or **Browse equipment**. Select **Request loan**, enter pickup and return dates, optionally add project notes, and send the request. **My requests** shows Pending, Approved, and Declined requests and any message from the team. Pending requests do not reserve equipment.

Administrators see pending requests on Overview and all requests in the **Requests** sidebar page. Approving rechecks inventory and date availability, then atomically creates one linked loan without a fee. Declining records the decision without creating a rental. A reviewed request cannot be approved again. Customers automatically see approved rentals in **My loans** and their summaries; all requests and bookings refresh every 10 seconds. Booked date ranges in the catalog do not expose other customers' names or rental records.

For an existing installation, run `C:/xampp/php/php.exe api/migrate-requests.php` once (safe to rerun). This workspace's database has already been upgraded. Fresh installations include the table in `database/schema.sql`. Equipment with request history cannot be deleted. Run `C:/xampp/php/php.exe scripts/test-rental-requests.php` for end-to-end request, approval, decline, school policy, conflict, and ownership checks using temporary accounts and equipment.

The customer dashboard includes live rental counts, total loans, a pickup/return spotlight, a schedule, searchable rental history, status filters, and booking details with a downloadable calendar event. Totals come only from that customer's records. Overdue and upcoming statuses are derived from rental dates using the Asia/Shanghai calendar. New customers see an empty state until their first booking is linked. Run `node scripts/test-customer-rentals.mjs` to check date and status behavior.

Run `C:/xampp/php/php.exe scripts/test-auth.php` for local role and rental-isolation checks. It creates temporary test accounts and bookings, then removes them in a `finally` block.

## Security and scope

The login and registration pages include an expandable explanation of encryption, authentication, and authorization. Customer and administrator sign-in use distinct portals; registration creates only customer accounts. Password fields support visibility controls and Caps Lock feedback, and registration checks password confirmation and the server's 72-byte password limit before submission.

Authenticated encryption (AE) combines confidentiality with an integrity check on encrypted data. It does not replace user authentication or authorization. ProjectVault uses AES-256-GCM for customer names saved on rental records, password hashing for sign-in, and server-side role and ownership checks for permissions. Account names, email addresses, and other database fields are not encrypted by this field-encryption helper. See the [NIST authenticated encryption definition](https://csrc.nist.gov/glossary/term/authenticated_encryption).

Run `C:/xampp/php/php.exe scripts/test-authenticated-encryption.php` to check round trips, random nonces, rejection of modified ciphertext/tags/nonces, wrong keys, malformed payloads, and compatibility with existing encrypted rental names. This check uses an in-memory random key and does not modify the database. Run `npm run test:auth-ui` with the Vite development server on port 5180 to check portal navigation, password controls, registration validation, API errors, and the mobile security explanation. Screenshots are saved in `artifacts/auth/`.

- Password hashing: Argon2id, with bcrypt fallback if PHP lacks Argon2id. Hashing is one-way protection, not reversible encryption.
- Sensitive customer names: AES-256-GCM authenticated encryption with random nonces and a server-side key.
- Prepared PDO queries, HttpOnly SameSite session cookies, authenticated API access, and server-side price / booking validation.
- Use HTTPS for a deployed installation. Configure Apache to deny web access to `/database/`, configuration files, and project source; serve only the build and API. The bundled `.htaccess` files protect configuration and SQL files when Apache permits overrides.
- Before public production use, add login throttling, password reset, audit logs, granular roles, and operational backups. This starter supports rental creation, customer assignment, inspection, and marking returns. Customer records use registered accounts. Workspace settings are session-only. The Reports view exports rental CSV and summarizes the loaded records.

`npm run build` verifies the frontend production bundle. PHP files can be checked with `C:/xampp/php/php.exe -l api/index.php`.

## Desktop and mobile layouts

Both dashboards use a forest-green desktop sidebar, clearer summary cards, and a focus strip linking to pending requests and due returns. Administrator summary cards open the matching equipment or rental view. Rental records can be searched by customer, equipment, or ID and filtered by All loans, Active, Upcoming, Needs return, or Returned; clearing filters restores the full list. The overview previews up to four equipment items and three rental records. Rental totals and CSV exports reflect the selected filters. Both roles can open More on phones for secondary destinations and logout. The customer overview previews three rentals, includes direct catalog access, and lets customers open their active, upcoming, completed, or due rentals from the summary controls. Full records remain available through the navigation and view-all links.

The sign-in and registration pages, both dashboards, inventory, customer directory, requests, rental history, reports, and shared dialogs adapt to phone, tablet, and desktop widths. Phones use labeled bottom navigation, single-column equipment cards on narrow screens, rental cards instead of the administrator's wide table, larger touch controls, and scrollable dialogs sized to the available viewport. Desktop retains the sidebar and wider grids. Form inputs use readable sizes that avoid automatic input zoom on phones.

To rerun browser layout checks, start `npm run dev -- --host 127.0.0.1 --port 5180 --strictPort`, then run `npm run test:responsive` in another terminal. The checks use Playwright with the locally installed Chrome on Windows, mocked API records, and seven viewports from 320×568 through 1920×1080, including landscape. They do not change MySQL records. Set `CHROME_PATH` for a different Chrome executable or `RESPONSIVE_BASE_URL` for a different local server. Screenshots and the JSON result report are written under the ignored `artifacts/responsive/` directory. Validation checks document overflow, dialog bounds, page navigation, and runtime errors; it is not a guarantee for every browser or physical device.

## Manual rental payments

On an existing installation run **php api/migrate-payments.php** after the workspace migration. The demo and school import use the suggested daily PHP rates in `database/school-rates.json`. Repeating the import preserves existing prices. To change a live rate, select **Equipment > asset menu > Paid rental**, set a PHP daily rate and save. The charge is the number of days from pickup to return, with a minimum of one day. The price saved at request time is retained on approval. Historical amounts do not create new debts.

Use **Payments > Payment instructions** to enter school-approved destinations for GCash, Maya or bank transfer. Leave unused channels blank. Borrowers transfer externally and submit a reference and image under **My payments** after approval. Staff should match proof to the actual deposit before verifying it. Rejected submissions can be retried. Staff record cash only after receiving the full amount.

Verified payments appear in **Transactions**, **Payment history** and monthly **Revenue reports**. Receipts download as text files. Proof images are stored in MySQL and served to administrators only. Include them in your backup and retention planning. Run **node scripts/test-payments.mjs** for tests against a temporary database with Apache serving the production build.

## Equipment photos and Philippine pesos

The dashboard and CSV show duration and loan counts.

In **Add equipment**, select **Upload equipment image** to choose and preview a photo. To replace an existing photo, open the equipment card's details using the top-right button, choose a replacement, and select **Save replacement image**. Images persist under `uploads/` and their URLs are stored in MySQL. Only administrators can upload or replace equipment images.

Accepted files are JPEG, PNG, or WebP up to 5 MB and 40 megapixels. The server inspects the file contents rather than trusting its filename. PHP's configured upload limits may be lower; to support the full 5 MB limit, set `upload_max_filesize=5M` and `post_max_size=8M` in XAMPP's PHP configuration and restart Apache. Back up `uploads/` with the database. Old replacement images are retained on disk. Demo photo changes last only in the current page session.

Equipment cards include a trash button with a confirmation dialog. Only administrators can delete equipment. Items marked as rented or associated with rental or request history cannot be deleted. Uploaded photos are retained on disk. Run `C:/xampp/php/php.exe scripts/test-delete-equipment.php` for permission, history-protection, and deletion checks using temporary fixtures.

Run `node scripts/test-currency.mjs` for peso formatting checks. The authentication integration checks also cover image upload, replacement, and role restrictions.

## Maya Checkout Sandbox

Run **php api/migrate-payments.php** again when upgrading an older payments installation. Enable PHP cURL with a trusted CA bundle. PHP reads MAYA_BASE_URL, MAYA_PUBLIC_KEY and MAYA_SECRET_KEY from the project root .env file. Only https://pg-sandbox.paymaya.com is allowed. Use a matching sandbox key pair. Keep .env out of Git and deny HTTP access to it on every deployment. Environment overrides should provide both keys together. For hosts other than localhost or 127.0.0.1, set MAYA_SANDBOX_RETURN_URL to the trusted HTTPS app URL ending in /ProjectVault/dist/ without a query or fragment.

Open **My payments**, choose **Pay** for an approved paid rental and select **Pay with Maya (sandbox)**. Use only [Maya test cards or wallet details](https://developers.maya.ph/reference/about-maya-checkout). The demo sends the rental amount and a random reference. It does not send the borrower's name or contact details. Checkout uses the sandbox only.

The server [retrieves payment details](https://developers.maya.ph/reference/getpaymentviapaymentid-1) with the secret key on return. It checks the stored checkout ID, reference, currency, amount and paid flag. Public-key-only configurations fall back to the status endpoint. If the tab closes or the result is pending, use **Check status** under Maya Sandbox. Pay resumes an existing pending checkout. On return, ProjectVault shows a confirmation screen and retries pending checks twice. A successful test removes the rental from the customer's demo outstanding list and creates a downloadable test receipt. Admin balances and real revenue are unchanged.

### Maya sandbox webhooks on localhost

1. Use your own sandbox account in [Maya Manager](https://manager-sandbox.paymaya.com/). Configure the dedicated MAYA_PUBLIC_KEY and MAYA_SECRET_KEY in .env for Apache and the listener. Restart Apache and create a new checkout after changing keys. Leave the shared test account's callbacks alone.
2. Install development dependencies with **npm install**. PHP CLI needs cURL and PDO MySQL. Set NGROK_AUTHTOKEN in the listener environment only. Keep tokens outside the repository.
3. Run **npm run maya:tunnel** and leave it running. Only the webhook path is forwarded. The ngrok edge must support IP restrictions for Maya's two sandbox addresses. For local testing without an external connection use **npm run maya:tunnel -- --local**.
4. In Maya Manager register the printed HTTPS URL including /maya-webhook for PAYMENT_SUCCESS, PAYMENT_FAILED, PAYMENT_CANCELLED and PAYMENT_EXPIRED. Update the registrations if the address changes. Remove temporary registrations before releasing a temporary URL. See [Maya's callback guide](https://developers.maya.ph/reference/configuring-your-webhook-for-maya-checkout).
5. Complete a test checkout with sandbox credentials and check the Maya Sandbox section in admin Transactions. The listener requests a retry if the server cannot confirm a final status. Duplicate deliveries after confirmation are acknowledged without another update.

For a direct HTTPS deployment without a proxy the receiver is **/ProjectVault/api/maya-webhook.php**. It checks REMOTE_ADDR against Maya's sandbox addresses and ignores forwarded IP headers. Keep the full XAMPP server private.

Set TEST_MAYA_SANDBOX=1 before running **node scripts/test-payments.mjs** to include an external sandbox checkout with a synthetic rental, a pending-status check and a mobile redirect test. This test does not submit card details.
