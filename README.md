# Califnco Platform

Monorepo for the Califnco water-purifier e-commerce assignment:

- `mobile/` — Android-first Expo React Native customer/dealer application.
- `admin/` — React + Vite admin panel using the same Firebase project.
- `automation/` — n8n workflow template for daily Instagram publishing.

## First run

1. Install Node.js 20+ for the mobile app and Expo CLI tooling. Node.js 24 is required only when installing or deploying the Firebase Functions backend.
2. Copy `mobile/.env.example` to `mobile/.env` and add Firebase values.
3. Run `npm install --prefix mobile`, then `npm start` from the repository root to open the Spark demo in Expo Go. You can also use `npm run mobile`.
4. Copy `admin/.env.example` to `admin/.env`, install dependencies, and run `npm run admin`.

The app uses Firebase Authentication and Firestore when configured. Spark demo checkout is explicitly simulated; the app does not claim a real payment, map, FCM, or Instagram operation succeeded unless its provider credentials and endpoints are configured and the operation is verified.

Customers can review past order items, statuses, and demo-payment labels in Order history, and view their submitted installation, maintenance, and filter-replacement bookings and current statuses in Services. The Profile screen stores a name, phone number, and up to 10 saved delivery addresses in the signed-in customer's Firestore document; the email is read from Firebase Authentication. Booking, profile, and order-history access is scoped to the signed-in customer by Firestore security rules.

Order/service status changes are shown as in-app alerts and the app now registers native FCM device tokens and includes Firebase Functions triggers for push delivery. Background/closed-app delivery still requires a custom native build with the Firebase Android `google-services.json` file, notification permission, deployed Functions, and a verified device token; Expo Go and this local export cannot prove that end-to-end delivery.

## Firebase Spark demo checkout

The mobile app defaults to demo payment mode and is compatible with Firebase Spark for Authentication, Firestore, Firestore rules, and Hosting within their free quotas. The cart prominently displays **“DEMO PAYMENT – No real money will be charged.”** Customers can simulate success or failure:

- A simulated success writes a clearly identified document to `demoOrders` with `paymentMode: DEMO` and `paymentStatus: DEMO_PAID`.
- A simulated failure writes no order.
- Checkout collects a delivery address and Indian mobile number. Demo orders store those details with product IDs and quantities, but do not store client-submitted prices, totals, Razorpay payment IDs, or a real `PAID` status. Mobile and admin screens display a current-catalog estimate; it can change if catalog prices change later.
- Demo success is not a payment and must not be treated as evidence that money was received. Admins can update demo order fulfillment status, but cannot change its demo payment marker.

Deploy Spark-compatible Firestore rules and the admin website (after building it) from the repository root:

```powershell
npx firebase-tools deploy --only firestore:rules
npm run build --prefix admin
npx firebase-tools deploy --only hosting
```

Do not run the Functions deployment command on Spark.

## Custom claims

Set `admin: true` for users who may access the admin console, and `dealer: true` for users who may access the dealer portal. Configure claims through a trusted Firebase Admin SDK process; do not create roles in client code.

Use the trusted local script after authenticating Google Cloud Application Default Credentials:

```powershell
gcloud auth application-default login
node functions/scripts/set-custom-claim.js --project <firebase-project-id> --uid <firebase-auth-uid> --role admin
```

Repeat with `--role dealer` for dealer access. Do not commit service-account keys or put them in the mobile app.

Seed the Firestore product catalog from the mobile catalog with the same Application Default Credentials:

```powershell
node functions/scripts/seed-products.js --project <firebase-project-id>
```

## Real Razorpay backend (Blaze only)

The existing Firebase Functions backend creates Razorpay orders from Firestore catalog prices and persists a real order only after Razorpay confirms a captured payment. This code is preserved, but the mobile app's default demo mode does not call it. Deploying Cloud Functions requires the Firebase Blaze plan and can incur Google Cloud charges. It also requires Node.js 24, a Firestore product document for every purchasable product, and Razorpay credentials. Do not select real payment mode unless the trusted backend has been configured and deployed.

Set `FUNCTIONS_REGION` in `functions/.env` to the region nearest the Firestore database. Set secrets without adding them to source control:

```powershell
npx firebase-tools functions:secrets:set RAZORPAY_KEY_ID
npx firebase-tools functions:secrets:set RAZORPAY_KEY_SECRET
npx firebase-tools functions:secrets:set RAZORPAY_WEBHOOK_SECRET
```

Only after choosing Blaze and configuring the backend, set Razorpay to send `payment.captured` events to the deployed `razorpayWebhook` function URL. The Functions deployment command is:

```powershell
npx firebase-tools deploy --only functions,firestore:rules
```

Set `EXPO_PUBLIC_FIREBASE_FUNCTIONS_REGION` in `mobile/.env` and `FUNCTIONS_REGION` in `functions/.env` to the same region. Choose the region appropriate for the Firestore database before deployment.

The mobile app remains in safe demo mode unless `EXPO_PUBLIC_PAYMENT_MODE=razorpay` is set in `mobile/.env`. Use only Razorpay Test Mode credentials in the deployed Functions secrets while developing, and use a custom development APK because the native Razorpay SDK does not run in Expo Go.

The native Razorpay SDK does not run in Expo Go. A custom development APK is required to exercise real Razorpay checkout:

```powershell
cd mobile
npx eas-cli login
npm run build:development
npm run start:dev-client
```

Install the generated development APK on the Android device, then connect it to the running Metro server. Local Android builds also work with Android Studio/JDK installed using `npm run android`.

## Validation

- Mobile tests: `npm test --prefix mobile`
- Mobile Android export: `npm run build --prefix mobile`
- Admin tests: `npm test --prefix admin`
- Admin production build: `npm run build --prefix admin`
- Deploy Firestore rules: `npx firebase-tools deploy --only firestore:rules`
