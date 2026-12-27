const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {
  assertExpectedTotal,
  isValidHexSignature,
  normalizeCartQuantities,
  normalizeCheckoutDetails,
  normalizeOrderItems,
  normalizeServiceBookingDetails,
} = require('./payment-utils');

const catalog = new Map([
  ['filter', { name: 'Filter', price: 1250 }],
  ['inactive', { name: 'Inactive', price: 600, active: false }],
]);

test('calculates payment amount from catalog prices, not client values', () => {
  assert.deepEqual(normalizeOrderItems([
    { id: 'filter', price: 1, quantity: 2 },
    { id: 'filter', quantity: 1 },
  ], catalog), {
    items: [{ id: 'filter', name: 'Filter', price: 1250, quantity: 3, image: null }],
    amount: 375000,
  });
});

test('rejects missing products, invalid quantities, and unavailable products', () => {
  assert.throws(() => normalizeOrderItems([{ id: 'missing' }], catalog), /unavailable/);
  assert.throws(() => normalizeOrderItems([{ id: 'filter', quantity: 11 }], catalog), /Invalid quantity/);
  assert.throws(() => normalizeOrderItems([{ id: 'inactive' }], catalog), /unavailable/);
});

test('compares only correctly shaped signatures in constant time', () => {
  const expected = crypto.createHmac('sha256', 'test-secret').update('order|payment').digest('hex');
  assert.equal(isValidHexSignature(expected, expected), true);
  assert.equal(isValidHexSignature('wrong', expected), false);
});

test('rejects a displayed cart total that differs from the catalog total', () => {
  assert.throws(() => assertExpectedTotal(1, 125000), /pricing changed/);
  assert.doesNotThrow(() => assertExpectedTotal(1250, 125000));
});

test('validates and normalizes checkout address and contact details', () => {
  assert.deepEqual(normalizeCheckoutDetails({
    customerName: '  Priya Sharma ',
    deliveryAddress: '  12 River Road, Chennai ',
    contactNumber: '+91 98765-43210',
    deliveryLocation: { latitude: 13.08268123, longitude: 80.27071845 },
  }), {
    customerName: 'Priya Sharma',
    deliveryAddress: '12 River Road, Chennai',
    contactNumber: '+919876543210',
    deliveryLocation: { latitude: 13.082681, longitude: 80.270718 },
  });
  assert.throws(() => normalizeCheckoutDetails({
    customerName: 'Priya Sharma',
    deliveryAddress: 'road',
    contactNumber: '9876543210',
  }), /delivery address/);
  assert.throws(() => normalizeCheckoutDetails({
    customerName: 'Priya Sharma',
    deliveryAddress: '12 River Road',
    contactNumber: '12345',
  }), /Indian mobile number/);
});

test('normalizes demo cart input without accepting client prices or names', () => {
  assert.deepEqual(normalizeCartQuantities([
    { id: 'filter', quantity: 2, price: 1, name: 'Forged name' },
    { id: 'filter', quantity: 1, price: 999999 },
  ]), [{ id: 'filter', quantity: 3 }]);
});

test('requires a valid future service date on the trusted backend', () => {
  const now = new Date('2026-01-01T12:00:00.000Z');
  const details = {
    customerName: 'Priya Sharma',
    phone: '9876543210',
    address: '12 River Road',
    type: 'Maintenance',
    preferredDate: '2026-01-03',
    problemDescription: 'Filter flow is reduced',
  };
  assert.equal(normalizeServiceBookingDetails(details, now).preferredDate, '2026-01-03');
  assert.throws(() => normalizeServiceBookingDetails({ ...details, preferredDate: '2026-01-01' }, now), /future date/);
  assert.throws(() => normalizeServiceBookingDetails({ ...details, preferredDate: '2026-02-30' }, now), /valid preferred service date/);
});
