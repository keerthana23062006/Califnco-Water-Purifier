import * as Notifications from 'expo-notifications';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, firebaseConfigured } from '../firebase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function registerForNotifications(platform = 'android') {
  if (!firebaseConfigured || !auth.currentUser) return { enabled: false, reason: 'not-authenticated' };
  if (platform === 'android') {
    await Notifications.setNotificationChannelAsync('orders-and-services', {
      name: 'Orders and services',
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#0B7285',
    });
  }
  const current = await Notifications.getPermissionsAsync();
  let permission = current.status;
  if (permission !== 'granted') {
    const requested = await Notifications.requestPermissionsAsync();
    permission = requested.status;
  }
  if (permission !== 'granted') return { enabled: false, reason: 'permission-denied' };

  const deviceToken = await Notifications.getDevicePushTokenAsync();
  const token = typeof deviceToken?.data === 'string' ? deviceToken.data : '';
  if (!token) return { enabled: false, reason: 'token-unavailable' };
  await setDoc(doc(db, 'notificationTokens', auth.currentUser.uid), {
    userId: auth.currentUser.uid,
    token,
    platform,
    updatedAt: serverTimestamp(),
  }, { merge: true });
  return { enabled: true, tokenType: deviceToken.type || 'fcm' };
}

export function subscribeToNotificationEvents({ onReceived, onResponse } = {}) {
  const received = Notifications.addNotificationReceivedListener((notification) => {
    if (onReceived) onReceived(notification);
  });
  const response = Notifications.addNotificationResponseReceivedListener((notificationResponse) => {
    if (onResponse) onResponse(notificationResponse);
  });
  return () => {
    received.remove();
    response.remove();
  };
}
