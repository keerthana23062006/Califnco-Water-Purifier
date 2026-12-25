# Califnco Platform

Monorepo for the Califnco water-purifier e-commerce assignment:

- `mobile/` — Android-first Expo React Native customer/dealer application.
- `admin/` — React + Vite admin panel using the same Firebase project.
- `automation/` — n8n workflow template for daily Instagram publishing.

## First run

1. Install Node.js 20+ and Expo CLI tooling.
2. Copy `mobile/.env.example` to `mobile/.env` and add Firebase values.
3. Run `npm install --prefix mobile`, then `npm run mobile`.
4. Copy `admin/.env.example` to `admin/.env`, install dependencies, and run `npm run admin`.

The app uses Firebase Authentication and Firestore when configured. It does not report payment, map, FCM, or Instagram operations as successful until their provider credentials and endpoints are configured.

## Custom claims

Set `admin: true` for users who may access the admin console, and `dealer: true` for users who may access the dealer portal. Configure claims through a trusted Firebase Admin SDK process; do not create roles in client code.

## Validation

- Mobile tests: `npm test --prefix mobile`
- Mobile Android export: `npm run build --prefix mobile`
- Admin tests: `npm test --prefix admin`
- Admin production build: `npm run build --prefix admin`
- Deploy Firestore rules: `firebase deploy --only firestore:rules`
