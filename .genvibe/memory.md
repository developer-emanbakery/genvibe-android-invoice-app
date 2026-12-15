<!-- genvibe-memory covers:iZk5fYhJwaiTlyU5 -->
## What this app is
- Eman: an Android business-app UI prototype based on the attached “Eman Invoicing – DEMO prototype 4.html”.

## Working (confirmed)
—

## Claimed, not yet confirmed
- Agent says the prototype has a full-photo hero, bold white headline, floating white sheet with rounded top corners, 8 thin-line quick actions, a promo card, and a bottom floating pill tab bar with a black active pill.
- Agent says it is rebuilding the app as a monochrome editorial prototype and has implemented invoicing types, mock data, formatting, calculations, keypad, store, haptics, UI components, home, tab screens, and customer, printer, and product screens.
- Agent ran `yarn install`, added `@expo-google-fonts/outfit`, and ran `yarn dev`; no verification result was provided.

## Open bugs
—

## Design
- Agent-described design is monochrome and editorial; not yet confirmed.
- Agent-described home screen includes a full-photo hero and floating sheet; see claimed implementation above.

## Structure
- Intended to recreate the reference prototype’s complete end-to-end workflow, business logic, validation rules, and interactive states. The available request is truncated, so details are unknown.
- Agent reports changes to: `constants/theme.ts`, `features/invoicing/types.ts`, `data/mock.ts`, `lib/format.ts`, `features/invoicing/calc.ts`, `features/invoicing/keypad.ts`, `features/invoicing/store.tsx`, `lib/haptics.ts`, `constants/images.ts`, `components/ui/pressable-scale.tsx`, `components/ui/hero-sheet.tsx`, `components/ui/floating-tab-bar.tsx`, `components/ui/bottom-sheet.tsx`, `components/ui/keypad.tsx`, `app/_layout.tsx`, `app/(tabs)/_layout.tsx`, `features/home/quick-action-grid.tsx`, `features/home/promo-card.tsx`, `features/home/customer-list.tsx`, `features/home/hero-stats.tsx`, `app/(tabs)/index.tsx`, `components/ui/stub-screen.tsx`, `app/(tabs)/invoices.tsx`, `app/(tabs)/cash.tsx`, `app/(tabs)/profile.tsx`, `app/customers.tsx`, `app/customer/[id].tsx`, `app/printer.tsx`, `app/products.tsx`, and `app.json`.
- No database, authentication, or backend requested; use placeholder data.

## User preferences & rules
- Build a UI prototype only for an Android business app called Eman.
- Use the attached “UI UX PRO MAX” and “Expo Animation” skills, plus Expo Router.
- Use React Native, Expo, Expo Router, TypeScript, and NativeWind.
- Do not create a database, auth, or backend yet.
- Use placeholder data.
