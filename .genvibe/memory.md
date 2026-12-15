<!-- genvibe-memory covers:5KM9zaR0tMf4N5GH -->
## What this app is
- Eman: an Android business-app UI prototype based on the attached “Eman Invoicing – DEMO prototype 4.html”.

## Working (confirmed)
- Page `/` passed a crash check with no crash or failed backend request (check: crash check on `/`).

## Claimed, not yet confirmed
- Agent says the prototype has a full-photo hero, bold white headline, floating white sheet with rounded top corners, 8 thin-line quick actions, a promo card, and a bottom floating pill tab bar with a black active pill.
- Agent says it is rebuilding the app as a monochrome editorial prototype and implemented invoicing types, mock data, formatting, calculations, keypad, store, haptics, UI components, home and tab screens, and customer, printer, and product screens.
- Agent says it imported 58 repository files and 4 image/binary assets from `https://github.com/developer-emanbakery/genvibe-android-invoice-app.git`.
- Agent says it ran `yarn install` and `yarn dev`; the preview is not confirmed working.
- Agent reports preview screenshots were all black despite page text being present; cause was not found and no fix was made.
- Agent reports changes to `components/ui/hero-sheet.tsx`, `features/invoicing/types.ts`, `features/invoicing/store.tsx`, `features/invoicing/run.ts`, `components/ui/toast.tsx`, `components/ui/button.tsx`, `components/ui/chip.tsx`, `components/ui/field.tsx`, `components/ui/footer-bar.tsx`, `components/ui/qr-code.tsx`, `features/invoicing/keypad-sheet.tsx`, `features/invoicing/period-chips.tsx`, `features/invoicing/receipt.tsx`, `features/home/customer-list.tsx`, `features/home/quick-action-grid.tsx`, `app/(tabs)/_layout.tsx`, `app/_layout.tsx`, `app/login.tsx`, `app/customers.tsx`, `app/customer/[id].tsx`, `app/products.tsx`, `app/review.tsx`, `app/processing.tsx`, `app/result.tsx`, `app/payment.tsx`, `app/printer.tsx`, `app/(tabs)/invoices.tsx`, `app/(tabs)/cash.tsx`, `app/(tabs)/profile.tsx`, and `components/ui/stub-screen.tsx`.

## Open bugs
—

## Design
- Agent-described design is monochrome and editorial; not yet confirmed.
- Agent-described home screen includes a full-photo hero and floating sheet; see claimed implementation above.

## Structure
- Intended to recreate the reference prototype’s complete end-to-end workflow, business logic, validation rules, and interactive states. The available request is truncated, so details are unknown.
- Agent reports changes to `constants/theme.ts`, `features/invoicing/types.ts`, `data/mock.ts`, `lib/format.ts`, `features/invoicing/calc.ts`, `features/invoicing/keypad.ts`, `features/invoicing/store.tsx`, `features/invoicing/run.ts`, `lib/haptics.ts`, `constants/images.ts`, `components/ui/pressable-scale.tsx`, `components/ui/hero-sheet.tsx`, `components/ui/floating-tab-bar.tsx`, `components/ui/bottom-sheet.tsx`, `components/ui/keypad.tsx`, `components/ui/toast.tsx`, `components/ui/button.tsx`, `components/ui/chip.tsx`, `components/ui/field.tsx`, `components/ui/footer-bar.tsx`, `components/ui/qr-code.tsx`, `features/invoicing/keypad-sheet.tsx`, `features/invoicing/period-chips.tsx`, `features/invoicing/receipt.tsx`, `features/home/quick-action-grid.tsx`, `features/home/promo-card.tsx`, `features/home/customer-list.tsx`, `features/home/hero-stats.tsx`, `components/ui/stub-screen.tsx`, and the app routes listed above.
- No database, authentication, or backend requested; use placeholder data.

## User preferences & rules
- Build a UI prototype only for an Android business app called Eman.
- Use the attached “UI UX PRO MAX” and “Expo Animation” skills, plus Expo Router.
- Use React Native, Expo, Expo Router, TypeScript, and NativeWind.
- Do not create a database, auth, or backend yet.
- Use placeholder data.
- Complete the remaining task from the current condition and ensure the app preview works properly.
