function normalizeOrderItems(items, productsById) {
  if (!Array.isArray(items) || items.length === 0 || items.length > 100) {
    throw new Error('Cart must contain between 1 and 100 items.');
  }

  const quantities = new Map();
  for (const item of items) {
    if (!item || typeof item.id !== 'string' || !item.id.trim()) {
      throw new Error('Cart contains an invalid product.');
    }
    const quantity = item.quantity == null ? 1 : Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      throw new Error(`Invalid quantity for product ${item.id}.`);
    }
    quantities.set(item.id, (quantities.get(item.id) || 0) + quantity);
  }

  if (quantities.size > 50) throw new Error('Cart contains too many different products.');

  const normalizedItems = [];
  let amount = 0;
  for (const [id, quantity] of quantities) {
    if (quantity > 10) throw new Error(`Maximum quantity for product ${id} is 10.`);
    const product = productsById.get(id);
    if (!product || product.active === false) throw new Error(`Product ${id} is unavailable.`);
    if (typeof product.name !== 'string' || !product.name.trim()) {
      throw new Error(`Product ${id} has invalid catalog data.`);
    }
    if (typeof product.price !== 'number' || !Number.isFinite(product.price) || product.price <= 0) {
      throw new Error(`Product ${id} has an invalid price.`);
    }

    const unitAmount = Math.round(product.price * 100);
    if (unitAmount < 100 || !Number.isSafeInteger(unitAmount)) {
      throw new Error(`Product ${id} has an invalid payment amount.`);
    }
    amount += unitAmount * quantity;
    normalizedItems.push({
      id,
      name: product.name,
      price: product.price,
      quantity,
      image: typeof product.image === 'string' ? product.image : null,
    });
  }

  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('Order amount is invalid.');
  return { items: normalizedItems, amount };
}

function normalizeCartQuantities(items) {
  if (!Array.isArray(items) || items.length === 0 || items.length > 100) {
    throw new Error('Cart must contain between 1 and 100 items.');
  }
  const quantities = new Map();
  for (const item of items) {
    if (!item || typeof item.id !== 'string' || !/^[A-Za-z0-9_-]+$/.test(item.id)) {
      throw new Error('Cart contains an invalid product.');
    }
    const quantity = item.quantity == null ? 1 : Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      throw new Error(`Invalid quantity for product ${item.id}.`);
    }
    quantities.set(item.id, (quantities.get(item.id) || 0) + quantity);
    if (quantities.get(item.id) > 10) {
      throw new Error(`Maximum quantity for product ${item.id} is 10.`);
    }
  }
  if (quantities.size > 50) throw new Error('Cart contains too many different products.');
  return [...quantities.entries()].map(([id, quantity]) => ({ id, quantity }));
}

function isValidHexSignature(signature, expected) {
  if (typeof signature !== 'string' || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const actualBuffer = Buffer.from(signature, 'hex');
  const expectedBuffer = Buffer.from(expected, 'hex');
  return actualBuffer.length === expectedBuffer.length
    && require('node:crypto').timingSafeEqual(actualBuffer, expectedBuffer);
}

function assertExpectedTotal(expectedTotal, amount) {
  if (typeof expectedTotal !== 'number' || !Number.isFinite(expectedTotal) || expectedTotal <= 0) {
    throw new Error('Cart total is invalid.');
  }
  if (expectedTotal !== amount / 100) {
    throw new Error('Product pricing changed. Refresh your cart before paying.');
  }
}

function normalizeCheckoutDetails(details) {
  const customerName = typeof details?.customerName === 'string' ? details.customerName.trim() : '';
  if (customerName.length < 1 || customerName.length > 100) {
    throw new Error('Enter your name (up to 100 characters).');
  }
  const deliveryAddress = typeof details?.deliveryAddress === 'string'
    ? details.deliveryAddress.trim()
    : '';
  if (deliveryAddress.length < 5 || deliveryAddress.length > 300) {
    throw new Error('Enter a delivery address between 5 and 300 characters.');
  }

  if (typeof details.contactNumber !== 'string') {
    throw new Error('Enter a valid Indian mobile number with 10 digits.');
  }
  const compact = details.contactNumber.trim().replace(/[\s()-]/g, '');
  const nationalNumber = compact.startsWith('+91') ? compact.slice(3) : compact;
  if (!/^[6-9][0-9]{9}$/.test(nationalNumber)) {
    throw new Error('Enter a valid Indian mobile number with 10 digits.');
  }

  let deliveryLocation;
  if (details.deliveryLocation != null) {
    const latitude = Number(details.deliveryLocation.latitude);
    const longitude = Number(details.deliveryLocation.longitude);
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90
      || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      throw new Error('Captured location is invalid.');
    }
    deliveryLocation = {
      latitude: Number(latitude.toFixed(6)),
      longitude: Number(longitude.toFixed(6)),
    };
  }

  return {
    customerName,
    deliveryAddress,
    contactNumber: `+91${nationalNumber}`,
    ...(deliveryLocation ? { deliveryLocation } : {}),
  };
}

function getDateInTimeZone(value, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(value).reduce((result, part) => {
    if (part.type !== 'literal') result[part.type] = part.value;
    return result;
  }, {});
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function normalizeServiceBookingDetails(details, now = new Date()) {
  const customerName = typeof details?.customerName === 'string' ? details.customerName.trim() : '';
  if (customerName.length < 1 || customerName.length > 100) {
    throw new Error('Enter your name (up to 100 characters).');
  }
  const phoneValue = typeof details?.phone === 'string' ? details.phone : '';
  const compactPhone = phoneValue.trim().replace(/[\s()-]/g, '');
  const nationalPhone = compactPhone.startsWith('+91') ? compactPhone.slice(3) : compactPhone;
  if (!/^[6-9][0-9]{9}$/.test(nationalPhone)) {
    throw new Error('Enter a valid Indian mobile number with 10 digits.');
  }
  const address = typeof details?.address === 'string' ? details.address.trim() : '';
  if (address.length < 5 || address.length > 300) {
    throw new Error('Enter a complete service address between 5 and 300 characters.');
  }
  if (!['Installation', 'Maintenance', 'Filter Replacement'].includes(details.type)) {
    throw new Error('Select a valid service type.');
  }
  const preferredDate = typeof details?.preferredDate === 'string' ? details.preferredDate.trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(preferredDate)) {
    throw new Error('Enter a preferred date as YYYY-MM-DD.');
  }
  const [year, month, day] = preferredDate.split('-').map(Number);
  const parsedDate = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.getUTCFullYear() !== year
    || parsedDate.getUTCMonth() !== month - 1 || parsedDate.getUTCDate() !== day) {
    throw new Error('Enter a valid preferred service date.');
  }
  const todayInIndia = getDateInTimeZone(now, 'Asia/Kolkata');
  if (preferredDate <= todayInIndia) {
    throw new Error('Preferred date must be a future date.');
  }
  const problemDescription = typeof details?.problemDescription === 'string'
    ? details.problemDescription.trim()
    : '';
  if (problemDescription.length < 5 || problemDescription.length > 1000) {
    throw new Error('Describe the service requirement in 5 to 1000 characters.');
  }
  let location;
  if (details.location != null) {
    const latitude = Number(details.location.latitude);
    const longitude = Number(details.location.longitude);
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90
      || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      throw new Error('Captured location is invalid.');
    }
    location = { latitude: Number(latitude.toFixed(6)), longitude: Number(longitude.toFixed(6)) };
  }
  return {
    customerName,
    phone: `+91${nationalPhone}`,
    address,
    type: details.type,
    preferredDate,
    problemDescription,
    ...(location ? { location } : {}),
  };
}

module.exports = {
  assertExpectedTotal,
  isValidHexSignature,
  normalizeCartQuantities,
  normalizeCheckoutDetails,
  normalizeOrderItems,
  normalizeServiceBookingDetails,
};
