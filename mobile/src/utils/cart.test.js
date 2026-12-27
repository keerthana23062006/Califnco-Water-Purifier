import { addCartItem, getCartStorageKey, getCartSubtotal, getCartTotal, parseStoredCart, removeCartItem, setCartQuantity } from './cart';

describe('cart utilities', () => {
  const product = { id: 'p1', name: 'Aqua', price: 100 };

  test('adds a product once and increments quantity', () => {
    const once = addCartItem([], product);
    expect(addCartItem(once, product)).toEqual([{ ...product, quantity: 2 }]);
  });

  test('updates quantity and removes when quantity becomes zero', () => {
    expect(setCartQuantity(onceProduct(), 'p1', 3)).toEqual([{ ...product, quantity: 3 }]);
    expect(setCartQuantity(onceProduct(), 'p1', 0)).toEqual([]);
  });

  test('calculates and removes cart totals', () => {
    const items = [{ ...product, quantity: 3 }];
    expect(getCartSubtotal(items)).toBe(300);
    expect(getCartTotal(items)).toBe(300);
    expect(removeCartItem(items, 'p1')).toEqual([]);
  });

  test('rejects unavailable products and invalid persisted entries', () => {
    expect(addCartItem([], { ...product, available: false })).toEqual([]);
    expect(parseStoredCart(JSON.stringify([
      { ...product, quantity: 2 },
      { id: 'bad', price: 10, quantity: 0 },
    ]))).toEqual([{ ...product, quantity: 2 }]);
    expect(parseStoredCart('not-json')).toEqual([]);
    expect(getCartStorageKey('user-1')).toBe('califnco:cart:user-1');
  });
});

function onceProduct() {
  return [{ id: 'p1', name: 'Aqua', price: 100, quantity: 1 }];
}
