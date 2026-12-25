# Integration status

| Integration | Current state | Required next step |
| --- | --- | --- |
| Firebase Auth | Implemented in mobile auth screens | Add Firebase project values to `mobile/.env` |
| Firestore | Implemented for products, orders, and service bookings | Deploy `firebase/firestore.rules` and seed products |
| Razorpay test payments | Intentionally gated | Add a secure backend payment-order endpoint; never put Razorpay secrets in Expo |
| FCM push notifications | Not claimed as implemented | Add Expo notifications / native FCM setup and a trusted server sender |
| Delivery map | Not claimed as implemented | Add Google Maps key and a place/address flow |
| Instagram automation | n8n workflow template created | Configure Firestore, image-generation, and Meta Graph credentials in n8n |

No payment, notification, map, or Instagram action is reported as successful until its provider configuration exists.
