import * as Location from 'expo-location';
import { normalizeDeliveryLocation } from '../utils/location';

export async function captureCurrentLocation() {
  const current = await Location.getForegroundPermissionsAsync();
  let permission = current.status;
  if (permission !== 'granted') {
    const requested = await Location.requestForegroundPermissionsAsync();
    permission = requested.status;
  }
  if (permission !== 'granted') throw new Error('Location permission was not granted.');
  const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  return normalizeDeliveryLocation(position.coords);
}
