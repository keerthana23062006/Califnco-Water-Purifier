const crypto = require('node:crypto');
const { initializeApp } = require('firebase-admin/app');
const { FieldValue, getFirestore } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');
const { defineSecret } = require('firebase-functions/params');
const { HttpsError, onCall, onRequest } = require('firebase-functions/v2/https');
const { onDocumentUpdated } = require('firebase-functions/v2/firestore');
const Razorpay = require('razorpay');
const {
  assertExpectedTotal,
  isValidHexSignature,
  normalizeCartQuantities,
  normalizeCheckoutDetails,
  normalizeOrderItems,
  normalizeServiceBookingDetails,
} = require('./payment-utils');

initializeApp();
const db = getFirestore();
const region = process.env.FUNCTIONS_REGION || 'asia-south1';
const razorpayKeyId = defineSecret('RAZORPAY_KEY_ID');
const razorpayKeySecret = defineSecret('RAZORPAY_KEY_SECRET');
const razorpayWebhookSecret = defineSecret('RAZORPAY_WEBHOOK_SECRET');

async function sendCustomerStatusNotification(collectionName, documentId, before, after, title) {
  if (!before || !after || before.status === after.status || typeof after.userId !== 'string') return;
  const tokenSnapshot = await db.collection('notificationTokens').doc(after.userId).get();
  if (!tokenSnapshot.exists || typeof tokenSnapshot.data().token !== 'string') return;
  try {
    await getMessaging().send({
      token: tokenSnapshot.data().token,
      notification: {
        title,
        body: `${collectionName === 'serviceBookings' ? 'Service booking' : 'Order'} #${documentId} is now ${after.status}.`,
      },
      data: {
        entityType: collectionName === 'serviceBookings' ? 'serviceBooking' : 'order',
        entityId: documentId,
        status: String(after.status),
      },
      android: { notification: { channelId: 'orders-and-services' } },
    });
  } catch (error) {
    console.error(`Unable to send ${collectionName} status notification`, error);
  }
}

function getRazorpay() {
  return new Razorpay({
    key_id: razorpayKeyId.value(),
    key_secret: razorpayKeySecret.value(),
  });
}

function requireUser(request) {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in before starting checkout.');
  return request.auth.uid;
}

async function persistCapturedPayment(attemptRef, gatewayPayment) {
  const orderRef = db.collection('orders').doc(attemptRef.id);
  return db.runTransaction(async (transaction) => {
    const attemptSnapshot = await transaction.get(attemptRef);
    const orderSnapshot = await transaction.get(orderRef);
    if (!attemptSnapshot.exists) throw new HttpsError('not-found', 'Payment attempt was not found.');
    const attempt = attemptSnapshot.data();

    if (attempt.status === 'paid' && orderSnapshot.exists) {
      return { orderId: orderRef.id, alreadyPaid: true };
    }
    if (attempt.status !== 'pending') {
      throw new HttpsError('failed-precondition', 'Payment attempt is not pending.');
    }
    if (gatewayPayment.order_id !== attempt.razorpayOrderId
      || gatewayPayment.amount !== attempt.amount
      || gatewayPayment.currency !== 'INR'
      || gatewayPayment.status !== 'captured') {
      throw new HttpsError('failed-precondition', 'Payment details do not match the order.');
    }

    transaction.create(orderRef, {
      userId: attempt.userId,
      customerName: attempt.customerName,
      items: attempt.items,
      deliveryAddress: attempt.deliveryAddress,
      contactNumber: attempt.contactNumber,
      ...(attempt.deliveryLocation ? { deliveryLocation: attempt.deliveryLocation } : {}),
      total: attempt.amount / 100,
      currency: 'INR',
      status: 'Placed',
      paymentStatus: 'paid',
      paymentId: gatewayPayment.id,
      createdAt: FieldValue.serverTimestamp(),
    });
    transaction.update(attemptRef, {
      status: 'paid',
      razorpayPaymentId: gatewayPayment.id,
      paidAt: FieldValue.serverTimestamp(),
    });
    return { orderId: orderRef.id, alreadyPaid: false };
  });
}

exports.createPaymentOrder = onCall({
  region,
  secrets: [razorpayKeyId, razorpayKeySecret],
}, async (request) => {
  const uid = requireUser(request);
  let checkoutDetails;
  try {
    checkoutDetails = normalizeCheckoutDetails(request.data || {});
  } catch (error) {
    throw new HttpsError('invalid-argument', error.message);
  }
  let normalized;
  let cartItems;
  let ids;
  try {
    cartItems = normalizeCartQuantities(request.data && request.data.items);
    ids = cartItems.map((item) => item.id);
  } catch (error) {
    throw new HttpsError('invalid-argument', error.message);
  }

  let snapshots;
  try {
    snapshots = await Promise.all(ids.map((id) => db.collection('products').doc(id).get()));
  } catch (error) {
    console.error('Unable to load products for payment', error);
    throw new HttpsError('unavailable', 'Product pricing could not be verified. Please try again.');
  }
  const products = new Map(snapshots.filter((snapshot) => snapshot.exists)
    .map((snapshot) => [snapshot.id, snapshot.data()]));
  try {
    normalized = normalizeOrderItems(cartItems, products);
    assertExpectedTotal(request.data.expectedTotal, normalized.amount);
  } catch (error) {
    const code = error.message.startsWith('Product pricing changed')
      ? 'failed-precondition'
      : 'invalid-argument';
    throw new HttpsError(code, error.message);
  }

  const attemptRef = db.collection('paymentAttempts').doc();
  let gatewayOrder;
  try {
    gatewayOrder = await getRazorpay().orders.create({
      amount: normalized.amount,
      currency: 'INR',
      receipt: attemptRef.id,
      notes: { userId: uid, paymentAttemptId: attemptRef.id },
    });
  } catch (error) {
    console.error('Unable to create Razorpay order', error);
    throw new HttpsError('unavailable', 'Payment service could not create an order. Please try again.');
  }

  await attemptRef.create({
    userId: uid,
    customerName: checkoutDetails.customerName,
    items: normalized.items,
    deliveryAddress: checkoutDetails.deliveryAddress,
    contactNumber: checkoutDetails.contactNumber,
    ...(checkoutDetails.deliveryLocation ? { deliveryLocation: checkoutDetails.deliveryLocation } : {}),
    amount: normalized.amount,
    currency: 'INR',
    razorpayOrderId: gatewayOrder.id,
    status: 'pending',
    createdAt: FieldValue.serverTimestamp(),
  });
  return {
    paymentAttemptId: attemptRef.id,
    keyId: razorpayKeyId.value(),
    razorpayOrderId: gatewayOrder.id,
    amount: normalized.amount,
    currency: 'INR',
    name: 'Califnco',
    description: 'Water purifier order',
  };
});

exports.createDemoOrder = onCall({ region }, async (request) => {
  const uid = requireUser(request);
  const data = request.data || {};
  const idempotencyKey = typeof data.idempotencyKey === 'string' ? data.idempotencyKey.trim() : '';
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(idempotencyKey)) {
    throw new HttpsError('invalid-argument', 'A valid demo-order idempotency key is required.');
  }

  let checkoutDetails;
  let cartItems;
  try {
    checkoutDetails = normalizeCheckoutDetails(data);
    cartItems = normalizeCartQuantities(data.items);
  } catch (error) {
    throw new HttpsError('invalid-argument', error.message);
  }

  const requestHash = crypto.createHash('sha256')
    .update(JSON.stringify({ items: cartItems, checkoutDetails }))
    .digest('hex');
  const orderId = crypto.createHash('sha256').update(`${uid}:${idempotencyKey}`).digest('hex');
  const orderRef = db.collection('demoOrders').doc(orderId);

  try {
    return await db.runTransaction(async (transaction) => {
      const existing = await transaction.get(orderRef);
      if (existing.exists) {
        const existingData = existing.data();
        if (existingData.userId !== uid || existingData.requestHash !== requestHash) {
          throw new HttpsError('already-exists', 'This demo-order request key was already used for different order data.');
        }
        return { orderId, paymentStatus: 'DEMO_PAID', alreadyExists: true };
      }

      const productSnapshots = await Promise.all(cartItems.map(({ id }) => (
        transaction.get(db.collection('products').doc(id))
      )));
      const products = new Map(productSnapshots.filter((snapshot) => snapshot.exists)
        .map((snapshot) => [snapshot.id, snapshot.data()]));
      let normalized;
      try {
        normalized = normalizeOrderItems(cartItems, products);
      } catch (error) {
        throw new HttpsError('invalid-argument', error.message);
      }
      const itemQuantities = Object.fromEntries(normalized.items.map((item) => [item.id, item.quantity]));
      transaction.create(orderRef, {
        userId: uid,
        customerName: checkoutDetails.customerName,
        items: itemQuantities,
        itemSnapshot: normalized.items,
        total: normalized.amount / 100,
        deliveryAddress: checkoutDetails.deliveryAddress,
        contactNumber: checkoutDetails.contactNumber,
        ...(checkoutDetails.deliveryLocation ? { deliveryLocation: checkoutDetails.deliveryLocation } : {}),
        status: 'Placed',
        paymentMode: 'DEMO',
        paymentStatus: 'DEMO_PAID',
        requestHash,
        createdAt: FieldValue.serverTimestamp(),
      });
      return { orderId, paymentStatus: 'DEMO_PAID', alreadyExists: false };
    });
  } catch (error) {
    if (error instanceof HttpsError || ['already-exists', 'invalid-argument'].includes(error?.code)) throw error;
    console.error('Unable to create demo order', error);
    throw new HttpsError('unavailable', 'Demo order could not be created. Please try again.');
  }
});

exports.createServiceBooking = onCall({ region }, async (request) => {
  const uid = requireUser(request);
  let bookingDetails;
  try {
    bookingDetails = normalizeServiceBookingDetails(request.data || {});
  } catch (error) {
    throw new HttpsError('invalid-argument', error.message);
  }
  const bookingRef = db.collection('serviceBookings').doc();
  await bookingRef.create({
    ...bookingDetails,
    userId: uid,
    status: 'Requested',
    createdAt: FieldValue.serverTimestamp(),
  });
  return { bookingId: bookingRef.id, status: 'Requested' };
});

exports.verifyRazorpayPayment = onCall({
  region,
  secrets: [razorpayKeyId, razorpayKeySecret],
}, async (request) => {
  const uid = requireUser(request);
  const { paymentAttemptId, razorpayPaymentId, razorpaySignature } = request.data || {};
  if (typeof paymentAttemptId !== 'string' || typeof razorpayPaymentId !== 'string'
    || typeof razorpaySignature !== 'string') {
    throw new HttpsError('invalid-argument', 'Payment verification details are incomplete.');
  }

  const attemptRef = db.collection('paymentAttempts').doc(paymentAttemptId);
  const attemptSnapshot = await attemptRef.get();
  if (!attemptSnapshot.exists || attemptSnapshot.data().userId !== uid) {
    throw new HttpsError('not-found', 'Payment attempt was not found.');
  }
  const attempt = attemptSnapshot.data();
  if (attempt.status === 'paid') return { orderId: attemptRef.id, alreadyPaid: true };
  if (attempt.status !== 'pending') {
    throw new HttpsError('failed-precondition', 'Payment attempt is not pending.');
  }

  const expectedSignature = crypto.createHmac('sha256', razorpayKeySecret.value())
    .update(`${attempt.razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');
  if (!isValidHexSignature(razorpaySignature, expectedSignature)) {
    throw new HttpsError('permission-denied', 'Payment signature is invalid.');
  }

  let payment;
  try {
    payment = await getRazorpay().payments.fetch(razorpayPaymentId);
  } catch (error) {
    console.error('Unable to fetch Razorpay payment', error);
    throw new HttpsError('unavailable', 'Payment could not be verified. Please retry.');
  }
  return persistCapturedPayment(attemptRef, payment);
});

exports.razorpayWebhook = onRequest({
  region,
  secrets: [razorpayKeyId, razorpayKeySecret, razorpayWebhookSecret],
}, async (request, response) => {
  if (request.method !== 'POST') {
    response.status(405).send('Method not allowed');
    return;
  }

  const signature = request.get('x-razorpay-signature');
  const expectedSignature = crypto.createHmac('sha256', razorpayWebhookSecret.value())
    .update(request.rawBody)
    .digest('hex');
  if (!isValidHexSignature(signature, expectedSignature)) {
    response.status(401).send('Invalid webhook signature');
    return;
  }

  const event = request.body;
  if (event.event !== 'payment.captured') {
    response.status(200).send('Event ignored');
    return;
  }

  try {
    const payment = event.payload && event.payload.payment && event.payload.payment.entity;
    if (!payment || typeof payment.order_id !== 'string') {
      response.status(400).send('Invalid payment event');
      return;
    }
    const matches = await db.collection('paymentAttempts')
      .where('razorpayOrderId', '==', payment.order_id)
      .limit(1)
      .get();
    if (matches.empty) {
      response.status(404).send('Payment attempt not found');
      return;
    }
    await persistCapturedPayment(matches.docs[0].ref, payment);
    response.status(200).send('Payment recorded');
  } catch (error) {
    console.error('Unable to process Razorpay webhook', error);
    response.status(500).send('Webhook processing failed');
  }
});

exports.notifyOrderStatus = onDocumentUpdated({
  region,
  document: 'orders/{orderId}',
}, async (event) => {
  await sendCustomerStatusNotification(
    'orders',
    event.params.orderId,
    event.data?.before?.data(),
    event.data?.after?.data(),
    'Order status updated',
  );
});

exports.notifyDemoOrderStatus = onDocumentUpdated({
  region,
  document: 'demoOrders/{orderId}',
}, async (event) => {
  await sendCustomerStatusNotification(
    'demoOrders',
    event.params.orderId,
    event.data?.before?.data(),
    event.data?.after?.data(),
    'Order status updated',
  );
});

exports.notifyServiceBookingStatus = onDocumentUpdated({
  region,
  document: 'serviceBookings/{bookingId}',
}, async (event) => {
  await sendCustomerStatusNotification(
    'serviceBookings',
    event.params.bookingId,
    event.data?.before?.data(),
    event.data?.after?.data(),
    'Service booking status updated',
  );
});
