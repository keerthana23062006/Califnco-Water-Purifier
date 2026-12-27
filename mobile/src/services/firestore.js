import { collection, getDocs, setDoc, doc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { auth, db, firebaseConfigured, functions } from '../firebase';
import { PRODUCTS } from '../data/products';
import { createDemoOrderRequest, DEMO_PAYMENT_STATUS, normalizeIndianPhoneNumber } from './demo-checkout';
import { normalizeDeliveryLocation } from '../utils/location';

export async function loadProducts() {
  if (!firebaseConfigured) return PRODUCTS;
  const snapshot = await getDocs(collection(db, 'products'));
  if (snapshot.empty) return PRODUCTS;
  const merged = new Map(PRODUCTS.map((product) => [product.id, product]));
  snapshot.docs.forEach((item) => {
    const fallback = merged.get(item.id) || {};
    merged.set(item.id, { ...fallback, ...item.data(), id: item.id });
  });
  return [...merged.values()];
}

function requireUser() { if (!firebaseConfigured || !auth.currentUser) throw new Error('Sign in with a configured Firebase project first.'); return auth.currentUser; }

export async function checkoutWithDemoPayment(items, outcome, checkoutDetails) {
  requireUser();
  if (!['success', 'failure'].includes(outcome)) {
    throw new Error('Choose a valid demo payment outcome.');
  }
  if (outcome === 'failure') {
    return { success: false, paymentStatus: 'DEMO_FAILED' };
  }

  const createDemoOrder = httpsCallable(functions, 'createDemoOrder');
  const request = createDemoOrderRequest(items, checkoutDetails, checkoutDetails.idempotencyKey);
  const { data: order } = await createDemoOrder(request);
  return {
    success: true,
    orderId: order.orderId,
    paymentStatus: order.paymentStatus || DEMO_PAYMENT_STATUS,
    alreadyExists: Boolean(order.alreadyExists),
  };
}

export async function checkoutWithRazorpay(items, expectedTotal, checkoutDetails) {
  const user = requireUser();
  if (!Array.isArray(items) || items.length === 0) throw new Error('Your cart is empty.');
  const { default: RazorpayCheckout } = await import('react-native-razorpay');

  const createPaymentOrder = httpsCallable(functions, 'createPaymentOrder');
  const { data: checkout } = await createPaymentOrder({
    items: items.map(({ id, quantity }) => ({ id, quantity: quantity || 1 })),
    expectedTotal,
    customerName: checkoutDetails.customerName,
    deliveryAddress: checkoutDetails.deliveryAddress,
    contactNumber: checkoutDetails.contactNumber,
    ...(checkoutDetails.deliveryLocation ? { deliveryLocation: checkoutDetails.deliveryLocation } : {}),
  });

  let payment;
  try {
    payment = await RazorpayCheckout.open({
      key: checkout.keyId,
      order_id: checkout.razorpayOrderId,
      amount: String(checkout.amount),
      currency: checkout.currency,
      name: checkout.name,
      description: checkout.description,
      prefill: {
        name: checkoutDetails.customerName,
        email: user.email || '',
        contact: checkoutDetails.contactNumber,
      },
      theme: { color: '#0B7285' },
    });
  } catch (error) {
    if (error.code === 0) {
      throw new Error('Payment was cancelled. No order was confirmed.');
    }
    const reason = error.description || error.message || 'The payment could not be completed.';
    throw new Error(`Payment failed: ${reason}`);
  }

  if (payment.razorpay_order_id !== checkout.razorpayOrderId) {
    throw new Error('Payment response does not match the active order. Contact support before retrying.');
  }

  try {
    const verifyPayment = httpsCallable(functions, 'verifyRazorpayPayment');
    const { data: result } = await verifyPayment({
      paymentAttemptId: checkout.paymentAttemptId,
      razorpayPaymentId: payment.razorpay_payment_id,
      razorpaySignature: payment.razorpay_signature,
    });
    return result;
  } catch (error) {
    throw new Error(`Payment was submitted but order confirmation failed: ${error.message || 'verification unavailable'}. Do not pay again; check order history after the payment webhook is processed.`);
  }
}

export function normalizeServiceBookingDetails(details) {
  if (!details || typeof details !== 'object') throw new Error('Enter all service booking details.');
  const customerName = typeof details.customerName === 'string' ? details.customerName.trim() : '';
  if (customerName.length < 1 || customerName.length > 100) throw new Error('Enter your name (up to 100 characters).');
  const phone = normalizeIndianPhoneNumber(details.phone);
  if (!phone) throw new Error('Enter a valid Indian mobile number with 10 digits.');
  const address = typeof details.address === 'string' ? details.address.trim() : '';
  if (address.length < 5 || address.length > 300) throw new Error('Enter a complete service address between 5 and 300 characters.');
  if (!['Installation', 'Maintenance', 'Filter Replacement'].includes(details.type)) {
    throw new Error('Select a valid service type.');
  }
  const preferredDate = typeof details.preferredDate === 'string' ? details.preferredDate.trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(preferredDate)) throw new Error('Enter a preferred date as YYYY-MM-DD.');
  const [year, month, day] = preferredDate.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (Number.isNaN(date.getTime()) || date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day || date <= today) {
    throw new Error('Preferred date must be a future date.');
  }
  const problemDescription = typeof details.problemDescription === 'string' ? details.problemDescription.trim() : '';
  if (problemDescription.length < 5 || problemDescription.length > 1000) {
    throw new Error('Describe the service requirement in 5 to 1000 characters.');
  }
  const location = normalizeDeliveryLocation(details.location);
  return { customerName, phone, address, type: details.type, preferredDate, problemDescription, ...(location ? { location } : {}) };
}

export async function createServiceBooking(details) {
  const user = requireUser();
  const normalized = normalizeServiceBookingDetails(details);
  const createBooking = httpsCallable(functions, 'createServiceBooking');
  const { data: booking } = await createBooking(normalized);
  return { id: booking.bookingId, status: booking.status || 'Requested' };
}

export async function seedProducts() {
  if (!firebaseConfigured) throw new Error('Configure Firebase first.');
  await Promise.all(PRODUCTS.map((product) => setDoc(doc(db, 'products', product.id), product, { merge: true })));
}
