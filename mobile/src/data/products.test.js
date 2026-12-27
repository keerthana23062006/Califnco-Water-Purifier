import { filterProducts, PRODUCT_CATEGORIES, PRODUCTS } from './products';

describe('customer product catalogue', () => {
  test('contains at least 50 unique, purchasable catalogue records', () => {
    expect(PRODUCTS.length).toBeGreaterThanOrEqual(50);
    expect(new Set(PRODUCTS.map((product) => product.id)).size).toBe(PRODUCTS.length);
    PRODUCTS.forEach((product) => {
      expect(PRODUCT_CATEGORIES).toContain(product.category);
      expect(product.name).toEqual(expect.any(String));
      expect(product.description).toEqual(expect.any(String));
      expect(product.description.length).toBeGreaterThan(20);
      expect(product.price).toBeGreaterThan(0);
      expect(product.image).toMatch(/^https:\/\/images\.unsplash\.com\//);
      expect(typeof product.available).toBe('boolean');
    });
  });

  test('covers every required product category', () => {
    const categories = new Set(PRODUCTS.map((product) => product.category));
    PRODUCT_CATEGORIES.forEach((category) => expect(categories.has(category)).toBe(true));
    PRODUCT_CATEGORIES.forEach((category) => {
      expect(PRODUCTS.filter((product) => product.category === category).length).toBeGreaterThanOrEqual(10);
    });
  });

  test('filters by category and searches product metadata', () => {
    expect(filterProducts(PRODUCTS, '', 'pumps')).toHaveLength(10);
    expect(filterProducts(PRODUCTS, 'membrane', 'all').every((product) => product.name.toLowerCase().includes('membrane')
      || product.type.toLowerCase().includes('membrane')
      || product.description.toLowerCase().includes('membrane'))).toBe(true);
    expect(filterProducts(PRODUCTS, 'ro', 'purifiers').every((product) => product.category === 'purifiers')).toBe(true);
  });
});
