jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 3 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getDevicePushTokenAsync: jest.fn(),
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
}));
jest.mock('firebase/firestore', () => ({
  doc: jest.fn(() => 'notification-token-doc'),
  serverTimestamp: jest.fn(() => 'server-timestamp'),
  setDoc: jest.fn(),
}));
jest.mock('../firebase', () => ({
  auth: { currentUser: { uid: 'user-1' } },
  db: {},
  firebaseConfigured: true,
}));

import * as Notifications from 'expo-notifications';
import { setDoc } from 'firebase/firestore';
import { registerForNotifications } from './notifications';

describe('notifications', () => {
  beforeEach(() => jest.clearAllMocks());

  test('requests permission and stores the native device token for the customer', async () => {
    Notifications.getPermissionsAsync.mockResolvedValue({ status: 'undetermined' });
    Notifications.requestPermissionsAsync.mockResolvedValue({ status: 'granted' });
    Notifications.getDevicePushTokenAsync.mockResolvedValue({ type: 'fcm', data: 'fcm-token' });

    await expect(registerForNotifications()).resolves.toEqual({ enabled: true, tokenType: 'fcm' });
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalled();
    expect(setDoc).toHaveBeenCalledWith('notification-token-doc', expect.objectContaining({
      userId: 'user-1', token: 'fcm-token', platform: expect.any(String), updatedAt: 'server-timestamp',
    }), { merge: true });
  });

  test('does not register a token when permission is denied', async () => {
    Notifications.getPermissionsAsync.mockResolvedValue({ status: 'denied' });
    Notifications.requestPermissionsAsync.mockResolvedValue({ status: 'denied' });

    await expect(registerForNotifications()).resolves.toEqual({ enabled: false, reason: 'permission-denied' });
    expect(Notifications.getDevicePushTokenAsync).not.toHaveBeenCalled();
    expect(setDoc).not.toHaveBeenCalled();
  });
});
