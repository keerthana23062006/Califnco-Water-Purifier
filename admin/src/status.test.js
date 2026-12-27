import { describe, expect, test } from 'vitest';
import { BOOKING_STATUSES, getCatalogEstimate, ORDER_STATUSES } from './status';

describe('admin status values', () => {
  test('contains the order lifecycle', () => {
    expect(ORDER_STATUSES).toContain('Placed');
    expect(ORDER_STATUSES).toContain('Delivered');
  });

  test('contains the booking lifecycle', () => {
    expect(BOOKING_STATUSES).toContain('Requested');
    expect(BOOKING_STATUSES).toContain('Completed');
  });

  test('derives demo order estimates from current catalog prices', () => {
    expect(getCatalogEstimate({ purifier: 2 }, { purifier: { price: 1200 } })).toBe(2400);
    expect(getCatalogEstimate({ unknown: 1 }, {})).toBeNull();
    expect(getCatalogEstimate({ purifier: 11 }, { purifier: { price: 1200 } })).toBeNull();
  });
});
