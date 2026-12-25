import React, { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createUserWithEmailAndPassword, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { collection, getDocs, where, query } from 'firebase/firestore';
import { auth, db, firebaseConfigured } from './src/firebase';
import { PRODUCTS } from './src/data/products';
import { createOrder, createServiceBooking, loadProducts } from './src/services/firestore';
import { addCartItem, getCartTotal, removeCartItem, setCartQuantity } from './src/utils/cart';

const Stack = createNativeStackNavigator();
const CartContext = React.createContext(null);

function Button({ title, onPress, secondary = false, disabled = false }) {
  return <Pressable disabled={disabled} onPress={onPress} style={[styles.button, secondary && styles.secondaryButton, disabled && styles.disabled]}><Text style={[styles.buttonText, secondary && styles.secondaryButtonText]}>{title}</Text></Pressable>;
}

function Field({ value, onChangeText, placeholder, secureTextEntry = false, keyboardType = 'default' }) {
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor="#829AB1"
      secureTextEntry={secureTextEntry}
      keyboardType={keyboardType}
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
  return <Pressable style={styles.productCard} onPress={onPress}><Image source={{ uri: product.image }} style={styles.productImage} /><Text style={styles.productName}>{product.name}</Text><Text style={styles.muted}>{product.capacity} • {product.type}</Text><Text style={styles.price}>₹{product.price.toLocaleString('en-IN')}</Text><Button title="Add to cart" onPress={onAdd} /></Pressable>;
}

function ShopScreen({ navigation, route }) {
  const { addToCart } = React.useContext(CartContext); const [products, setProducts] = useState(PRODUCTS); const [search, setSearch] = useState('');
  useEffect(() => { loadProducts().then((items) => items.length && setProducts(items)).catch(() => {}); }, []);
  const filtered = useMemo(() => products.filter((p) => `${p.name} ${p.type} ${p.capacity}`.toLowerCase().includes(search.toLowerCase())), [products, search]);
  return <SafeAreaView style={styles.screen}><View style={styles.header}><View><Text style={styles.title}>Califnco</Text><Text style={styles.muted}>{route.params?.dealer ? 'Dealer mode' : 'Water purifiers for every home'}</Text></View><Button title="Cart" onPress={() => navigation.navigate('Cart')} /></View><View style={styles.navRow}><Button title="Orders" secondary onPress={() => navigation.navigate('Orders')} /><Button title="Services" secondary onPress={() => navigation.navigate('Services')} /><Button title="Profile" secondary onPress={() => navigation.navigate('Profile')} /></View><Field value={search} onChangeText={setSearch} placeholder="Search purifiers" /><FlatList data={filtered} numColumns={2} keyExtractor={(item) => item.id} contentContainerStyle={styles.grid} renderItem={({ item }) => <ProductCard product={item} onPress={() => navigation.navigate('Product', { product: item })} onAdd={() => addToCart(item)} />} /></SafeAreaView>;
}

function ProductScreen({ route }) { const { product } = route.params; const { addToCart } = React.useContext(CartContext); return <SafeAreaView style={styles.screen}><ScrollView><Image source={{ uri: product.image }} style={styles.heroImage} /><Text style={styles.title}>{product.name}</Text><Text style={styles.muted}>{product.type} • {product.capacity} • {product.warranty}</Text><Text style={styles.price}>₹{product.price.toLocaleString('en-IN')}</Text><Text style={styles.body}>{product.description}</Text><Button title="Add to cart" onPress={() => addToCart(product)} /></ScrollView></SafeAreaView>; }

function CartScreen({ navigation }) {
  const { cart, removeFromCart, setCartQuantity, total, clearCart } = React.useContext(CartContext);
  const checkout = async () => {
    if (!cart.length) return;
    if (!process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID || !process.env.EXPO_PUBLIC_RAZORPAY_ORDER_ENDPOINT) {
      Alert.alert('Payment unavailable', 'Online payment is not configured. The order was not placed.');
      return;
    }
    try {
      await createOrder(cart, total);
      clearCart();
      Alert.alert('Order placed', 'Your order was created in Firestore.');
      navigation.navigate('Orders');
    } catch (error) {
      Alert.alert('Checkout unavailable', error.message);
    }
  };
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
          <Text style={styles.total}>Total: ₹{total.toLocaleString('en-IN')}</Text>
          <Button title="Place order" onPress={checkout} />
          <Text style={styles.muted}>Online payment requires a configured Razorpay key and verified payment backend.</Text>
        </>
      )}
    </SafeAreaView>
  );
}

function OrdersScreen() { const [orders, setOrders] = useState([]); useEffect(() => { if (!firebaseConfigured || !auth.currentUser) return; getDocs(query(collection(db, 'orders'), where('userId', '==', auth.currentUser.uid))).then((snap) => setOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() })))).catch((error) => Alert.alert('Unable to load orders', error.message)); }, []); return <SafeAreaView style={styles.screen}><Text style={styles.title}>Order history</Text>{orders.length === 0 ? <Text style={styles.muted}>No orders yet. Orders appear here after checkout.</Text> : <FlatList data={orders} keyExtractor={(o) => o.id} renderItem={({ item }) => <View style={styles.card}><Text style={styles.productName}>Order #{item.id.slice(0, 8)}</Text><Text>₹{item.total?.toLocaleString('en-IN')} • {item.status || 'Placed'}</Text></View>} />}</SafeAreaView>; }

function ServicesScreen() {
  const [address, setAddress] = useState('');
  const [type, setType] = useState('Installation');
  const book = async () => {
    if (address.trim().length < 5) {
      Alert.alert('Invalid address', 'Enter a complete delivery/service address.');
      return;
    }
    try {
      await createServiceBooking({ type, address });
      Alert.alert('Booking requested', 'Our service team will contact you.');
      setAddress('');
    } catch (error) {
      Alert.alert('Booking unavailable', error.message);
    }
  };
  return (
    <SafeAreaView style={styles.screen}>
      <Text style={styles.title}>Book a service</Text>
      <Text style={styles.muted}>Installation, maintenance, and filter replacement.</Text>
      <View style={styles.card}>
        <Text style={styles.productName}>Service type</Text>
        <View style={styles.navRow}>
          <Button title="Installation" secondary onPress={() => setType('Installation')} />
          <Button title="Maintenance" secondary onPress={() => setType('Maintenance')} />
          <Button title="Filter Replacement" secondary onPress={() => setType('Filter Replacement')} />
        </View>
        <Field value={address} onChangeText={setAddress} placeholder="Delivery/service address" />
        <Button title={`Book ${type}`} onPress={book} />
      </View>
    </SafeAreaView>
  );
}

function ProfileScreen() { return <SafeAreaView style={styles.screen}><Text style={styles.title}>Profile</Text><View style={styles.card}><Text style={styles.productName}>{auth.currentUser?.email || 'Guest'}</Text><Text style={styles.muted}>Delivery addresses and account preferences are stored in Firebase when configured.</Text><Button title="Log out" secondary onPress={() => firebaseConfigured && signOut(auth)} /></View></SafeAreaView>; }

export default function App() {
  const [user, setUser] = useState(undefined);
  const [cart, setCart] = useState([]);
  useEffect(() => firebaseConfigured ? onAuthStateChanged(auth, setUser) : setUser(null), []);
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
      <NavigationContainer>
        <StatusBar style="dark" />
        <Stack.Navigator>
          {user ? (
            <>
              <Stack.Screen name="Shop" component={ShopScreen} options={{ headerShown: false }} />
              <Stack.Screen name="Product" component={ProductScreen} />
              <Stack.Screen name="Cart" component={CartScreen} />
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

const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: '#F7FAFC', padding: 16 }, center: { flex: 1, backgroundColor: '#F7FAFC', padding: 20 }, authContainer: { flex: 1, width: '100%', justifyContent: 'center' }, authScroll: { flexGrow: 1, justifyContent: 'center', paddingVertical: 16 }, logo: { fontSize: 42, fontWeight: '800', color: '#0B7285', textAlign: 'center' }, tagline: { textAlign: 'center', color: '#52606D', marginBottom: 24 }, header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }, navRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }, title: { fontSize: 28, fontWeight: '800', color: '#102A43', marginBottom: 8 }, heading: { fontSize: 24, fontWeight: '700', color: '#102A43', marginBottom: 16 }, body: { fontSize: 16, lineHeight: 25, color: '#243B53', marginVertical: 16 }, muted: { color: '#627D98' }, input: { width: '100%', minHeight: 48, backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9E2EC', color: '#102A43', paddingHorizontal: 13, paddingVertical: 11, borderRadius: 10, marginBottom: 10 }, button: { backgroundColor: '#0B7285', paddingVertical: 11, paddingHorizontal: 14, borderRadius: 10, alignItems: 'center', marginVertical: 4 }, buttonText: { color: '#fff', fontWeight: '700' }, secondaryButton: { backgroundColor: '#E6FFFA' }, secondaryButtonText: { color: '#0B7285' }, disabled: { opacity: 0.5 }, card: { backgroundColor: '#fff', borderRadius: 16, padding: 18, marginVertical: 8, shadowColor: '#102A43', shadowOpacity: 0.08, shadowRadius: 10, elevation: 2 }, grid: { gap: 10 }, productCard: { backgroundColor: '#fff', borderRadius: 14, padding: 10, flex: 1, margin: 5 }, productImage: { width: '100%', height: 130, borderRadius: 10, backgroundColor: '#E6FFFA' }, heroImage: { width: '100%', height: 280, borderRadius: 18, backgroundColor: '#E6FFFA', marginBottom: 16 }, productName: { fontWeight: '700', color: '#102A43', marginTop: 8 }, price: { fontSize: 18, fontWeight: '800', color: '#D9480F', marginVertical: 6 }, listRow: { backgroundColor: '#fff', padding: 14, borderRadius: 12, marginVertical: 5, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, quantityControls: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', maxWidth: 150 }, total: { fontSize: 22, fontWeight: '800', color: '#102A43', marginVertical: 12 } });
