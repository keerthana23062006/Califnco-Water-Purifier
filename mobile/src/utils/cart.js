export function addCartItem(items, product) {
  if (!product?.id || product.available === false || typeof product.price !== 'number' || !Number.isFinite(product.price) || product.price <= 0) return items;
  const existing = items.find((item) => item.id === product.id);
  if (existing) {
    return items.map((item) => item.id === product.id
      ? { ...item, quantity: Math.min((item.quantity || 1) + 1, 10) }
      : item);
  }
  return [...items, { ...product, quantity: 1 }];
}

export function setCartQuantity(items, id, quantity) {
  const normalized = Number(quantity);
  if (!Number.isInteger(normalized) || normalized < 1) return items.filter((item) => item.id !== id);
  if (normalized > 10) return items;
  return items.map((item) => item.id === id ? { ...item, quantity: normalized } : item);
}

export function removeCartItem(items, id) {
  return items.filter((item) => item.id !== id);
}

export function getCartTotal(items) {
  return getCartSubtotal(items);
}

export function getCartSubtotal(items) {
  return items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1), 0);
}

export function getCartStorageKey(userId) {
  return userId ? `califnco:cart:${userId}` : null;
}

export function parseStoredCart(value) {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && typeof item.id === 'string'
      && typeof item.price === 'number' && Number.isFinite(item.price) && item.price > 0
      && Number.isInteger(item.quantity) && item.quantity >= 1 && item.quantity <= 10)
      .map((item) => ({ ...item, quantity: Math.min(item.quantity, 10) }));
  } catch {
    return [];
  }
}
