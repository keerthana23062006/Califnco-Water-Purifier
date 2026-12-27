import { getOrderDateLabel, getPurchasedItems, sortNewestFirst } from './order-history';

describe('customer order history data', () => {
  test('shows item names and quantities for demo map and verified order arrays', () => {
    const products = { purifier: { name: 'Califnco Purifier' } };
    expect(getPurchasedItems({ purifier: 2 }, products)).toEqual([
      { id: 'purifier', name: 'Califnco Purifier', quantity: 2 },
    ]);
    expect(getPurchasedItems([{ id: 'filter', name: 'Filter', quantity: 3 }], products)).toEqual([
      { id: 'filter', name: 'Filter', quantity: 3 },
    ]);
  });

  test('orders history newest first and handles missing dates', () => {
    expect(sortNewestFirst([
      { id: 'old', createdAt: new Date('2025-01-01') },
      { id: 'new', createdAt: new Date('2025-02-01') },
    ]).map((order) => order.id)).toEqual(['new', 'old']);
    expect(getOrderDateLabel(null)).toBe('Date unavailable');
  });
});
