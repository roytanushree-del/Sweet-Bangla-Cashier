import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { LogOut, Upload } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AuthGate } from './components/AuthGate';
import { CashierView } from './components/CashierView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OrderHistoryView } from './components/OrderHistoryView';
import { PrepKitchenView } from './components/PrepKitchenView';
import { SeeOrdersView } from './components/SeeOrdersView';
import { DEFAULT_BRANDING, DEFAULT_EVENT_LOGO_PATH } from './data/initialCatalog';
import { auth, googleProvider, testConnection } from './lib/firebase';
import {
  ensureStaffProfile,
  seedInitialCatalogIfEmpty,
  subscribeAllStaff,
  subscribeBranding,
  subscribeOrders,
  subscribeProducts,
  subscribeStaffProfile,
  updateStaffRoleByAdmin,
} from './services/firestoreService';
import {
  BrandingSettings,
  isOwnerEmail,
  NavTab,
  Order,
  OrderStatus,
  PREAPPROVED_CASHIER_EMAIL,
  Product,
  StaffMember,
  UserRole,
} from './types/pos';

function AppShell() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [staffProfile, setStaffProfile] = useState<StaffMember | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [branding, setBranding] = useState<BrandingSettings>(DEFAULT_BRANDING);
  const [allStaff, setAllStaff] = useState<StaffMember[]>([]);

  const [activeTab, setActiveTab] = useState<NavTab>('cashier');
  const [adminSubTab, setAdminSubTab] = useState<'sales' | 'products' | 'branding' | 'staff'>('sales');

  // Startup connection validation
  useEffect(() => {
    void testConnection();
  }, []);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const profile = await ensureStaffProfile(user);
          setStaffProfile(profile);
          if (profile.role === UserRole.ADMIN) {
            await seedInitialCatalogIfEmpty(user.uid);
          }
        } catch (err) {
          console.error('Failed to initialize staff profile:', err);
        }
      } else {
        setStaffProfile(null);
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Subscribe to current user's live staff profile for role changes
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const unsub = subscribeStaffProfile(firebaseUser.uid, (nextStaff) => {
      if (nextStaff) {
        setStaffProfile(nextStaff);
      }
    });
    return () => unsub();
  }, [authReady, firebaseUser]);

  // Subscribe to branding for any verified user
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const unsub = subscribeBranding((nextBranding) => {
      setBranding(nextBranding);
    });
    return () => unsub();
  }, [authReady, firebaseUser]);

  const effectiveStaffProfile = useMemo(() => {
    if (!staffProfile) return null;
    if (firebaseUser?.emailVerified && isOwnerEmail(firebaseUser.email)) {
      return {
        ...staffProfile,
        role: UserRole.ADMIN,
      };
    }
    return staffProfile;
  }, [staffProfile, firebaseUser]);

  const isApproved = Boolean(
    effectiveStaffProfile &&
      (effectiveStaffProfile.role === UserRole.CASHIER ||
        effectiveStaffProfile.role === UserRole.PREP ||
        effectiveStaffProfile.role === UserRole.ADMIN)
  );

  // Real-time Firestore listeners for products & orders (only when authenticated & approved)
  useEffect(() => {
    if (!authReady || !firebaseUser || !isApproved) return;
    setLoadingProducts(true);
    setLoadingOrders(true);

    const unsubProducts = subscribeProducts((items) => {
      setProducts(items);
      setLoadingProducts(false);
    });
    const unsubOrders = subscribeOrders((list) => {
      setOrders(list);
      setLoadingOrders(false);
    });

    return () => {
      unsubProducts();
      unsubOrders();
    };
  }, [authReady, firebaseUser, isApproved]);

  // Real-time staff list for owners
  useEffect(() => {
    if (!authReady || !firebaseUser || !isOwnerEmail(firebaseUser.email)) {
      return;
    }
    const unsub = subscribeAllStaff((list) => {
      setAllStaff(list);
      for (const m of list) {
        if (isOwnerEmail(m.email) && m.role !== UserRole.ADMIN) {
          const fallbackLabel =
            m.email.toLowerCase() === PREAPPROVED_CASHIER_EMAIL.toLowerCase()
              ? 'Namasya'
              : m.operatorLabel || 'Admin';
          void updateStaffRoleByAdmin(m.uid, UserRole.ADMIN, fallbackLabel);
        }
      }
    });
    return () => unsub();
  }, [authReady, firebaseUser]);

  // Determine allowed tabs by role
  const availableTabs = useMemo(() => {
    if (!effectiveStaffProfile) return [];
    const role = effectiveStaffProfile.role;
    if (role === UserRole.ADMIN) {
      return [
        { id: 'cashier' as NavTab, label: 'Cashier' },
        { id: 'see_orders' as NavTab, label: 'See Orders' },
        { id: 'prep' as NavTab, label: 'Prep Kitchen' },
        { id: 'history' as NavTab, label: 'Order History' },
        { id: 'admin' as NavTab, label: 'Admin & Reports' },
      ];
    }
    if (role === UserRole.CASHIER) {
      return [
        { id: 'cashier' as NavTab, label: 'Cashier' },
        { id: 'see_orders' as NavTab, label: 'See Orders' },
        { id: 'history' as NavTab, label: 'Order History' },
      ];
    }
    if (role === UserRole.PREP) {
      return [
        { id: 'prep' as NavTab, label: 'Prep Kitchen' },
        { id: 'see_orders' as NavTab, label: 'See Orders' },
        { id: 'history' as NavTab, label: 'Order History' },
      ];
    }
    return [];
  }, [effectiveStaffProfile]);

  // Keep activeTab valid when role changes
  useEffect(() => {
    if (availableTabs.length > 0 && !availableTabs.some((t) => t.id === activeTab)) {
      setActiveTab(availableTabs[0].id);
    }
  }, [availableTabs, activeTab]);

  const activePrepCount = useMemo(
    () =>
      orders.filter(
        (o) => o.orderStatus === OrderStatus.ACTIVE || o.orderStatus === OrderStatus.ACCEPTED
      ).length,
    [orders]
  );

  const nextSequenceNumber = useMemo(
    () => orders.reduce((max, o) => Math.max(max, o.sequenceNumber || 1000), 1000) + 1,
    [orders]
  );

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google Sign-In failed. Please try again.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setProducts([]);
    setOrders([]);
    setAllStaff([]);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF6F0] flex items-center justify-center">
        <p className="text-sm font-medium text-[#5C4033]">Loading Sweet Bangla POS...</p>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <AuthGate
        mode="signin"
        branding={branding}
        authError={authError}
        onGoogleSignIn={handleGoogleSignIn}
        signingIn={signingIn}
      />
    );
  }

  if (!effectiveStaffProfile || !isApproved) {
    return (
      <AuthGate
        mode="pending"
        branding={branding}
        staffProfile={effectiveStaffProfile}
        onSignOut={handleSignOut}
      />
    );
  }

  const eventLogoSrc = branding.logoDataUrl || DEFAULT_EVENT_LOGO_PATH;

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#2A1812] flex flex-col">
      {/* Top Bar Contract: Single-row 3-zone Header */}
      <header className="md:sticky md:top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E5D8C8]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand wordmark + Raunaq-e-Virasat emblem */}
          <div className="flex items-center gap-3 shrink-0">
            <img
              src={eventLogoSrc}
              alt={branding.eventName}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-lg object-cover border border-[#E5D8C8] shrink-0 transition-transform duration-200 hover:scale-105"
            />
            <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#3B2219] whitespace-nowrap shrink-0">
              {branding.brandName}
            </span>
          </div>

          {/* Zone 2: Concise single-line navigation links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5C4033] overflow-x-auto">
            {availableTabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative py-5 transition-colors duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-[#0E5E63] font-semibold'
                      : 'text-[#5C4033] hover:text-[#2A1812]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.id === 'prep' && activePrepCount > 0 && (
                    <AnimatePresence mode="popLayout">
                      <motion.span
                        key={activePrepCount}
                        initial={{ scale: 0.75, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.75, opacity: 0 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 28 }}
                        className="inline-block ml-1 font-mono-tabular"
                      >
                        ({activePrepCount})
                      </motion.span>
                    </AnimatePresence>
                  )}
                  {isActive && (
                    <motion.span
                      layoutId="desktop-nav-indicator"
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#0E5E63] rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary user / sign-out action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleSignOut}
              title={`Signed in as ${effectiveStaffProfile.email}`}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#3B2219] bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg hover:bg-[#EFE6D8] active:scale-[0.97] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 text-[#6B4F43]" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Mobile Tab Strip */}
        <div className="md:hidden border-t border-[#EFE6D8] px-3 py-2 flex items-center gap-1.5 overflow-x-auto bg-[#FAF6F0]">
          {availableTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#FAF6F0]'
                    : 'bg-white text-[#5C4033] border border-[#E5D8C8]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobile-nav-pill"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    className="absolute inset-0 bg-[#3B2219] rounded-lg"
                  />
                )}
                <span className="relative z-10">
                  {tab.label}
                  {tab.id === 'prep' && activePrepCount > 0 ? ` (${activePrepCount})` : ''}
                </span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Event & Boutique Identity Sub-strip */}
      <div className="bg-gradient-to-r from-[#3B2219] via-[#4D2D21] to-[#3B2219] text-[#FAF6F0] border-b border-[#2A1812]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <span className="font-semibold text-[#D49A2A]">{branding.eventName}</span>
            <span aria-hidden="true" className="text-[#8C6D5E]">
              ·
            </span>
            <span className="text-[#E5D8C8]">{branding.subtitle}</span>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-[#E5D8C8]">
              Paytm: <span className="font-mono-tabular font-semibold text-white">{branding.paytmNumber}</span>
            </span>
            {effectiveStaffProfile.role === UserRole.ADMIN && (
              <button
                type="button"
                onClick={() => {
                  setAdminSubTab('branding');
                  setActiveTab('admin');
                }}
                className="inline-flex items-center gap-1.5 text-[#D49A2A] hover:text-white font-semibold cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Change Event Logo
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Active View */}
      <main className="flex-1 pb-20 lg:pb-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'cashier' && (
              <CashierView
                products={products}
                loadingProducts={loadingProducts}
                branding={branding}
                staff={effectiveStaffProfile}
                nextSequenceNumber={nextSequenceNumber}
                onGoToSeeOrders={() => setActiveTab('see_orders')}
                onGoToEditMenu={() => {
                  setAdminSubTab('products');
                  setActiveTab('admin');
                }}
              />
            )}

            {activeTab === 'see_orders' && (
              <SeeOrdersView
                orders={orders}
                loading={loadingOrders}
                products={products}
                staff={effectiveStaffProfile}
              />
            )}

            {activeTab === 'prep' && (
              <PrepKitchenView orders={orders} loading={loadingOrders} staff={effectiveStaffProfile} />
            )}

            {activeTab === 'history' && (
              <OrderHistoryView
                orders={orders}
                loading={loadingOrders}
                products={products}
                staff={effectiveStaffProfile}
              />
            )}

            {activeTab === 'admin' && effectiveStaffProfile.role === UserRole.ADMIN && (
              <AdminDashboardView
                orders={orders}
                products={products}
                branding={branding}
                staff={effectiveStaffProfile}
                allStaff={allStaff}
                activeSubTab={adminSubTab}
                onSubTabChange={setAdminSubTab}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
