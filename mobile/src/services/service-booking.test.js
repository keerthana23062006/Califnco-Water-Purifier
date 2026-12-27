jest.mock('firebase/firestore', () => ({
  collection: jest.fn(() => 'service-bookings-collection'),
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
import { createServiceBooking, normalizeServiceBookingDetails } from './firestore';

describe('service booking', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    httpsCallable.mockReturnValue(jest.fn().mockResolvedValue({ data: { bookingId: 'booking-1', status: 'Requested' } }));
  });

  test('normalizes all required customer booking details', () => {
    const date = new Date();
    date.setDate(date.getDate() + 1);
    const preferredDate = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
    expect(normalizeServiceBookingDetails({
      customerName: ' Priya Sharma ',
      phone: '98765 43210',
      address: ' 12 River Road, Chennai ',
      type: 'Maintenance',
      preferredDate,
      problemDescription: 'Filter flow is reduced',
    })).toEqual({
      customerName: 'Priya Sharma',
      phone: '+919876543210',
      address: '12 River Road, Chennai',
      type: 'Maintenance',
      preferredDate,
      problemDescription: 'Filter flow is reduced',
    });
  });

  test('writes the normalized booking with requested status', async () => {
    const date = new Date();
    date.setDate(date.getDate() + 1);
    const preferredDate = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
    await expect(createServiceBooking({
      customerName: 'Priya Sharma',
      phone: '9876543210',
      address: '12 River Road',
      type: 'Installation',
      preferredDate,
      problemDescription: 'Need installation at home',
    })).resolves.toEqual({ id: 'booking-1', status: 'Requested' });
    expect(httpsCallable).toHaveBeenCalledWith({}, 'createServiceBooking');
    const callable = httpsCallable.mock.results[0].value;
    expect(callable).toHaveBeenCalledWith({
      customerName: 'Priya Sharma',
      phone: '+919876543210',
      address: '12 River Road',
      type: 'Installation',
      preferredDate,
      problemDescription: 'Need installation at home',
    });
    expect(collection).not.toHaveBeenCalledWith({}, 'serviceBookings');
  });

  test('rejects invalid date and service type', () => {
    expect(() => normalizeServiceBookingDetails({
      customerName: 'Priya Sharma', phone: '9876543210', address: '12 River Road',
      type: 'Unknown', preferredDate: 'not-a-date', problemDescription: 'Need help',
    })).toThrow('Select a valid service type');
  });
});
