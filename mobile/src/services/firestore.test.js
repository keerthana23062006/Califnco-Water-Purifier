jest.mock('firebase/firestore', () => ({
  addDoc: jest.fn(),
  collection: jest.fn(() => 'demo-orders-collection'),
  getDocs: jest.fn(),
  serverTimestamp: jest.fn(() => 'server-timestamp'),
  setDoc: jest.fn(),
  doc: jest.fn(),
}));
jest.mock('firebase/functions', () => ({ httpsCallable: jest.fn() }));
jest.mock('../firebase', () => ({
  auth: { currentUser: { uid: 'user-1' } },
  db: {},
  firebaseConfigured: true,
  functions: {},
}));

import { collection } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { checkoutWithDemoPayment } from './firestore';

describe('demo checkout', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    httpsCallable.mockReturnValue(jest.fn().mockResolvedValue({
      data: { orderId: 'demo-order-1', paymentStatus: 'DEMO_PAID', alreadyExists: false },
    }));
  });

  test('simulated failure does not create an order', async () => {
    await expect(checkoutWithDemoPayment([{ id: 'purifier-1', quantity: 1 }], 'failure'))
      .resolves.toEqual({ success: false, paymentStatus: 'DEMO_FAILED' });
    expect(collection).not.toHaveBeenCalled();
    expect(httpsCallable).not.toHaveBeenCalled();
  });

  test('successful simulation writes a demo-only order without prices', async () => {
    await expect(checkoutWithDemoPayment([
      { id: 'purifier-1', name: 'Purifier', quantity: 2, price: 1 },
    ], 'success', {
      customerName: 'Priya Sharma',
      deliveryAddress: '12 River Road',
      contactNumber: '9876543210',
      idempotencyKey: 'demo-request-123456',
    })).resolves.toEqual({
      success: true,
      orderId: 'demo-order-1',
      paymentStatus: 'DEMO_PAID',
      alreadyExists: false,
    });

    expect(httpsCallable).toHaveBeenCalledWith({}, 'createDemoOrder');
    const callable = httpsCallable.mock.results[0].value;
    expect(callable).toHaveBeenCalledWith({
      idempotencyKey: 'demo-request-123456',
      items: [{ id: 'purifier-1', quantity: 2 }],
      customerName: 'Priya Sharma',
      deliveryAddress: '12 River Road',
      contactNumber: '+919876543210',
    });
  });
});
