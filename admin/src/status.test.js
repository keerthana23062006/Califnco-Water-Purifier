import { describe, expect, test } from 'vitest';
import { BOOKING_STATUSES, ORDER_STATUSES } from './status';

describe('admin status values', () => {
  test('contains the order lifecycle', () => {
    expect(ORDER_STATUSES).toContain('Placed');
    expect(ORDER_STATUSES).toContain('Delivered');
  });

  test('contains the booking lifecycle', () => {
    expect(BOOKING_STATUSES).toContain('Requested');
    expect(BOOKING_STATUSES).toContain('Completed');
  });
});
