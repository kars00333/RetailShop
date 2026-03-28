import React, { useEffect, useLayoutEffect, useState } from 'react';
import { Check, Moon, ShoppingBag, Sun } from 'lucide-react';
import Storefront from './components/Storefront';
import { CartSidebar, CheckoutModal, ReceiptModal } from './components/StoreModals';
import AdminPanel from './components/AdminPanel';
import { API_URL, INITIAL_PRODUCTS, getTaxRate } from './lib/config';

const THEME_STORAGE_KEY = 'chazen-theme';

function getInitialDarkMode() {
  if (typeof window === 'undefined') return false;

  const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (savedTheme === 'dark') return true;
  if (savedTheme === 'light') return false;

  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function applyTheme(isDark) {
  if (typeof document === 'undefined') return;

  document.documentElement.classList.toggle('dark', isDark);
  document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
}

export default function App() {
  const [view, setView] = useState('store');
  const [darkMode, setDarkMode] = useState(getInitialDarkMode);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState(null);
  const [cartAnim, setCartAnim] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState(null);
  const [usingBackend, setUsingBackend] = useState(true);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > window.innerHeight * 0.6);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const normalizeOrder = (order) => ({
    ...order,
    items: (order.items || []).map((item) => ({
      ...item,
      name: item.name || 'Unknown Item',
    })),
    createdAt: order.created_at
      ? new Date(order.created_at)
      : order.createdAt
      ? new Date(order.createdAt)
      : null,
  });

  const sortOrdersNewestFirst = (nextOrders) =>
    [...nextOrders].sort((a, b) => {
      const aTime = a.createdAt instanceof Date ? a.createdAt.getTime() : new Date(a.createdAt || 0).getTime();
      const bTime = b.createdAt instanceof Date ? b.createdAt.getTime() : new Date(b.createdAt || 0).getTime();
      return bTime - aTime;
    });

 useEffect(() => {
  const fetchData = async () => {
    let backendOk = true;

    // PRODUCTS
    try {
      const res = await fetch(`${API_URL}/products`, { cache: 'no-store' });
      const data = await res.json();
      setProducts(data.length ? data : INITIAL_PRODUCTS);
    } catch (err) {
      console.warn("Products failed");
      setProducts(INITIAL_PRODUCTS);
      backendOk = false;
    }

    // ORDERS
    try {
      const res = await fetch(`${API_URL}/orders`, { cache: 'no-store' });
      const data = await res.json();
      setOrders(sortOrdersNewestFirst(data.map(normalizeOrder)));
    } catch (err) {
      console.warn("Orders failed");
      backendOk = false;
    }

    setUsingBackend(backendOk);
  };

  fetchData();
}, []);

  useLayoutEffect(() => {
    applyTheme(darkMode);
    window.localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const toggleDarkMode = () => {
    setDarkMode((current) => {
      const next = !current;
      applyTheme(next);
      window.localStorage.setItem(THEME_STORAGE_KEY, next ? 'dark' : 'light');
      return next;
    });
  };

  const addToCart = (product) => {
    const isDrink = product.type === 'Drink/Snack';
    if (!isDrink && product.stock <= 0) return;

    setCart((prev) => {
      const ex = prev.find((item) => item.id === product.id);
      if (ex) {
        return prev.map((item) =>
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { ...product, quantity: 1 }];
    });

    setCartAnim(true);
    setTimeout(() => setCartAnim(false), 300);
    showToast(`${product.name} added to bag`);
  };

  const updateCartQty = (id, delta) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const newQty = Math.max(1, item.quantity + delta);
          const p = products.find((product) => product.id === id);
          const isDrink = p.type === 'Drink/Snack';
          if (!isDrink && delta > 0 && newQty > p.stock) {
            showToast(`Max stock reached for ${p.name}`);
            return item;
          }
          return { ...item, quantity: newQty };
        }
        return item;
      })
    );
  };

  const removeFromCart = (id) => setCart((prev) => prev.filter((item) => item.id !== id));

const placeOrder = async (customerInfo, channel = 'Online', orderItems = cart) => {
  const subtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shipping = channel === 'POS' || subtotal >= 45 ? 0 : 4.99;
  const taxRate =
    channel === 'POS'
      ? 0.0825
      : customerInfo.state
      ? getTaxRate(customerInfo.state)
      : 0.05;

  const tax = subtotal * taxRate;
  const total = subtotal + shipping + tax;

  const newOrder = {
    items: orderItems.map(item => ({
      id: item.id,
      name: item.name || item.title || "Unknown Item",
      price: Number(item.price) || 0,
      quantity: Number(item.quantity) || 1,
      category: item.category || "",
      type: item.type || ""
    })),
    total,
    subtotal,
    shipping,
    tax,
    customer: customerInfo,
    status: channel === 'POS' ? 'Completed' : 'Pending',
    channel,
    createdAt: new Date().toISOString(),
  };

  try {
    let savedOrder = null;

    if (usingBackend) {
      const response = await fetch(`${API_URL}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newOrder),
      });

      if (!response.ok) {
        const err = await response.text();
        console.error("❌ POST FAILED:", err);
        throw new Error("Order failed");
      }

      savedOrder = await response.json();
      const normalizedSavedOrder = normalizeOrder(savedOrder);

      setOrders((prev) =>
        sortOrdersNewestFirst([
          normalizedSavedOrder,
          ...prev.filter((order) => order.id !== normalizedSavedOrder.id),
        ])
      );

      const res = await fetch(`${API_URL}/orders`, { cache: 'no-store' });
      const fresh = await res.json();
      setOrders(sortOrdersNewestFirst(fresh.map(normalizeOrder)));
    } else {
      savedOrder = {
        ...newOrder,
        id: `temp_${Date.now()}`,
        createdAt: new Date(newOrder.createdAt)
      };

      setOrders((prev) => sortOrdersNewestFirst([normalizeOrder(savedOrder), ...prev]));
    }

    // ✅ update stock
    setProducts((prevProducts) =>
      prevProducts.map((p) => {
        const inOrder = orderItems.find((item) => item.id === p.id);
        if (inOrder && p.type !== 'Drink/Snack') {
          return { ...p, stock: Math.max(0, p.stock - inOrder.quantity) };
        }
        return p;
      })
    );

    // ✅ reset UI
    if (channel === 'Online') {
      setCart([]);
      setIsCheckoutOpen(false);
      setIsCartOpen(false);
    }

    showToast('Order completed successfully!');

    if (savedOrder) {
      setReceiptOrder({
        ...savedOrder,
        createdAt: savedOrder.created_at
          ? new Date(savedOrder.created_at)
          : savedOrder.createdAt
          ? new Date(savedOrder.createdAt)
          : new Date(newOrder.createdAt)
      });
    }

    return true;
  } catch (e) {
    console.error(e);
    showToast('Error placing order.');
    return false;
  }
};

  const isStoreHeroNav = view === 'store' && !scrolled && !darkMode;

  return (
    <div className="app-shell selection:bg-[var(--acc)] selection:text-[var(--acc-tx)] min-h-[100svh] pb-[env(safe-area-inset-bottom)] font-sans relative flex flex-col">
      <div className={`premium-toast fixed top-6 left-1/2 -translate-x-1/2 glass border border-[var(--bdrm)] shadow-heavy px-5 py-3 rounded-full text-[13px] font-medium text-[var(--tx)] z-[999] transition-all duration-500 flex items-center gap-2 ${toastMsg ? 'translate-y-0 opacity-100' : '-translate-y-4 opacity-0 pointer-events-none'}`}>
        <div className="w-5 h-5 rounded-full bg-[var(--grn)] text-white flex items-center justify-center shrink-0"><Check className="w-3 h-3" /></div>
        {toastMsg}
      </div>

      <nav
        className={`premium-nav fixed top-3 left-3 right-3 md:top-4 md:left-8 md:right-8 z-50 h-[58px] sm:h-[56px] md:h-[60px] rounded-[20px] md:rounded-2xl flex items-center justify-between px-3 sm:px-3 md:px-7 transition-all duration-500 ${
          isStoreHeroNav
            ? 'border border-[rgba(26,23,18,0.08)] shadow-[0_12px_36px_rgba(34,28,20,0.14)]'
            : 'glass border border-[var(--bdr)] shadow-soft'
        }`}
        style={isStoreHeroNav ? { background: 'rgba(253,252,249,0.78)', backdropFilter: 'blur(18px)' } : {}}
      >
        <h1
          className="text-[15px] sm:text-[17px] md:text-[21px] font-serif font-semibold tracking-[0.02em] cursor-pointer flex items-center gap-1 hover:opacity-70 transition-all shrink-0 text-[var(--tx)]"
          onClick={() => setView('store')}
        >
          Chazen <span className="italic font-light hidden sm:inline text-[var(--acc)]">Tea</span>
        </h1>

        <div className={`flex p-0.5 rounded-full border shrink-0 ${isStoreHeroNav ? 'bg-[rgba(255,255,255,0.52)] border-[rgba(26,23,18,0.08)]' : 'bg-[var(--surf2)] border-[var(--bdr)]'}`}>
          <button onClick={() => setView('store')} className={`px-3 sm:px-4 md:px-5 py-2 md:py-1.5 rounded-full text-[12px] md:text-[12px] font-semibold transition-all ${view === 'store' ? 'bg-[var(--surf)] text-[var(--tx)] shadow-soft' : 'text-[var(--tx2)] hover:text-[var(--tx)]'}`}>Store</button>
          <button onClick={() => setView('admin')} className={`px-3 sm:px-4 md:px-5 py-2 md:py-1.5 rounded-full text-[12px] md:text-[12px] font-semibold transition-all ${view === 'admin' ? 'bg-[var(--surf)] text-[var(--tx)] shadow-soft' : 'text-[var(--tx2)] hover:text-[var(--tx)]'}`}>Admin</button>
        </div>

        <div className="flex items-center gap-1.5 md:gap-3 shrink-0">
          <button
            onClick={toggleDarkMode}
            className={`flex w-9 h-9 sm:w-9 sm:h-9 rounded-full border items-center justify-center transition-all active:scale-95 ${isStoreHeroNav ? 'border-[rgba(26,23,18,0.08)] bg-[rgba(255,255,255,0.52)] text-[var(--tx2)] hover:text-[var(--tx)]' : 'border-[var(--bdrm)] bg-[var(--surf2)] text-[var(--tx3)] hover:text-[var(--tx)]'}`}
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>

          <button
            onClick={() => setIsCartOpen(true)}
            className={`relative px-3 sm:px-4 md:px-5 py-2.5 md:py-2 rounded-full text-[12px] md:text-[12px] font-semibold tracking-wide hover:opacity-90 transition-all active:scale-95 flex items-center gap-1.5 shadow-soft ${isStoreHeroNav ? 'bg-[var(--acc)] text-[var(--acc-tx)]' : 'bg-[var(--tx)] text-[var(--bg)]'}`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Bag</span>
            {cart.length > 0 && (
              <span className={`absolute -top-1.5 -right-1.5 w-[18px] h-[18px] rounded-full bg-[var(--acc)] text-[var(--acc-tx)] text-[10px] font-bold flex items-center justify-center shadow-soft border-2 ${isStoreHeroNav ? 'border-[var(--surf)]' : 'border-[var(--surf)]'} ${cartAnim ? 'animate-pop' : ''}`}>
                {cart.reduce((s, i) => s + i.quantity, 0)}
              </span>
            )}
          </button>
        </div>
      </nav>

      <div className={`flex-1 flex flex-col ${view === 'admin' ? 'pt-[68px] md:pt-[76px]' : ''}`}>
        {view === 'store' ? (
          <Storefront products={products} addToCart={addToCart} />
        ) : (
          <AdminPanel
            products={products}
            orders={orders}
            setProducts={setProducts}
            setOrders={setOrders}
            placeOrder={placeOrder}
            darkMode={darkMode}
            showToast={showToast}
            setReceiptOrder={setReceiptOrder}
            usingBackend={usingBackend}
            API_URL={API_URL}
          />
        )}
      </div>

      <CartSidebar isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} cart={cart} updateQty={updateCartQty} removeItem={removeFromCart} onCheckout={() => setIsCheckoutOpen(true)} />
      {isCheckoutOpen && <CheckoutModal cart={cart} onClose={() => setIsCheckoutOpen(false)} onSubmit={placeOrder} />}
      {receiptOrder && <ReceiptModal order={receiptOrder} onClose={() => setReceiptOrder(null)} />}
    </div>
  );
}
