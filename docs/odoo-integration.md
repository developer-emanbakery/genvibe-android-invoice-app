# Odoo 17 invoice integration

The app stays in demo mode unless both `EXPO_PUBLIC_ODOO_URL` and
`EXPO_PUBLIC_ODOO_DATABASE` are configured. Copy `.env.example` to `.env`,
replace the values, and restart Expo. The URL must use HTTPS except for a local
development server. These values are public configuration, not secrets.

With Odoo configured, the login screen authenticates against Odoo. The username
and password (an Odoo API key can be used as the password) are held in memory
only and cleared on sign-out. Do not put an Odoo password, API key, or service
credential in an `EXPO_PUBLIC_` variable or source file.

Before creating an invoice, assign each customer a numeric `odooId` (Odoo
`res.partner` ID) and each product a numeric `odooId` (Odoo `product.product`
ID) in the integration data source. The current mock records intentionally do
not contain real Odoo IDs, so a live invoice fails with a visible mapping error
until real IDs are supplied. Never substitute made-up IDs.

The invoice request creates an `account.move` with only `move_type`,
`partner_id`, `invoice_date`, and `invoice_line_ids`. Each invoice line contains
only `product_id`, `quantity`, and `price_unit`. Odoo computes taxes and other
automatic fields. After create, the client checks the move state, calls
`action_post`, and verifies that the move is posted. A failed post can be
retried against its saved move ID without creating a duplicate invoice. If the
create request times out or loses its response, the app does not automatically
retry; verify in Odoo first to avoid duplicates.

This client-side JSON-RPC integration is suitable for controlled evaluation
with a dedicated, minimally privileged Odoo user. Mobile app binaries cannot
keep Odoo credentials secret from a determined device owner. For production
deployment with broader access, put Odoo credentials and JSON-RPC calls behind
an authenticated server-side gateway, and have the app authenticate to that
gateway instead. This integration creates and posts invoices only; payment
registration is not performed.
