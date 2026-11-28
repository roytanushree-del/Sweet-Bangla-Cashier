import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_BRANDING, INITIAL_PRODUCTS } from '../data/initialCatalog';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BrandingSettings,
  CartItem,
  isOwnerEmail,
  MAX_CANCEL_REASON_LENGTH,
  MAX_INSTRUCTIONS_LENGTH,
  MAX_LOGO_DATA_URL_LENGTH,
  MAX_OPERATOR_LABEL_LENGTH,
  MAX_PRODUCT_NAME_LENGTH,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PREAPPROVED_CASHIER_EMAIL,
  Product,
  ProductCategory,
  SevenGamePrediction,
  SevenGameState,
  STALL_ID,
  StaffMember,
  UserRole,
} from '../types/pos';

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) {
    return ts.toMillis();
  }
  if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

export async function ensureStaffProfile(user: User): Promise<StaffMember> {
  const path = `staff/${user.uid}`;
  const ref = doc(db, 'staff', user.uid);
  try {
    const isOwner = user.emailVerified && isOwnerEmail(user.email);
    const isNamasya =
      user.emailVerified && user.email?.toLowerCase() === PREAPPROVED_CASHIER_EMAIL.toLowerCase();

    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existing = snap.data() as StaffMember;
      if (isOwner && existing.role !== UserRole.ADMIN) {
        const nextLabel = isNamasya ? 'Namasya' : existing.operatorLabel || 'Admin';
        await updateDoc(ref, {
          role: UserRole.ADMIN,
          operatorLabel: nextLabel,
          updatedAt: serverTimestamp(),
        });
        return {
          ...existing,
          role: UserRole.ADMIN,
          operatorLabel: nextLabel,
        };
      }
      return existing;
    }

    const safeName = (user.displayName || user.email?.split('@')[0] || 'Stall Operator')
      .trim()
      .slice(0, 100);
    const safeLabel = (user.displayName?.split(' ')[0] || 'Operator')
      .trim()
      .slice(0, MAX_OPERATOR_LABEL_LENGTH);

    const payload = {
      uid: user.uid,
      email: (user.email || '').slice(0, 200),
      displayName: safeName || 'Stall Operator',
      operatorLabel: isNamasya ? 'Namasya' : isOwner ? 'Admin' : safeLabel || 'Operator',
      role: isOwner ? UserRole.ADMIN : UserRole.PENDING,
      requestedRole: isOwner ? UserRole.ADMIN : UserRole.CASHIER,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, payload);
    return {
      ...payload,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateOwnRequestedProfile(
  uid: string,
  operatorLabel: string,
  requestedRole: UserRole
): Promise<void> {
  const path = `staff/${uid}`;
  try {
    await updateDoc(doc(db, 'staff', uid), {
      operatorLabel: operatorLabel.trim().slice(0, MAX_OPERATOR_LABEL_LENGTH) || 'Operator',
      requestedRole,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateStaffRoleByAdmin(
  targetUid: string,
  role: UserRole,
  operatorLabel: string
): Promise<void> {
  const path = `staff/${targetUid}`;
  try {
    await updateDoc(doc(db, 'staff', targetUid), {
      role,
      operatorLabel: operatorLabel.trim().slice(0, MAX_OPERATOR_LABEL_LENGTH) || 'Operator',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function seedInitialCatalogIfEmpty(adminUid: string): Promise<void> {
  try {
    const productsQuery = query(collection(db, 'products'), where('stallId', '==', STALL_ID));
    const snapshot = await getDocs(productsQuery);
    if (snapshot.empty) {
      const batch = writeBatch(db);
      for (const item of INITIAL_PRODUCTS) {
        const ref = doc(db, 'products', item.id);
        batch.set(ref, {
          name: item.name,
          category: item.category,
          price: item.price,
          imageUrl: item.imageUrl,
          visualVariant: item.visualVariant,
          inStock: item.inStock,
          sortOrder: item.sortOrder,
          stallId: STALL_ID,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    const brandingRef = doc(db, 'settings', 'branding');
    const brandingSnap = await getDoc(brandingRef);
    if (!brandingSnap.exists()) {
      await setDoc(brandingRef, {
        ...DEFAULT_BRANDING,
        updatedByUid: adminUid,
        updatedAt: serverTimestamp(),
      });
    } else {
      const bData = brandingSnap.data();
      const legacyNums = ['9650409996', '9650409996@pbi'];
      const legacyUpis = ['9650409996@paytm', '9650409996@pbi'];
      if (
        legacyNums.includes(String(bData.paytmNumber || '')) ||
        legacyUpis.includes(String(bData.paytmUpiId || '')) ||
        !bData.paytmUpiId ||
        !('paytmQrDataUrl' in bData)
      ) {
        const nextPaytm = legacyNums.includes(String(bData.paytmNumber || ''))
          ? DEFAULT_BRANDING.paytmNumber
          : String(bData.paytmNumber || DEFAULT_BRANDING.paytmNumber);
        const nextUpi =
          !bData.paytmUpiId || legacyUpis.includes(String(bData.paytmUpiId))
            ? DEFAULT_BRANDING.paytmUpiId
            : String(bData.paytmUpiId);
        await updateDoc(brandingRef, {
          eventName: String(bData.eventName || DEFAULT_BRANDING.eventName),
          brandName: String(bData.brandName || DEFAULT_BRANDING.brandName),
          subtitle: String(bData.subtitle || DEFAULT_BRANDING.subtitle),
          paytmNumber: nextPaytm,
          paytmUpiId: nextUpi,
          paytmQrDataUrl: String(bData.paytmQrDataUrl || ''),
          logoDataUrl: String(bData.logoDataUrl || ''),
          updatedByUid: adminUid,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

export async function restoreDefaultMenu(adminUid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const item of INITIAL_PRODUCTS) {
      const ref = doc(db, 'products', item.id);
      batch.set(ref, {
        name: item.name,
        category: item.category,
        price: item.price,
        imageUrl: item.imageUrl,
        visualVariant: item.visualVariant,
        inStock: item.inStock,
        sortOrder: item.sortOrder,
        stallId: STALL_ID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();

    const brandingRef = doc(db, 'settings', 'branding');
    const brandingSnap = await getDoc(brandingRef);
    if (!brandingSnap.exists()) {
      await setDoc(brandingRef, {
        ...DEFAULT_BRANDING,
        updatedByUid: adminUid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

export function subscribeProducts(
  onChange: (products: Product[]) => void
): () => void {
  const path = 'products';
  const q = query(collection(db, path), where('stallId', '==', STALL_ID));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Product[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name || ''),
          category: data.category as ProductCategory,
          price: Number(data.price || 0),
          imageUrl: String(data.imageUrl || ''),
          visualVariant: String(data.visualVariant || 'default'),
          inStock: Boolean(data.inStock),
          sortOrder: Number(data.sortOrder || 0),
          stallId: String(data.stallId || STALL_ID),
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      });
      items.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
      onChange(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeOrders(onChange: (orders: Order[]) => void): () => void {
  const path = 'orders';
  const q = query(collection(db, path), where('stallId', '==', STALL_ID));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Order[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          orderNumber: String(data.orderNumber || ''),
          sequenceNumber: Number(data.sequenceNumber || 0),
          stallId: String(data.stallId || STALL_ID),
          items: Array.isArray(data.items) ? (data.items as OrderItem[]) : [],
          subtotal: Number(data.subtotal || 0),
          sevenGamePlayed: Boolean(data.sevenGamePlayed),
          sevenGamePrediction:
            (data.sevenGamePrediction as SevenGamePrediction) || SevenGamePrediction.NONE,
          sevenGameRoll1: Number(data.sevenGameRoll1 || 0),
          sevenGameRoll2: Number(data.sevenGameRoll2 || 0),
          sevenGameWon: Boolean(data.sevenGameWon),
          sevenGameEntryFee: Number(data.sevenGameEntryFee || 0),
          discountAmount: Number(data.discountAmount || 0),
          totalBill: Number(data.totalBill || 0),
          paymentMethod: data.paymentMethod as PaymentMethod,
          paymentStatus: data.paymentStatus as PaymentStatus,
          amountCollected: Number(data.amountCollected || 0),
          paytmVerified: Boolean(data.paytmVerified),
          orderStatus: data.orderStatus as OrderStatus,
          specialInstructions: String(data.specialInstructions || ''),
          cashierUid: String(data.cashierUid || ''),
          cashierName: String(data.cashierName || ''),
          updatedByUid: String(data.updatedByUid || ''),
          cancelReason: String(data.cancelReason || ''),
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      list.sort((a, b) => b.sequenceNumber - a.sequenceNumber || b.createdAtMs - a.createdAtMs);
      onChange(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeBranding(
  onChange: (settings: BrandingSettings) => void
): () => void {
  const path = 'settings/branding';
  return onSnapshot(
    doc(db, 'settings', 'branding'),
    (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        const paytmNum = String(d.paytmNumber || DEFAULT_BRANDING.paytmNumber);
        const fallbackUpi = paytmNum.includes('@') ? paytmNum : `${paytmNum}@ptsbi`;
        onChange({
          eventName: String(d.eventName || DEFAULT_BRANDING.eventName),
          brandName: String(d.brandName || DEFAULT_BRANDING.brandName),
          subtitle: String(d.subtitle || DEFAULT_BRANDING.subtitle),
          paytmNumber: paytmNum,
          paytmUpiId: String(d.paytmUpiId || fallbackUpi),
          paytmQrDataUrl: String(d.paytmQrDataUrl || ''),
          logoDataUrl: String(d.logoDataUrl || ''),
          updatedByUid: String(d.updatedByUid || ''),
          updatedAt: d.updatedAt,
        });
      } else {
        onChange(DEFAULT_BRANDING);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeStaffProfile(
  uid: string,
  onChange: (staff: StaffMember | null) => void
): () => void {
  const path = `staff/${uid}`;
  return onSnapshot(
    doc(db, 'staff', uid),
    (snap) => {
      if (snap.exists()) {
        onChange(snap.data() as StaffMember);
      } else {
        onChange(null);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeAllStaff(onChange: (staffList: StaffMember[]) => void): () => void {
  const path = 'staff';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const list = snap.docs.map((d) => d.data() as StaffMember);
      list.sort((a, b) => a.displayName.localeCompare(b.displayName));
      onChange(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export interface PlaceOrderParams {
  idempotencyOrderId: string;
  cart: CartItem[];
  subtotal: number;
  sevenGame: SevenGameState;
  sevenGameEntryFee: number;
  discountAmount: number;
  totalBill: number;
  paymentMethod: PaymentMethod;
  amountCollected: number;
  paytmVerified: boolean;
  specialInstructions: string;
  cashierUid: string;
  cashierName: string;
}

export function formatOrderNumber(cashierName: string, sequenceNumber: number): string {
  const normalizedCashier = cashierName.trim().toLowerCase();
  const operatorPrefix = normalizedCashier.startsWith('aishik')
    ? 'A'
    : normalizedCashier.startsWith('namasya')
      ? 'N'
      : '';
  return `SB-${operatorPrefix}${sequenceNumber}`;
}

export async function placeOrderTransaction(params: PlaceOrderParams): Promise<{
  orderId: string;
  orderNumber: string;
}> {
  const orderPath = `orders/${params.idempotencyOrderId}`;
  const orderRef = doc(db, 'orders', params.idempotencyOrderId);
  const counterRef = doc(db, 'counters', 'orders');

  const safeItems: OrderItem[] = params.cart.slice(0, 50).map((ci) => ({
    productId: ci.product.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128),
    name: ci.product.name.trim().slice(0, MAX_PRODUCT_NAME_LENGTH),
    category: ci.product.category,
    unitPrice: Number(ci.product.price),
    quantity: Math.max(1, Math.min(500, Math.floor(ci.quantity))),
    lineTotal: Number((ci.product.price * ci.quantity).toFixed(2)),
  }));

  try {
    return await runTransaction(db, async (transaction) => {
      const existingOrder = await transaction.get(orderRef);
      if (existingOrder.exists()) {
        const existingData = existingOrder.data();
        return {
          orderId: existingOrder.id,
          orderNumber: String(existingData.orderNumber),
        };
      }

      const counterSnap = await transaction.get(counterRef);
      const nextSequence = counterSnap.exists()
        ? Number(counterSnap.data().lastOrderNumber) + 1
        : 1001;
      const orderNumber = formatOrderNumber(params.cashierName, nextSequence);

      if (counterSnap.exists()) {
        transaction.update(counterRef, {
          lastOrderNumber: nextSequence,
          updatedAt: serverTimestamp(),
        });
      } else {
        transaction.set(counterRef, {
          lastOrderNumber: nextSequence,
          updatedAt: serverTimestamp(),
        });
      }

      const gameApplied = params.sevenGame.enabled;

      transaction.set(orderRef, {
        orderNumber,
        sequenceNumber: nextSequence,
        stallId: STALL_ID,
        items: safeItems,
        subtotal: Number(params.subtotal.toFixed(2)),
        sevenGamePlayed: gameApplied,
        sevenGamePrediction: gameApplied
          ? params.sevenGame.prediction
          : SevenGamePrediction.NONE,
        sevenGameRoll1: gameApplied ? params.sevenGame.roll1 : 0,
        sevenGameRoll2: gameApplied ? params.sevenGame.roll2 : 0,
        sevenGameWon: gameApplied ? params.sevenGame.won : false,
        sevenGameEntryFee: gameApplied ? params.sevenGameEntryFee : 0,
        discountAmount: Number(
          Math.min(params.subtotal, Math.max(0, params.discountAmount)).toFixed(2)
        ),
        totalBill: Number(Math.max(0, params.totalBill).toFixed(2)),
        paymentMethod: params.paymentMethod,
        paymentStatus: PaymentStatus.PAID,
        amountCollected: Number(Math.max(0, params.amountCollected).toFixed(2)),
        paytmVerified: params.paymentMethod === PaymentMethod.PAYTM ? Boolean(params.paytmVerified) : false,
        orderStatus: OrderStatus.ACTIVE,
        specialInstructions: params.specialInstructions.trim().slice(0, MAX_INSTRUCTIONS_LENGTH),
        cashierUid: params.cashierUid,
        cashierName: params.cashierName.trim().slice(0, 80) || 'Cashier',
        updatedByUid: params.cashierUid,
        cancelReason: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      return {
        orderId: orderRef.id,
        orderNumber,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, orderPath);
  }
}

export async function updateOrderStatus(
  orderId: string,
  orderStatus: OrderStatus,
  updatedByUid: string,
  cancelReason = ''
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      orderStatus,
      cancelReason: cancelReason.trim().slice(0, MAX_CANCEL_REASON_LENGTH),
      updatedByUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface AdminOrderUpdateInput {
  items: OrderItem[];
  sevenGamePlayed: boolean;
  sevenGameEntryFee: number;
  discountAmount: number;
  paymentMethod: PaymentMethod;
  orderStatus: OrderStatus;
  cashierName: string;
  specialInstructions: string;
  cancelReason: string;
}

export async function updateOrderByAdmin(
  orderId: string,
  input: AdminOrderUpdateInput,
  adminUid: string
): Promise<void> {
  const path = `orders/${orderId}`;
  const safeItems: OrderItem[] = input.items.slice(0, 50).map((item) => {
    const qty = Math.max(1, Math.min(500, Math.floor(Number(item.quantity) || 1)));
    const unitPrice = Math.max(0, Math.min(100000, Number(item.unitPrice) || 0));
    return {
      productId: String(item.productId || 'item')
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 128),
      name: String(item.name || 'Item').trim().slice(0, MAX_PRODUCT_NAME_LENGTH) || 'Item',
      category: item.category,
      unitPrice,
      quantity: qty,
      lineTotal: Number((unitPrice * qty).toFixed(2)),
    };
  });

  if (safeItems.length === 0) {
    throw new Error('Order must contain at least one item.');
  }

  const subtotal = Number(
    safeItems.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2)
  );
  const gameFee = input.sevenGamePlayed
    ? input.sevenGameEntryFee === 10
      ? 10
      : 5
    : 0;
  const discountAmount = Number(
    Math.min(subtotal, Math.max(0, Number(input.discountAmount) || 0)).toFixed(2)
  );
  const totalBill = Number(Math.max(0, subtotal + gameFee - discountAmount).toFixed(2));
  const isPaytm = input.paymentMethod === PaymentMethod.PAYTM;

  try {
    await updateDoc(doc(db, 'orders', orderId), {
      items: safeItems,
      subtotal,
      sevenGamePlayed: Boolean(input.sevenGamePlayed),
      sevenGameEntryFee: gameFee,
      discountAmount,
      totalBill,
      amountCollected: totalBill,
      paymentMethod: input.paymentMethod,
      paytmVerified: isPaytm,
      orderStatus: input.orderStatus,
      cashierName: input.cashierName.trim().slice(0, 80) || 'Cashier',
      specialInstructions: input.specialInstructions
        .trim()
        .slice(0, MAX_INSTRUCTIONS_LENGTH),
      cancelReason:
        input.orderStatus === OrderStatus.CANCELLED
          ? input.cancelReason.trim().slice(0, MAX_CANCEL_REASON_LENGTH)
          : '',
      updatedByUid: adminUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOrderByAdmin(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await deleteDoc(doc(db, 'orders', orderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAllOrdersAndResetCounter(): Promise<number> {
  const path = 'orders';
  try {
    const ordersQuery = query(collection(db, path), where('stallId', '==', STALL_ID));
    const snapshot = await getDocs(ordersQuery);
    const docs = snapshot.docs;

    const chunkSize = 450;
    for (let i = 0; i < docs.length; i += chunkSize) {
      const batch = writeBatch(db);
      const chunk = docs.slice(i, i + chunkSize);
      for (const d of chunk) {
        batch.delete(d.ref);
      }
      await batch.commit();
    }

    const counterRef = doc(db, 'counters', 'orders');
    const counterSnap = await getDoc(counterRef);
    if (counterSnap.exists()) {
      await deleteDoc(counterRef);
    }

    return docs.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createProduct(input: {
  name: string;
  category: ProductCategory;
  price: number;
  imageUrl: string;
  visualVariant: string;
  inStock: boolean;
  sortOrder: number;
}): Promise<void> {
  const safeId = `prod_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `products/${safeId}`;
  try {
    await setDoc(doc(db, 'products', safeId), {
      name: input.name.trim().slice(0, MAX_PRODUCT_NAME_LENGTH),
      category: input.category,
      price: Number(Math.max(0, input.price)),
      imageUrl: input.imageUrl.trim().slice(0, 500),
      visualVariant: input.visualVariant.trim().slice(0, 40) || 'default',
      inStock: Boolean(input.inStock),
      sortOrder: Number(input.sortOrder || 99),
      stallId: STALL_ID,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProduct(
  productId: string,
  updates: {
    name: string;
    category: ProductCategory;
    price: number;
    imageUrl: string;
    visualVariant: string;
    inStock: boolean;
    sortOrder: number;
  }
): Promise<void> {
  const path = `products/${productId}`;
  try {
    await updateDoc(doc(db, 'products', productId), {
      name: updates.name.trim().slice(0, MAX_PRODUCT_NAME_LENGTH),
      category: updates.category,
      price: Number(Math.max(0, updates.price)),
      imageUrl: updates.imageUrl.trim().slice(0, 500),
      visualVariant: updates.visualVariant.trim().slice(0, 40) || 'default',
      inStock: Boolean(updates.inStock),
      sortOrder: Number(updates.sortOrder || 99),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveBrandingSettings(
  settings: BrandingSettings,
  adminUid: string
): Promise<void> {
  const path = 'settings/branding';
  const ref = doc(db, 'settings', 'branding');
  const sanitizedLogo = settings.logoDataUrl.slice(0, MAX_LOGO_DATA_URL_LENGTH);
  const sanitizedQr = settings.paytmQrDataUrl.slice(0, MAX_LOGO_DATA_URL_LENGTH);
  const safePaytm = settings.paytmNumber.trim().slice(0, 20) || DEFAULT_BRANDING.paytmNumber;
  const fallbackUpi = safePaytm.includes('@') ? safePaytm : `${safePaytm}@ptsbi`;

  const payload = {
    eventName: settings.eventName.trim().slice(0, 80) || DEFAULT_BRANDING.eventName,
    brandName: settings.brandName.trim().slice(0, 80) || DEFAULT_BRANDING.brandName,
    subtitle: settings.subtitle.trim().slice(0, 120) || DEFAULT_BRANDING.subtitle,
    paytmNumber: safePaytm,
    paytmUpiId: settings.paytmUpiId.trim().slice(0, 100) || fallbackUpi,
    paytmQrDataUrl: sanitizedQr,
    logoDataUrl: sanitizedLogo,
    updatedByUid: adminUid,
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
