import { normalizeDeliveryLocation } from '../utils/location';

export const DEMO_PAYMENT_STATUS = 'DEMO_PAID';

export function normalizeIndianPhoneNumber(value) {
  if (typeof value !== 'string') return null;
  const compact = value.trim().replace(/[\s()-]/g, '');
  const national = compact.startsWith('+91') ? compact.slice(3) : compact;
  return /^[6-9][0-9]{9}$/.test(national) ? `+91${national}` : null;
}

export function createDemoOrderRequest(items, checkoutDetails, idempotencyKey) {
  if (typeof idempotencyKey !== 'string' || !/^[A-Za-z0-9_-]{16,128}$/.test(idempotencyKey)) {
    throw new Error('A valid demo-order request key is required.');
  }
  if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
    throw new Error('Cart must contain between 1 and 50 products.');
  }
  if (!checkoutDetails || typeof checkoutDetails.deliveryAddress !== 'string'
    || checkoutDetails.deliveryAddress.trim().length < 5
    || checkoutDetails.deliveryAddress.trim().length > 300) {
    throw new Error('Enter a delivery address between 5 and 300 characters.');
  }
  const customerName = typeof checkoutDetails.customerName === 'string' ? checkoutDetails.customerName.trim() : '';
  if (customerName.length < 1 || customerName.length > 100) {
    throw new Error('Enter your name (up to 100 characters).');
  }
  const contactNumber = normalizeIndianPhoneNumber(checkoutDetails.contactNumber);
  if (!contactNumber) {
    throw new Error('Enter a valid Indian mobile number with 10 digits.');
  }

  const quantities = {};
  for (const item of items) {
    if (!item || typeof item.id !== 'string' || !/^[A-Za-z0-9_-]+$/.test(item.id)) {
      throw new Error('Cart contains an invalid product.');
    }
    const quantity = item.quantity == null ? 1 : Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      throw new Error(`Invalid quantity for product ${item.id}.`);
    }
    quantities[item.id] = (quantities[item.id] || 0) + quantity;
    if (quantities[item.id] > 10) {
      throw new Error(`Maximum quantity for product ${item.id} is 10.`);
    }
  }

  const deliveryLocation = normalizeDeliveryLocation(checkoutDetails.deliveryLocation);
  return {
    idempotencyKey,
    items: Object.entries(quantities).map(([id, quantity]) => ({ id, quantity })),
    customerName,
    deliveryAddress: checkoutDetails.deliveryAddress.trim(),
    contactNumber,
    ...(deliveryLocation ? { deliveryLocation } : {}),
  };
}

export function getCatalogEstimate(items, productsById) {
  if (!items || typeof items !== 'object' || Array.isArray(items)) return null;
  const entries = Object.entries(items);
  if (entries.length === 0) return null;

  let total = 0;
  for (const [id, quantity] of entries) {
    const price = productsById[id] && productsById[id].price;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10
      || typeof price !== 'number' || !Number.isFinite(price) || price <= 0) {
      return null;
    }
    total += price * quantity;
  }
  return total;
}
