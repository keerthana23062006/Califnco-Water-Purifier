const configuredMode = (process.env.EXPO_PUBLIC_PAYMENT_MODE || 'demo').trim().toLowerCase();

// Razorpay is opt-in. The backend must be deployed with Razorpay Test Mode secrets
// before setting EXPO_PUBLIC_PAYMENT_MODE=razorpay in a development build.
export const PAYMENT_MODE = configuredMode === 'razorpay' ? 'razorpay' : 'demo';
