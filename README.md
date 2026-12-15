# Eman

Eman is a React Native, Expo Router, TypeScript, and NativeWind prototype for bakery sales reps. The app currently uses local mock data only; it has no backend, database, or real authentication.

## Development

```sh
yarn install --frozen-lockfile
yarn dev
```

The demo sign-in accepts any credentials. The home screen links into customer selection, invoice creation, payment recording, invoice history, cash summaries, price limits, and printer settings. Demo outcomes can be changed from Profile. Hero and promo photography currently uses remote Unsplash URLs.

## Quality checks

```sh
npx tsc --noEmit
npx expo-doctor
npx expo export --platform android
```

## EAS Build

`eas.json` defines an internal development APK, an internal preview APK, and a production Android App Bundle. The Android application ID is `com.emanbakeries.eman`.

Link the app to an Expo project under the account that will own the builds, then build with:

```sh
npx eas-cli@latest init
npx eas-cli@latest build --platform android --profile preview
npx eas-cli@latest build --platform android --profile production
```

The HTML prototype and UI reference image were not included in this repository or workspace, so visual comparison against those source files has not been possible. Replace the remote photography with approved, bundled reference assets before relying on the app offline.
