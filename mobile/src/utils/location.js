export function normalizeDeliveryLocation(value) {
  if (value == null) return null;
  if (!value || typeof value !== 'object') throw new Error('Captured location is invalid.');
  const latitude = Number(value.latitude);
  const longitude = Number(value.longitude);
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90
    || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new Error('Captured location is invalid.');
  }
  return {
    latitude: Number(latitude.toFixed(6)),
    longitude: Number(longitude.toFixed(6)),
  };
}
