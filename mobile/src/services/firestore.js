import { addDoc, collection, getDoc, getDocs, serverTimestamp, setDoc, doc } from 'firebase/firestore';
import { auth, db, firebaseConfigured } from '../firebase';
import { PRODUCTS } from '../data/products';

export async function loadProducts() {
  if (!firebaseConfigured) return PRODUCTS;
  const snapshot = await getDocs(collection(db, 'products'));
  return snapshot.empty ? PRODUCTS : snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

function requireUser() { if (!firebaseConfigured || !auth.currentUser) throw new Error('Sign in with a configured Firebase project first.'); return auth.currentUser; }

export async function createOrder(items, total) {
  const user = requireUser();
  if (!Array.isArray(items) || items.length === 0 || !Number.isFinite(total) || total <= 0) {
    throw new Error('Invalid order.');
  }
  const uniqueItems = items.filter((item, index, all) => all.findIndex((other) => other.id === item.id) === index);
  if (uniqueItems.length > 100) throw new Error('Too many items in the order.');

  const productSnapshots = await Promise.all(uniqueItems.map((item) => getDoc(doc(db, 'products', item.id))));
  const normalizedItems = uniqueItems.map((item, index) => {
    const product = productSnapshots[index];
    if (!product.exists()) throw new Error(`Product ${item.id} is no longer available.`);
    const serverProduct = product.data();
    if (!Number.isFinite(serverProduct.price) || serverProduct.price <= 0) throw new Error(`Invalid price for ${item.id}.`);
    const quantity = item.quantity == null ? 1 : Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) throw new Error(`Invalid quantity for ${item.id}.`);
    return { id: item.id, name: serverProduct.name, price: serverProduct.price, quantity };
  });
  const verifiedTotal = normalizedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  if (verifiedTotal !== total) throw new Error('Cart total changed. Please review and try again.');

  return addDoc(collection(db, 'orders'), { userId: user.uid, items: normalizedItems, total: verifiedTotal, status: 'Placed', createdAt: serverTimestamp() });
}

export async function createServiceBooking(details) {
  const user = requireUser();
  if (!details || typeof details.address !== 'string' || details.address.trim().length < 5) {
    throw new Error('Enter a complete delivery/service address.');
  }
  if (!['Installation', 'Maintenance', 'Filter Replacement'].includes(details.type)) {
    throw new Error('Select a valid service type.');
  }
  return addDoc(collection(db, 'serviceBookings'), {
    type: details.type,
    address: details.address.trim(),
    userId: user.uid,
    status: 'Requested',
    createdAt: serverTimestamp(),
  });
}

export async function seedProducts() {
  if (!firebaseConfigured) throw new Error('Configure Firebase first.');
  await Promise.all(PRODUCTS.map((product) => setDoc(doc(db, 'products', product.id), product, { merge: true })));
}
