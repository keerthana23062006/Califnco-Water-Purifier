import {
  createDemoOrderRequest,
  getCatalogEstimate,
  normalizeIndianPhoneNumber,
} from './demo-checkout';

describe('demo checkout data', () => {
  test('sends only product IDs and quantities, never client prices', () => {
    const payload = createDemoOrderRequest([
      { id: 'purifier-1', name: 'Client value ignored', quantity: 2, price: 1 },
      { id: 'purifier-2', price: 999999 },
    ], {
      customerName: '  Priya Sharma ',
      deliveryAddress: '  12 River Road, Chennai  ',
      contactNumber: '98765 43210',
    }, 'demo-request-123456');

    expect(payload).toEqual({
      idempotencyKey: 'demo-request-123456',
      items: [
        { id: 'purifier-1', quantity: 2 },
        { id: 'purifier-2', quantity: 1 },
      ],
      customerName: 'Priya Sharma',
      deliveryAddress: '12 River Road, Chennai',
      contactNumber: '+919876543210',
    });
  });

  test('rejects invalid quantities when building a demo order', () => {
    const details = { customerName: 'Priya Sharma', deliveryAddress: '12 River Road', contactNumber: '9876543210' };
    expect(() => createDemoOrderRequest([{ id: 'purifier-1', quantity: 11 }], details, 'demo-request-123456'))
      .toThrow('Invalid quantity');
  });

  test('requires a valid delivery address and Indian mobile number', () => {
    expect(() => createDemoOrderRequest([{ id: 'purifier-1' }], {
      customerName: 'Priya Sharma',
      deliveryAddress: '123',
      contactNumber: '9876543210',
    }, 'demo-request-123456')).toThrow('delivery address');
    expect(normalizeIndianPhoneNumber('+91 98765-43210')).toBe('+919876543210');
    expect(normalizeIndianPhoneNumber('12345')).toBeNull();
    expect(() => createDemoOrderRequest([{ id: 'purifier-1' }], {
      customerName: 'Priya Sharma',
      deliveryAddress: '12 River Road',
      contactNumber: '12345',
    }, 'demo-request-123456')).toThrow('Indian mobile number');
  });

  test('calculates only current catalog estimates and rejects invalid stored items', () => {
    const products = { 'purifier-1': { price: 1200 } };
    expect(getCatalogEstimate({ 'purifier-1': 2 }, products)).toBe(2400);
    expect(getCatalogEstimate({ unknown: 1 }, products)).toBeNull();
    expect(getCatalogEstimate({ 'purifier-1': 11 }, products)).toBeNull();
  });
});
