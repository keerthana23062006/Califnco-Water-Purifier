import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { collection, doc, getDocs, getFirestore, updateDoc } from 'firebase/firestore';
import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { BOOKING_STATUSES, getCatalogEstimate, ORDER_STATUSES } from './status';
import './styles.css';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
const configured = Object.values(config).every(Boolean);
const app = configured ? initializeApp(config) : null;
const db = app ? getFirestore(app) : null;
const auth = app ? getAuth(app) : null;

function Login({ message }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(message || '');

  const login = async (event) => {
    event.preventDefault();
    setError('');
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (loginError) {
      setError(loginError.message);
    }
  };

  return (
    <main className="login">
      <form className="loginCard" onSubmit={login}>
        <h1>Califnco Admin</h1>
        <p>Sign in with an account that has the Firebase <b>admin</b> custom claim.</p>
        <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Admin email" required />
        <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Password" required />
        {error && <p className="error">{error}</p>}
        <button type="submit">Sign in</button>
      </form>
    </main>
  );
}

function OrderRows({ orders, productsById, isDemo = false, onStatusChange }) {
  return orders.map((order) => {
    const estimate = isDemo ? getCatalogEstimate(order.items, productsById) : order.total;
    return (
      <tr key={order.id}>
        <td>{order.id.slice(0, 10)}{isDemo && <span className="demoTag">DEMO</span>}</td>
        <td>{estimate == null ? 'Unavailable' : `₹${estimate.toLocaleString('en-IN')}${isDemo ? ' estimate' : ''}`}</td>
        <td>{isDemo ? 'DEMO_PAID (simulated)' : order.paymentStatus === 'paid' ? 'PAID (verified)' : 'Not verified'}</td>
        <td>{order.deliveryAddress || '-'}{order.contactNumber && <><br />{order.contactNumber}</>}</td>
        <td>
          <select value={order.status || 'Placed'} onChange={(event) => onStatusChange(order.id, event.target.value, isDemo)}>
            {ORDER_STATUSES.map((status) => <option key={status}>{status}</option>)}
          </select>
        </td>
      </tr>
    );
  });
}

function App() {
  const [user, setUser] = useState(undefined);
  const [orders, setOrders] = useState([]);
  const [demoOrders, setDemoOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [message, setMessage] = useState(configured ? 'Checking admin access' : 'Configure admin/.env to connect Firebase');

  useEffect(() => {
    if (!configured || !auth) {
      setUser(null);
      return undefined;
    }
    return onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) return;
      try {
        const token = await nextUser.getIdTokenResult(true);
        if (!token.claims.admin) {
          await signOut(auth);
          setMessage('This account does not have admin access.');
          setUser(null);
          return;
        }
        setMessage('Connected as admin');
        const [orderSnapshot, demoOrderSnapshot, productSnapshot, bookingSnapshot] = await Promise.all([
          getDocs(collection(db, 'orders')),
          getDocs(collection(db, 'demoOrders')),
          getDocs(collection(db, 'products')),
          getDocs(collection(db, 'serviceBookings')),
        ]);
        setOrders(orderSnapshot.docs.map((document) => ({ id: document.id, ...document.data() })));
        setDemoOrders(demoOrderSnapshot.docs.map((document) => ({ id: document.id, ...document.data() })));
        setProducts(productSnapshot.docs.map((document) => ({ id: document.id, ...document.data() })));
        setBookings(bookingSnapshot.docs.map((document) => ({ id: document.id, ...document.data() })));
      } catch (error) {
        setMessage(error.message);
      }
    });
  }, []);

  if (!configured) return <Login message="Configure admin/.env to connect Firebase" />;
  if (user === undefined) return <main><p>Checking session...</p></main>;
  if (!user) return <Login message={message} />;

  const pendingBookings = bookings.filter((booking) => booking.status === 'Requested').length;
  const verifiedOrders = orders.filter((order) => order.paymentStatus === 'paid');
  const otherOrders = orders.filter((order) => order.paymentStatus !== 'paid');
  const productsById = Object.fromEntries(products.map((product) => [product.id, product]));
  const updateOrderStatus = async (id, status, isDemo = false) => {
    try {
      const collectionName = isDemo ? 'demoOrders' : 'orders';
      await updateDoc(doc(db, collectionName, id), { status });
      const setCollection = isDemo ? setDemoOrders : setOrders;
      setCollection((current) => current.map((order) => order.id === id ? { ...order, status } : order));
      setMessage('Order status updated');
    } catch (error) {
      setMessage(error.message);
    }
  };
  const updateBookingStatus = async (id, status) => {
    try {
      await updateDoc(doc(db, 'serviceBookings', id), { status });
      setBookings((current) => current.map((booking) => booking.id === id ? { ...booking, status } : booking));
      setMessage('Booking status updated');
    } catch (error) {
      setMessage(error.message);
    }
  };
  return (
    <main>
      <header>
        <div>
          <h1>Califnco Admin</h1>
          <p>Operations console for products, orders, and service bookings.</p>
        </div>
        <div>
          <span className="status">{message}</span>
          <button className="signOut" onClick={() => signOut(auth)}>Sign out</button>
        </div>
      </header>
      <section className="stats">
        <div><b>{products.length}</b><span>Products</span></div>
        <div><b>{orders.length + demoOrders.length}</b><span>Orders, including demos</span></div>
        <div><b>{pendingBookings}</b><span>Pending bookings</span></div>
      </section>
      <section className="panel">
        <h2>Verified real-payment orders</h2>
        {verifiedOrders.length ? (
          <table>
            <thead><tr><th>Order</th><th>Total</th><th>Payment</th><th>Delivery / contact</th><th>Status</th></tr></thead>
            <tbody><OrderRows orders={verifiedOrders.slice(0, 20)} productsById={productsById} onStatusChange={updateOrderStatus} /></tbody>
          </table>
        ) : <p>No verified real-payment orders.</p>}
      </section>
      <section className="panel demoPanel">
        <h2>Demo orders — no real payment</h2>
        {demoOrders.length ? (
          <table>
            <thead><tr><th>Order</th><th>Current catalog estimate</th><th>Payment</th><th>Delivery / contact</th><th>Status</th></tr></thead>
            <tbody><OrderRows orders={demoOrders.slice(0, 20)} productsById={productsById} isDemo onStatusChange={updateOrderStatus} /></tbody>
          </table>
        ) : <p>No demo orders.</p>}
      </section>
      <section className="panel">
        <h2>Unverified or legacy orders</h2>
        {otherOrders.length ? (
          <table>
            <thead><tr><th>Order</th><th>Total</th><th>Payment</th><th>Delivery / contact</th><th>Status</th></tr></thead>
            <tbody><OrderRows orders={otherOrders.slice(0, 20)} productsById={productsById} onStatusChange={updateOrderStatus} /></tbody>
          </table>
        ) : <p>No unverified orders.</p>}
      </section>
      <section className="panel">
        <h2>Recent service bookings</h2>
        {bookings.length ? (
          <table>
            <thead><tr><th>Booking</th><th>Type</th><th>Status</th></tr></thead>
            <tbody>{bookings.slice(0, 20).map((booking) => (
              <tr key={booking.id}>
                <td>{booking.id.slice(0, 10)}</td>
                <td>{booking.type || '-'}</td>
                <td>
                  <select value={booking.status || 'Requested'} onChange={(event) => updateBookingStatus(booking.id, event.target.value)}>
                    {BOOKING_STATUSES.map((status) => <option key={status}>{status}</option>)}
                  </select>
                </td>
              </tr>
            ))}</tbody>
          </table>
        ) : <p>No service bookings loaded yet.</p>}
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
