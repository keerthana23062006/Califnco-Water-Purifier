import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, FlatList, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer, useFocusEffect } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createUserWithEmailAndPassword, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, onSnapshot, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { auth, db, firebaseConfigured } from './src/firebase';
import { filterProducts, PRODUCT_CATEGORIES, PRODUCTS } from './src/data/products';
import { checkoutWithDemoPayment, checkoutWithRazorpay, createServiceBooking, loadProducts } from './src/services/firestore';
import { normalizeIndianPhoneNumber } from './src/services/demo-checkout';
import { PAYMENT_MODE } from './src/config/payment';
import { getOrderDateLabel, getPurchasedItems, sortNewestFirst } from './src/utils/order-history';
import { addCartItem, getCartStorageKey, getCartTotal, parseStoredCart, removeCartItem, setCartQuantity } from './src/utils/cart';
import { registerForNotifications, subscribeToNotificationEvents } from './src/services/notifications';
import { captureCurrentLocation } from './src/services/location';

const Stack = createNativeStackNavigator();
const CartContext = React.createContext(null);

function Button({ title, onPress, secondary = false, disabled = false }) {
  return <Pressable disabled={disabled} onPress={onPress} style={[styles.button, secondary && styles.secondaryButton, disabled && styles.disabled]}><Text style={[styles.buttonText, secondary && styles.secondaryButtonText]}>{title}</Text></Pressable>;
}

function Field({ value, onChangeText, placeholder, secureTextEntry = false, keyboardType = 'default', maxLength }) {
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor="#829AB1"
      secureTextEntry={secureTextEntry}
      keyboardType={keyboardType}
      maxLength={maxLength}
      autoCapitalize="none"
      autoCorrect={false}
      editable
      selectTextOnFocus
      style={styles.input}
      underlineColorAndroid="transparent"
    />
  );
}

function AuthScreen({ navigation }) {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const submit = async () => {
    if (!firebaseConfigured) return Alert.alert('Firebase setup required', 'Add the EXPO_PUBLIC_FIREBASE_* values to mobile/.env before using authentication.');
    if (!email.trim() || !email.includes('@')) return Alert.alert('Invalid email', 'Enter a valid email address.');
    if (password.length < 6) return Alert.alert('Invalid password', 'Password must contain at least 6 characters.');
    try {
      if (mode === 'login') await signInWithEmailAndPassword(auth, email.trim(), password);
      else await createUserWithEmailAndPassword(auth, email.trim(), password);
    } catch (error) { Alert.alert('Authentication failed', error.message); }
  };
  return (
    <SafeAreaView style={styles.center}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.authContainer}>
        <ScrollView contentContainerStyle={styles.authScroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.logo}>Califnco</Text>
          <Text style={styles.tagline}>Pure water. Better living.</Text>
          <View style={styles.card}>
            <Text style={styles.heading}>{mode === 'login' ? 'Welcome back' : 'Create account'}</Text>
            <Field value={email} onChangeText={setEmail} placeholder="Email" keyboardType="email-address" />
            <Field value={password} onChangeText={setPassword} placeholder="Password" secureTextEntry />
            <Button title={mode === 'login' ? 'Login' : 'Register'} onPress={submit} />
            <Button title={mode === 'login' ? 'Create a new account' : 'Already have an account? Login'} secondary onPress={() => setMode(mode === 'login' ? 'register' : 'login')} />
            <Button title="Dealer login" secondary onPress={() => navigation.navigate('DealerLogin')} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function DealerLogin({ navigation }) {
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const submit = async () => {
    if (!firebaseConfigured) return Alert.alert('Firebase setup required', 'Dealer authentication requires the Firebase project configuration.');
    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      const claims = await credential.user.getIdTokenResult(true);
      if (!claims.claims.dealer && !claims.claims.admin) {
        await signOut(auth);
        throw new Error('This account is not authorized for dealer access.');
      }
      navigation.replace('Shop', { dealer: true });
    } catch (error) { Alert.alert('Dealer login failed', error.message); }
  };
  return <SafeAreaView style={styles.center}><View style={styles.card}><Text style={styles.heading}>Dealer portal</Text><Text style={styles.muted}>Approved dealers see wholesale pricing and bulk ordering.</Text><Field value={email} onChangeText={setEmail} placeholder="Dealer email" /><Field value={password} onChangeText={setPassword} placeholder="Password" secureTextEntry /><Button title="Login as dealer" onPress={submit} /><Button title="Back" secondary onPress={() => navigation.goBack()} /></View></SafeAreaView>;
}

function ProductCard({ product, onPress, onAdd }) {
  const [added, setAdded] = useState(false);
  const add = () => {
    onAdd();
    setAdded(true);
  };
  const available = product.available !== false;
  return <View style={styles.productCard}><Pressable onPress={onPress}><Image source={{ uri: product.image }} style={styles.productImage} /><Text style={styles.productName}>{product.name}</Text><Text style={styles.muted}>{product.capacity} • {product.type}</Text><Text style={styles.categoryLabel}>{product.category.replace('-', ' ')}</Text><Text style={styles.price}>₹{product.price.toLocaleString('en-IN')}</Text><Text style={styles.muted}>{product.availability}</Text></Pressable><Button title={!available ? 'Out of stock' : added ? 'Added to cart' : 'Add to cart'} onPress={add} disabled={!available} /></View>;
}

function ShopScreen({ navigation, route }) {
  const { cart, addToCart } = React.useContext(CartContext); const [products, setProducts] = useState(PRODUCTS); const [search, setSearch] = useState(''); const [selectedCategory, setSelectedCategory] = useState('all'); const [loadError, setLoadError] = useState('');
  useEffect(() => { loadProducts().then((items) => items.length && setProducts(items)).catch((error) => setLoadError(`Using the offline catalogue: ${error.message}`)); }, []);
  const filtered = useMemo(() => filterProducts(products, search, selectedCategory), [products, search, selectedCategory]);
  const cartCount = cart.reduce((count, item) => count + (item.quantity || 1), 0);
  return <SafeAreaView style={styles.screen}><View style={styles.header}><View><Text style={styles.title}>Califnco</Text><Text style={styles.muted}>{route.params?.dealer ? 'Dealer mode' : 'Water products for every home'}</Text></View><Button title={`Cart (${cartCount})`} onPress={() => navigation.navigate('Cart')} /></View><View style={styles.navRow}><Button title="Orders" secondary onPress={() => navigation.navigate('Orders')} /><Button title="Services" secondary onPress={() => navigation.navigate('Services')} /><Button title="Profile" secondary onPress={() => navigation.navigate('Profile')} /></View><Field value={search} onChangeText={setSearch} placeholder="Search products, categories, or types" /><ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroller} contentContainerStyle={styles.categoryRow}><Button title="All" secondary={selectedCategory !== 'all'} onPress={() => setSelectedCategory('all')} />{PRODUCT_CATEGORIES.map((category) => <Button key={category} title={category.replace('-', ' ')} secondary={selectedCategory !== category} onPress={() => setSelectedCategory(category)} />)}</ScrollView>{loadError ? <Text style={styles.loadWarning}>{loadError}</Text> : null}<Text style={styles.muted}>{filtered.length} product{filtered.length === 1 ? '' : 's'} shown</Text><FlatList data={filtered} numColumns={2} keyExtractor={(item) => item.id} contentContainerStyle={styles.grid} renderItem={({ item }) => <ProductCard product={item} onPress={() => navigation.navigate('Product', { product: item })} onAdd={() => addToCart(item)} />} /></SafeAreaView>;
}

function ProductScreen({ route }) { const { product } = route.params; const { addToCart } = React.useContext(CartContext); const [added, setAdded] = useState(false); const [imageVisible, setImageVisible] = useState(false); const available = product.available !== false; const add = () => { if (!available) return; addToCart(product); setAdded(true); }; return <SafeAreaView style={styles.screen}><ScrollView><Pressable onPress={() => setImageVisible(true)}><Image source={{ uri: product.image }} style={styles.heroImage} /></Pressable><Text style={styles.title}>{product.name}</Text><Text style={styles.categoryLabel}>{product.category.replace('-', ' ')}</Text><Text style={styles.muted}>{product.type} • {product.capacity} • {product.warranty}</Text><Text style={styles.muted}>{product.availability}</Text><Text style={styles.price}>₹{product.price.toLocaleString('en-IN')}</Text><Text style={styles.body}>{product.description}</Text><Button title={!available ? 'Out of stock' : added ? 'Added to cart' : 'Add to cart'} onPress={add} disabled={!available} /></ScrollView><Modal visible={imageVisible} transparent animationType="fade" onRequestClose={() => setImageVisible(false)}><Pressable style={styles.imageModal} onPress={() => setImageVisible(false)}><Image source={{ uri: product.image }} style={styles.zoomedImage} resizeMode="contain" /><Text style={styles.imageModalHint}>Tap anywhere to close</Text></Pressable></Modal></SafeAreaView>; }

function CartScreen({ navigation }) {
  const { cart, removeFromCart, setCartQuantity, total } = React.useContext(CartContext);
  return (
    <SafeAreaView style={styles.screen}>
      <Text style={styles.title}>Your cart</Text>
      {cart.length === 0 ? <Text style={styles.muted}>Your cart is empty.</Text> : (
        <>
          <FlatList
            data={cart}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <View style={styles.listRow}>
                <View>
                  <Text style={styles.productName}>{item.name}</Text>
                  <Text style={styles.muted}>₹{item.price.toLocaleString('en-IN')} each</Text>
                  <Text style={styles.muted}>Quantity: {item.quantity || 1}</Text>
                </View>
                <View style={styles.quantityControls}>
                  <Button title="-" secondary onPress={() => setCartQuantity(item.id, (item.quantity || 1) - 1)} />
                  <Button title="+" secondary onPress={() => setCartQuantity(item.id, (item.quantity || 1) + 1)} />
                  <Button title="Remove" secondary onPress={() => removeFromCart(item.id)} />
                </View>
              </View>
            )}
          />
          <Text style={styles.total}>
            {PAYMENT_MODE === 'demo' ? 'Current catalog estimate' : 'Total'}: ₹{total.toLocaleString('en-IN')}
          </Text>
          <Text style={styles.muted}>Subtotal: ₹{total.toLocaleString('en-IN')} • Delivery: ₹0</Text>
          {PAYMENT_MODE === 'demo' && (
            <View style={checkoutStyles.demoNotice}>
              <Text style={checkoutStyles.demoNoticeTitle}>DEMO PAYMENT – No real money will be charged.</Text>
              <Text style={styles.muted}>No real payment is processed in demo mode.</Text>
            </View>
          )}
          <Button title="Continue to checkout" onPress={() => navigation.navigate('Checkout')} />
        </>
      )}
    </SafeAreaView>
  );
}

function CheckoutScreen({ navigation }) {
  const { cart, total, clearCart } = React.useContext(CartContext);
  const demoOrderRequestId = useRef(`demo-${Date.now()}-${Math.random().toString(36).slice(2, 14)}`);
  const [customerName, setCustomerName] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [deliveryLocation, setDeliveryLocation] = useState(null);
  const [simulationResult, setSimulationResult] = useState('success');
  const [errorMessage, setErrorMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const placeOrder = async () => {
    if (submitting) return;
    if (cart.length === 0) {
      setErrorMessage('Your cart is empty.');
      return;
    }
    if (customerName.trim().length < 1 || customerName.trim().length > 100) {
      setErrorMessage('Enter your name (up to 100 characters).');
      return;
    }
    if (deliveryAddress.trim().length < 5 || deliveryAddress.trim().length > 300) {
      setErrorMessage('Enter a delivery address between 5 and 300 characters.');
      return;
    }
    const normalizedPhone = normalizeIndianPhoneNumber(contactNumber);
    if (!normalizedPhone) {
      setErrorMessage('Enter a valid Indian mobile number with 10 digits.');
      return;
    }

    setErrorMessage('');
    setSubmitting(true);
    try {
      if (PAYMENT_MODE !== 'demo') {
        const result = await checkoutWithRazorpay(cart, total, {
          customerName: customerName.trim(),
          deliveryAddress: deliveryAddress.trim(),
          contactNumber: normalizedPhone,
          deliveryLocation,
        });
        clearCart();
        navigation.replace('OrderConfirmation', { orderId: result.orderId, paymentStatus: result.paymentStatus || 'paid', demo: false });
        return;
      }

      const result = await checkoutWithDemoPayment(cart, simulationResult, {
        customerName: customerName.trim(),
        deliveryAddress: deliveryAddress.trim(),
        contactNumber: normalizedPhone,
        deliveryLocation,
        idempotencyKey: demoOrderRequestId.current,
      });
      if (!result.success) {
        Alert.alert('Demo payment failed', 'No order was created and no payment was attempted.');
        return;
      }
      clearCart();
      navigation.replace('OrderConfirmation', { orderId: result.orderId, paymentStatus: result.paymentStatus, demo: true });
    } catch (error) {
      setErrorMessage(error.message || 'Unable to place the order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Checkout</Text>
        <View style={styles.card}>
          <Text style={styles.heading}>Delivery details</Text>
          <Field value={customerName} onChangeText={(value) => { setCustomerName(value); setErrorMessage(''); }} placeholder="Customer name" maxLength={100} />
          <Text style={styles.muted}>Email: {auth.currentUser?.email || 'Signed-in email unavailable'}</Text>
          <Field
            value={deliveryAddress}
            onChangeText={(value) => {
              setDeliveryAddress(value);
              setErrorMessage('');
            }}
            placeholder="Delivery address (at least 5 characters)"
            maxLength={300}
          />
          <Field
            value={contactNumber}
            onChangeText={(value) => {
              setContactNumber(value);
              setErrorMessage('');
            }}
            placeholder="Contact number (10 digits)"
            keyboardType="phone-pad"
          />
          <Button title="Use current delivery location" secondary onPress={async () => {
            try {
              setDeliveryLocation(await captureCurrentLocation());
              setErrorMessage('');
            } catch (error) {
              setErrorMessage(error.message || 'Unable to capture current location.');
            }
          }} />
          {deliveryLocation ? <Text style={styles.muted}>Location captured: {deliveryLocation.latitude}, {deliveryLocation.longitude}</Text> : <Text style={styles.muted}>Location is optional; enter the complete address above.</Text>}
          {errorMessage ? <Text style={checkoutStyles.error}>{errorMessage}</Text> : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>Order summary</Text>
          {cart.map((item) => (
            <View key={item.id} style={checkoutStyles.summaryRow}>
              <Text style={styles.productName}>{item.name} × {item.quantity || 1}</Text>
              <Text>₹{(item.price * (item.quantity || 1)).toLocaleString('en-IN')}</Text>
            </View>
          ))}
          <Text style={styles.total}>Current catalog estimate: ₹{total.toLocaleString('en-IN')}</Text>
          <Text style={styles.muted}>{PAYMENT_MODE === 'demo' ? 'The trusted backend recalculates and saves the product-price snapshot.' : 'The trusted backend recalculates the final payable amount.'}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>Payment option</Text>
          {PAYMENT_MODE === 'demo' ? (
            <>
              <View style={checkoutStyles.demoNotice}>
                <Text style={checkoutStyles.demoNoticeTitle}>Demo payment</Text>
                <Text style={styles.muted}>DEMO PAYMENT – No real money will be charged.</Text>
              </View>
              <Text style={styles.productName}>Simulation result</Text>
              <View style={styles.navRow}>
                <Button
                  title="Simulate success"
                  secondary={simulationResult !== 'success'}
                  onPress={() => setSimulationResult('success')}
                />
                <Button
                  title="Simulate failure"
                  secondary={simulationResult !== 'failure'}
                  onPress={() => setSimulationResult('failure')}
                />
              </View>
            </>
          ) : (
            <Text style={styles.productName}>Razorpay online payment</Text>
          )}
        </View>

        <Button
          title={submitting ? 'Placing order...' : 'Place Order'}
          onPress={placeOrder}
          disabled={submitting || cart.length === 0}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

function OrderConfirmationScreen({ navigation, route }) {
  const { orderId, paymentStatus, demo } = route.params || {};
  return <SafeAreaView style={styles.center}><View style={styles.card}><Text style={styles.title}>Order confirmed</Text><Text style={styles.body}>Your order has been recorded successfully.</Text><Text style={styles.productName}>Order ID</Text><Text selectable style={styles.body}>{orderId || 'Unavailable'}</Text><Text>Payment: {demo ? 'DEMO_PAID — simulated, no money charged' : paymentStatus || 'Verified'}</Text><Button title="View order history" onPress={() => navigation.replace('Orders')} /><Button title="Continue shopping" secondary onPress={() => navigation.replace('Shop')} /></View></SafeAreaView>;
}

function OrdersScreen() {
  const [orders, setOrders] = useState([]);
  const [productsById, setProductsById] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  useFocusEffect(useCallback(() => {
    let active = true;
    if (!firebaseConfigured || !auth.currentUser) {
      setLoading(false);
      setLoadError('Sign in to view your orders.');
      return () => { active = false; };
    }

    setLoading(true);
    setLoadError('');
    const userId = auth.currentUser.uid;
    Promise.all([
      getDocs(query(collection(db, 'orders'), where('userId', '==', userId))),
      getDocs(query(collection(db, 'demoOrders'), where('userId', '==', userId))),
      getDocs(collection(db, 'products')),
    ]).then(([regularOrders, demoOrders, products]) => {
      if (!active) return;
      setOrders(sortNewestFirst([
        ...regularOrders.docs.map((document) => ({ id: document.id, ...document.data(), isDemo: false })),
        ...demoOrders.docs.map((document) => ({ id: document.id, ...document.data(), isDemo: true })),
      ]));
      setProductsById(Object.fromEntries([...PRODUCTS, ...products.docs.map((document) => ({ id: document.id, ...document.data() }))].map((product) => [product.id, product])));
    }).catch((error) => {
      if (active) setLoadError(`Unable to load orders: ${error.message}`);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []));

  return (
    <SafeAreaView style={styles.screen}>
      <Text style={styles.title}>Order history</Text>
      {loading ? <Text style={styles.muted}>Loading your orders...</Text> : null}
      {loadError ? <Text style={checkoutStyles.error}>{loadError}</Text> : null}
      {!loading && !loadError && orders.length === 0 ? <Text style={styles.muted}>No orders yet. Orders appear here after checkout.</Text> : null}
      {!loading && !loadError && orders.length > 0 ? (
        <FlatList data={orders} keyExtractor={(order) => order.id} renderItem={({ item }) => {
          const estimate = item.isDemo ? (typeof item.total === 'number' ? item.total : null) : item.total;
          const purchasedItems = getPurchasedItems(item.itemSnapshot || item.items, productsById);
          return (
            <View style={styles.card}>
              <Text style={styles.productName}>Order #{item.id}</Text>
              <Text style={styles.muted}>{getOrderDateLabel(item.createdAt)}</Text>
              <Text>{item.status || 'Placed'}</Text>
              <Text style={item.isDemo ? checkoutStyles.demoBadge : styles.muted}>
                Payment: {item.isDemo ? 'DEMO_PAID — simulated, not a real payment' : item.paymentStatus === 'paid' ? 'PAID — verified' : 'Not verified'}
              </Text>
              <Text style={styles.productName}>Items</Text>
              {purchasedItems.length ? purchasedItems.map((product) => (
                <View key={product.id} style={styles.orderItemRow}>
                  <Image source={{ uri: product.image || productsById[product.id]?.image }} style={styles.orderItemImage} />
                  <View style={styles.orderItemDetails}><Text>{product.name} × {product.quantity}</Text><Text style={styles.muted}>{typeof product.price === 'number' ? `₹${product.price.toLocaleString('en-IN')} each` : 'Historical price unavailable'}</Text></View>
                </View>
              )) : <Text style={styles.muted}>Product details unavailable</Text>}
              {item.deliveryAddress ? <Text>Delivery: {item.deliveryAddress}</Text> : null}
              {item.contactNumber ? <Text>Contact: {item.contactNumber}</Text> : null}
              {estimate == null ? <Text style={styles.muted}>Total unavailable</Text> : (
                <Text>₹{estimate.toLocaleString('en-IN')}{item.isDemo ? ' • current catalog estimate' : ''}</Text>
              )}
            </View>
          );
        }} />
      ) : null}
    </SafeAreaView>
  );
}

function ServicesScreen() {
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [type, setType] = useState('Installation');
  const [preferredDate, setPreferredDate] = useState('');
  const [problemDescription, setProblemDescription] = useState('');
  const [location, setLocation] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [bookingError, setBookingError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    if (!firebaseConfigured || !auth.currentUser) {
      setLoadingBookings(false);
      setBookingError('Sign in to view service bookings.');
      return () => { active = false; };
    }
    setLoadingBookings(true);
    setBookingError('');
    getDocs(query(collection(db, 'serviceBookings'), where('userId', '==', auth.currentUser.uid)))
      .then((snapshot) => {
        if (active) {
          setBookings(sortNewestFirst(snapshot.docs.map((document) => ({
            id: document.id,
            ...document.data(),
          }))));
        }
      })
      .catch((error) => {
        if (active) setBookingError(`Unable to load service bookings: ${error.message}`);
      })
      .finally(() => {
        if (active) setLoadingBookings(false);
      });
    return () => { active = false; };
  }, []));

  const book = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const bookingDetails = { customerName, phone, address, type, preferredDate, problemDescription, location };
      const booking = await createServiceBooking(bookingDetails);
      setBookings((current) => sortNewestFirst([{
        id: booking.id,
        customerName: customerName.trim(),
        phone: normalizeIndianPhoneNumber(phone),
        type,
        address: address.trim(),
        preferredDate: preferredDate.trim(),
        problemDescription: problemDescription.trim(),
        location,
        userId: auth.currentUser.uid,
        status: 'Requested',
        createdAt: new Date(),
      }, ...current]));
      Alert.alert('Booking requested', 'Our service team will contact you.');
      setCustomerName('');
      setPhone('');
      setAddress('');
      setPreferredDate('');
      setProblemDescription('');
      setLocation(null);
    } catch (error) {
      Alert.alert('Booking unavailable', error.message);
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <SafeAreaView style={styles.screen}>
      <Text style={styles.title}>Book a service</Text>
      <Text style={styles.muted}>Installation, maintenance, and filter replacement.</Text>
      <View style={styles.card}>
        <Field value={customerName} onChangeText={setCustomerName} placeholder="Customer name" maxLength={100} />
        <Field value={phone} onChangeText={setPhone} placeholder="Mobile number" keyboardType="phone-pad" maxLength={16} />
        <Text style={styles.productName}>Service type</Text>
        <View style={styles.navRow}>
          <Button title="Installation" secondary onPress={() => setType('Installation')} />
          <Button title="Maintenance" secondary onPress={() => setType('Maintenance')} />
          <Button title="Filter Replacement" secondary onPress={() => setType('Filter Replacement')} />
        </View>
        <Field value={address} onChangeText={setAddress} placeholder="Delivery/service address" maxLength={300} />
        <Field value={preferredDate} onChangeText={setPreferredDate} placeholder="Preferred date (YYYY-MM-DD)" maxLength={10} />
        <Field value={problemDescription} onChangeText={setProblemDescription} placeholder="Describe the service requirement" maxLength={1000} />
        <Button title="Use current service location" secondary onPress={async () => {
          try {
            setLocation(await captureCurrentLocation());
            setBookingError('');
          } catch (error) {
            setBookingError(error.message || 'Unable to capture current location.');
          }
        }} />
        {location ? <Text style={styles.muted}>Location captured: {location.latitude}, {location.longitude}</Text> : null}
        <Button title={submitting ? 'Submitting booking...' : `Book ${type}`} onPress={book} disabled={submitting} />
      </View>
      <Text style={styles.heading}>My service bookings</Text>
      {loadingBookings ? <Text style={styles.muted}>Loading service bookings...</Text> : null}
      {bookingError ? <Text style={checkoutStyles.error}>{bookingError}</Text> : null}
      {!loadingBookings && !bookingError && bookings.length === 0 ? <Text style={styles.muted}>No service bookings yet.</Text> : null}
      {!loadingBookings && bookings.map((booking) => (
        <View key={booking.id} style={styles.card}>
          <Text style={styles.productName}>{booking.type || 'Service'} • #{booking.id}</Text>
          <Text>Status: {booking.status || 'Requested'}</Text>
          {booking.preferredDate ? <Text>Preferred date: {booking.preferredDate}</Text> : null}
          <Text>{getOrderDateLabel(booking.createdAt)}</Text>
          <Text>Address: {booking.address}</Text>
          {booking.problemDescription ? <Text>Requirement: {booking.problemDescription}</Text> : null}
        </View>
      ))}
    </SafeAreaView>
  );
}

function OrderStatusNotifications({ userId }) {
  useEffect(() => {
    const unsubscribeForCollection = (collectionName) => {
      let initialized = false;
      const previousStatuses = new Map();
      const ordersQuery = query(collection(db, collectionName), where('userId', '==', userId));

      return onSnapshot(ordersQuery, (snapshot) => {
        if (!initialized) {
          snapshot.forEach((order) => previousStatuses.set(order.id, order.data().status));
          initialized = true;
          return;
        }

        snapshot.docChanges().forEach((change) => {
          const status = change.doc.data().status;
          const previousStatus = previousStatuses.get(change.doc.id);
          previousStatuses.set(change.doc.id, status);
          if (change.type === 'modified' && previousStatus && status && status !== previousStatus) {
            Alert.alert('Order status updated', `Order #${change.doc.id.slice(0, 8)} is now ${status}.`);
          }
        });
      }, (error) => {
        Alert.alert('Order updates unavailable', error.message);
      });
    };

    const unsubscribeOrders = unsubscribeForCollection('orders');
    const unsubscribeDemoOrders = unsubscribeForCollection('demoOrders');
    return () => {
      unsubscribeOrders();
      unsubscribeDemoOrders();
    };
  }, [userId]);

  return null;
}

function ProfileScreen({ navigation }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState(auth.currentUser?.email || '');
  const [phone, setPhone] = useState('');
  const [addressInput, setAddressInput] = useState('');
  const [editingAddressIndex, setEditingAddressIndex] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useFocusEffect(useCallback(() => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setLoading(false);
      setErrorMessage('Sign in to view your profile.');
      return undefined;
    }

    let active = true;
    setLoading(true);
    setErrorMessage('');
    getDoc(doc(db, 'users', currentUser.uid)).then((snapshot) => {
      if (!active) return;
      const profile = snapshot.exists() ? snapshot.data() : {};
      setName(profile.name || currentUser.displayName || '');
      setEmail(currentUser.email || '');
      setPhone(profile.phone || '');
      setAddresses(Array.isArray(profile.savedAddresses)
        ? profile.savedAddresses.filter((address) => typeof address === 'string')
        : []);
    }).catch((error) => {
      if (active) setErrorMessage(`Could not load profile: ${error.message}`);
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => { active = false; };
  }, []));

  const persistProfile = async (nextAddresses = addresses) => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setErrorMessage('Sign in to save your profile.');
      return false;
    }
    const cleanName = name.trim();
    if (!cleanName || cleanName.length > 100) {
      setErrorMessage('Enter your name (up to 100 characters).');
      return false;
    }
    const normalizedPhone = normalizeIndianPhoneNumber(phone);
    if (!normalizedPhone) {
      setErrorMessage('Enter a valid Indian mobile number with 10 digits.');
      return false;
    }
    if (nextAddresses.length > 10 || nextAddresses.some((address) => address.length < 5 || address.length > 300)) {
      setErrorMessage('Saved addresses must be between 5 and 300 characters, with up to 10 addresses.');
      return false;
    }

    setSaving(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      await setDoc(doc(db, 'users', currentUser.uid), {
        name: cleanName,
        email: currentUser.email || '',
        phone: normalizedPhone,
        savedAddresses: nextAddresses,
        updatedAt: serverTimestamp(),
      }, { merge: true });
      setName(cleanName);
      setPhone(normalizedPhone);
      setAddresses(nextAddresses);
      setSuccessMessage('Profile saved.');
      return true;
    } catch (error) {
      setErrorMessage(`Could not save profile: ${error.message}`);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const addAddress = async () => {
    const address = addressInput.trim();
    if (address.length < 5 || address.length > 300) {
      setErrorMessage('Enter an address between 5 and 300 characters.');
      return;
    }
    if (addresses.length >= 10) {
      setErrorMessage('You can save up to 10 addresses.');
      return;
    }
    if (addresses.some((savedAddress, index) => index !== editingAddressIndex && savedAddress.toLowerCase() === address.toLowerCase())) {
      setErrorMessage('That address is already saved.');
      return;
    }
    const nextAddresses = editingAddressIndex == null
      ? [...addresses, address]
      : addresses.map((savedAddress, index) => index === editingAddressIndex ? address : savedAddress);
    if (await persistProfile(nextAddresses)) {
      setAddressInput('');
      setEditingAddressIndex(null);
    }
  };

  const removeAddress = (index) => {
    const nextAddresses = addresses.filter((_, addressIndex) => addressIndex !== index);
    persistProfile(nextAddresses).then((saved) => {
      if (saved) {
        setAddressInput('');
        setEditingAddressIndex(null);
      }
    });
  };

  const editAddress = (index) => {
    setAddressInput(addresses[index]);
    setEditingAddressIndex(index);
    setErrorMessage('');
    setSuccessMessage('');
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Profile</Text>
        {loading ? <Text style={styles.muted}>Loading profile...</Text> : null}
        <View style={styles.card}>
          <Text style={styles.productName}>Name</Text>
          <Field value={name} onChangeText={setName} placeholder="Your name" maxLength={100} />
          <Text style={styles.productName}>Email</Text>
          <Text style={styles.body}>{email || 'No email available'}</Text>
          <Text style={styles.productName}>Phone</Text>
          <Field value={phone} onChangeText={setPhone} placeholder="10-digit Indian mobile number" keyboardType="phone-pad" maxLength={16} />
          <Button title={saving ? 'Saving...' : 'Save profile'} onPress={() => persistProfile()} disabled={saving || loading} />
          {errorMessage ? <Text style={checkoutStyles.error}>{errorMessage}</Text> : null}
          {successMessage ? <Text style={styles.muted}>{successMessage}</Text> : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>Saved addresses</Text>
          {addresses.length === 0 ? <Text style={styles.muted}>No saved addresses yet.</Text> : null}
          {addresses.map((address, index) => (
            <View key={`${address}-${index}`} style={styles.listRow}>
              <Text style={[styles.body, { flex: 1, marginVertical: 0 }]}>{address}</Text>
              <Button title="Edit" secondary onPress={() => editAddress(index)} disabled={saving} />
              <Button title="Remove" secondary onPress={() => removeAddress(index)} disabled={saving} />
            </View>
          ))}
          <Field value={addressInput} onChangeText={setAddressInput} placeholder={editingAddressIndex == null ? 'Add an address (5-300 characters)' : 'Edit address (5-300 characters)'} maxLength={300} />
          <Button title={editingAddressIndex == null ? 'Save address' : 'Update address'} onPress={addAddress} disabled={saving || loading} />
          {editingAddressIndex != null ? <Button title="Cancel address edit" secondary onPress={() => { setAddressInput(''); setEditingAddressIndex(null); }} disabled={saving} /> : null}
        </View>

        <View style={styles.card}>
          <Button title="View order history" secondary onPress={() => navigation.navigate('Orders')} />
          <Text style={styles.muted}>Order status alerts appear while you are using the app. Background or closed-app push notifications are not enabled.</Text>
          <Button title="Log out" secondary onPress={() => firebaseConfigured && signOut(auth)} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export default function App() {
  const [user, setUser] = useState(undefined);
  const [cart, setCart] = useState([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  useEffect(() => firebaseConfigured ? onAuthStateChanged(auth, setUser) : setUser(null), []);
  useEffect(() => {
    if (!user || !firebaseConfigured) return undefined;
    registerForNotifications(Platform.OS).catch(() => {});
    return subscribeToNotificationEvents();
  }, [user?.uid]);
  useEffect(() => {
    let active = true;
    const storageKey = getCartStorageKey(user?.uid);
    if (!storageKey) {
      setCart([]);
      setCartHydrated(true);
      return () => { active = false; };
    }
    setCartHydrated(false);
    AsyncStorage.getItem(storageKey).then((stored) => {
      if (active) setCart(parseStoredCart(stored));
    }).catch(() => {
      if (active) setCart([]);
    }).finally(() => {
      if (active) setCartHydrated(true);
    });
    return () => { active = false; };
  }, [user?.uid]);
  useEffect(() => {
    const storageKey = getCartStorageKey(user?.uid);
    if (!storageKey || !cartHydrated) return undefined;
    AsyncStorage.setItem(storageKey, JSON.stringify(cart)).catch(() => {});
    return undefined;
  }, [user?.uid, cart, cartHydrated]);
  const value = {
    cart,
    total: getCartTotal(cart),
    addToCart: (product) => setCart((items) => addCartItem(items, product)),
    setCartQuantity: (id, quantity) => setCart((items) => setCartQuantity(items, id, quantity)),
    removeFromCart: (id) => setCart((items) => removeCartItem(items, id)),
    clearCart: () => setCart([]),
  };
  return (
    <CartContext.Provider value={value}>
      {user && firebaseConfigured ? <OrderStatusNotifications userId={user.uid} /> : null}
      <NavigationContainer>
        <StatusBar style="dark" />
        <Stack.Navigator>
          {user ? (
            <>
              <Stack.Screen name="Shop" component={ShopScreen} options={{ headerShown: false }} />
              <Stack.Screen name="Product" component={ProductScreen} />
              <Stack.Screen name="Cart" component={CartScreen} />
              <Stack.Screen name="Checkout" component={CheckoutScreen} />
              <Stack.Screen name="OrderConfirmation" component={OrderConfirmationScreen} options={{ title: 'Order confirmation' }} />
              <Stack.Screen name="Orders" component={OrdersScreen} />
              <Stack.Screen name="Services" component={ServicesScreen} />
              <Stack.Screen name="Profile" component={ProfileScreen} />
            </>
          ) : (
            <>
              <Stack.Screen name="Auth" component={AuthScreen} options={{ headerShown: false }} />
              <Stack.Screen name="DealerLogin" component={DealerLogin} options={{ title: 'Dealer login' }} />
            </>
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </CartContext.Provider>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: '#F7FAFC', padding: 16 }, center: { flex: 1, backgroundColor: '#F7FAFC', padding: 20 }, authContainer: { flex: 1, width: '100%', justifyContent: 'center' }, authScroll: { flexGrow: 1, justifyContent: 'center', paddingVertical: 16 }, logo: { fontSize: 42, fontWeight: '800', color: '#0B7285', textAlign: 'center' }, tagline: { textAlign: 'center', color: '#52606D', marginBottom: 24 }, header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }, navRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }, categoryScroller: { maxHeight: 58, marginBottom: 4 }, categoryRow: { gap: 6, paddingRight: 8 }, title: { fontSize: 28, fontWeight: '800', color: '#102A43', marginBottom: 8 }, heading: { fontSize: 24, fontWeight: '700', color: '#102A43', marginBottom: 16 }, body: { fontSize: 16, lineHeight: 25, color: '#243B53', marginVertical: 16 }, muted: { color: '#627D98' }, categoryLabel: { color: '#0B7285', textTransform: 'capitalize', fontSize: 12, fontWeight: '700', marginTop: 4 }, loadWarning: { color: '#9A3412', marginVertical: 6 }, input: { width: '100%', minHeight: 48, backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9E2EC', color: '#102A43', paddingHorizontal: 13, paddingVertical: 11, borderRadius: 10, marginBottom: 10 }, button: { backgroundColor: '#0B7285', paddingVertical: 11, paddingHorizontal: 14, borderRadius: 10, alignItems: 'center', marginVertical: 4 }, buttonText: { color: '#fff', fontWeight: '700' }, secondaryButton: { backgroundColor: '#E6FFFA' }, secondaryButtonText: { color: '#0B7285' }, disabled: { opacity: 0.5 }, card: { backgroundColor: '#fff', borderRadius: 16, padding: 18, marginVertical: 8, shadowColor: '#102A43', shadowOpacity: 0.08, shadowRadius: 10, elevation: 2 }, grid: { gap: 10 }, productCard: { backgroundColor: '#fff', borderRadius: 14, padding: 10, flex: 1, margin: 5 }, productImage: { width: '100%', height: 130, borderRadius: 10, backgroundColor: '#E6FFFA' }, heroImage: { width: '100%', height: 280, borderRadius: 18, backgroundColor: '#E6FFFA', marginBottom: 16 }, imageModal: { flex: 1, backgroundColor: '#000D', justifyContent: 'center', alignItems: 'center', padding: 16 }, zoomedImage: { width: '100%', height: '80%' }, imageModalHint: { color: '#fff', marginTop: 12 }, productName: { fontWeight: '700', color: '#102A43', marginTop: 8 }, orderItemRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 5 }, orderItemImage: { width: 48, height: 48, borderRadius: 8, backgroundColor: '#E6FFFA' }, orderItemDetails: { flex: 1 }, price: { fontSize: 18, fontWeight: '800', color: '#D9480F', marginVertical: 6 }, listRow: { backgroundColor: '#fff', padding: 14, borderRadius: 12, marginVertical: 5, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, quantityControls: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', maxWidth: 150 }, total: { fontSize: 22, fontWeight: '800', color: '#102A43', marginVertical: 12 } });

const checkoutStyles = StyleSheet.create({
  demoNotice: { backgroundColor: '#FFF3BF', borderColor: '#F08C00', borderWidth: 1, borderRadius: 10, padding: 12, marginVertical: 8 },
  demoNoticeTitle: { color: '#7C2D12', fontWeight: '800', marginBottom: 4 },
  demoBadge: { color: '#9A3412', fontWeight: '700' },
  error: { color: '#C92A2A', marginBottom: 8 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#E9ECEF' },
});
