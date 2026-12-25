export function addCartItem(items, product) {
  if (!product?.id) return items;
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
  return items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1), 0);
}
