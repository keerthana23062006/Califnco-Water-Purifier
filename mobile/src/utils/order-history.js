export function getPurchasedItems(items, productsById = {}) {
  if (Array.isArray(items)) {
    return items.filter((item) => item && typeof item === 'object').map((item) => {
      const id = typeof item.id === 'string' ? item.id : '';
      const normalized = {
        id: id || item.name || 'item',
        name: item.name || productsById[id]?.name || id || 'Product',
        quantity: Number.isInteger(item.quantity) && item.quantity > 0 ? item.quantity : 1,
      };
      if (typeof item.price === 'number' && Number.isFinite(item.price)) normalized.price = item.price;
      if (typeof item.image === 'string' && item.image) normalized.image = item.image;
      return normalized;
    });
  }
  if (!items || typeof items !== 'object') return [];
  return Object.entries(items).map(([id, quantity]) => ({
    id,
    name: productsById[id]?.name || id,
    quantity: Number.isInteger(quantity) && quantity > 0 ? quantity : 1,
  }));
}

export function getOrderDateLabel(createdAt) {
  if (!createdAt) return 'Date unavailable';
  try {
    const date = typeof createdAt.toDate === 'function'
      ? createdAt.toDate()
      : createdAt instanceof Date
        ? createdAt
        : new Date(createdAt);
    return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString();
  } catch {
    return 'Date unavailable';
  }
}

export function sortNewestFirst(records) {
  return [...records].sort((a, b) => getTimestamp(b.createdAt) - getTimestamp(a.createdAt));
}

function getTimestamp(value) {
  try {
    const date = typeof value?.toDate === 'function'
      ? value.toDate()
      : value instanceof Date
        ? value
        : new Date(value);
    return Number.isNaN(date.getTime()) ? 0 : date.getTime();
  } catch {
    return 0;
  }
}
