export const ORDER_STATUSES = ['Placed', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'];
export const BOOKING_STATUSES = ['Requested', 'Scheduled', 'In Progress', 'Completed', 'Cancelled'];

export function getCatalogEstimate(items, productsById) {
  if (!items || typeof items !== 'object' || Array.isArray(items)) return null;
  const entries = Object.entries(items);
  if (entries.length === 0) return null;

  let total = 0;
  for (const [id, quantity] of entries) {
    const price = productsById[id] && productsById[id].price;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10
      || typeof price !== 'number' || !Number.isFinite(price) || price <= 0) {
      return null;
    }
    total += price * quantity;
  }
  return total;
}
