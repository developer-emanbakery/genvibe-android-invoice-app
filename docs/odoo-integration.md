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

## Invoice flow and current data boundary

Invoice calls use the authenticated Odoo web-session endpoints and the exact
mapped `account.move` fields: `move_type`, `partner_id`, `invoice_date`, and
`invoice_line_ids`; each line contains `product_id`, `quantity`, and
`price_unit`. Odoo computes taxes and other automatic fields. The app checks
the created invoice, calls `action_post`, and verifies that the move is posted.
A failed post can be retried against the saved Odoo move ID without creating a
second invoice. If invoice creation times out or loses its response, the app
does not retry automatically; verify in Odoo first to avoid duplicates.

Customer, product, invoice-history, and cash screens currently read
transitional fixtures through `data/repository.ts`. Those records are clearly
identified as sample data and do not contain real Odoo IDs. Invoice submission
is disabled until customer and product synchronization supplies valid IDs.
Customer payment registration, printing, and PDF/report delivery are not
implemented in this integration.

Direct client access to Odoo is intended for a controlled deployment with
least-privilege Odoo users and appropriate server-side access controls. A
mobile application cannot make an authenticated session inaccessible to a
device owner or a compromised device. Review Odoo permissions and deployment
requirements before commercial rollout.
