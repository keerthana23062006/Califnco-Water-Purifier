jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));

import * as Location from 'expo-location';
import { captureCurrentLocation } from './location';
import { normalizeDeliveryLocation } from '../utils/location';

describe('location capture', () => {
  test('normalizes coordinates and requests permission when needed', async () => {
    Location.getForegroundPermissionsAsync.mockResolvedValue({ status: 'undetermined' });
    Location.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' });
    Location.getCurrentPositionAsync.mockResolvedValue({ coords: { latitude: 13.08268123, longitude: 80.27071845 } });

    await expect(captureCurrentLocation()).resolves.toEqual({ latitude: 13.082681, longitude: 80.270718 });
  });

  test('rejects invalid coordinates', () => {
    expect(() => normalizeDeliveryLocation({ latitude: 91, longitude: 0 })).toThrow('invalid');
  });
});
