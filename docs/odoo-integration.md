# Odoo 17 session and invoice integration

The app requires both `EXPO_PUBLIC_ODOO_URL` and `EXPO_PUBLIC_ODOO_DATABASE`.
Copy `.env.example` to `.env.local` for development and restart
Expo. Configure the same public values in the EAS build environment for cloud
builds. The URL must use HTTPS except for a local development server. These
values identify the Odoo server and database; they are not credentials.

## Session authentication

The login screen authenticates through `POST /web/session/authenticate`.
Successful login stores only the session metadata (`uid`, username, name,
company ID, and a session ID when the native response exposes it) in
`expo-secure-store`. The user's password is used only for the authentication
request and is never retained. At startup, the app calls
`/web/session/get_session_info`; invalid or expired sessions are cleared and
the user is returned to login. Logout calls `/web/session/destroy` on a
best-effort basis and always clears local session metadata.

`expo-secure-store` is available on Android and iOS, not web. On web, the app
does not write session data to browser storage. It relies on Odoo's
server-issued HttpOnly session cookie, sent using credentialed requests, and
validates that cookie again after reload. A cross-origin web deployment must
allow credentialed requests from the app origin.

## Live customer and product catalogs

After session restore or login, the app loads the customer and product catalogs
with the authenticated web session. `services/odoo/catalog.ts` uses
`search_read` on `res.partner` with `customer_rank > 0` and on `product.product`
with `sale_ok = true` and `active = true`. It requests only the catalog fields
used by the app and maps Odoo record IDs directly to each item's `odooId`.
Catalog failures remain visible with a retry action; an expired session clears
local session state and returns the user to login.

The customer detail screen shows live partner/contact and balance data.
Invoice-level customer history, invoice history, and cash totals are not
implemented yet and are shown as unavailable rather than filled with sample
records. The app contains no runtime customer or product fixtures.

## Invoice flow and current data boundary

Invoice calls use the authenticated Odoo web-session endpoints and the exact
mapped `account.move` fields: `move_type`, `partner_id`, `invoice_date`, and
`invoice_line_ids`; each line contains `product_id`, `quantity`, and
`price_unit`. Odoo computes taxes and other automatic fields. The app checks
the created invoice, calls `action_post`, and verifies that the move is posted.
A failed post can be retried against the saved Odoo move ID without creating a
second invoice. If invoice creation times out or loses its response, the app
does not retry automatically; verify in Odoo first to avoid duplicates.

Invoice submission uses the selected customer's and products' Odoo IDs from
the live catalogs. Customer payment registration, invoice-history sync, cash
totals, printing, and PDF/report delivery are not implemented in this
integration.

Direct client access to Odoo is intended for a controlled deployment with
least-privilege Odoo users and appropriate server-side access controls. A
mobile application cannot make an authenticated session inaccessible to a
device owner or a compromised device. Review Odoo permissions and deployment
requirements before commercial rollout.
