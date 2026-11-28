export enum UserRole {
  PENDING = 'pending',
  CASHIER = 'cashier',
  PREP = 'prep',
  ADMIN = 'admin',
}

export enum ProductCategory {
  CHOCOLATES = 'Chocolates',
  BENGALI_SWEETS = 'Bengali Sweets',
  SAVOURIES = 'Savouries',
}

export enum PaymentMethod {
  CASH = 'cash',
  PAYTM = 'paytm',
}

export enum PaymentStatus {
  PAID = 'paid',
}

export enum OrderStatus {
  ACTIVE = 'active',
  ACCEPTED = 'accepted',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export enum SevenGamePrediction {
  NONE = 'none',
  BELOW_7 = 'below7',
  EXACT_7 = 'exact7',
  ABOVE_7 = 'above7',
}

export type NavTab = 'cashier' | 'see_orders' | 'prep' | 'history' | 'admin';

export const STALL_ID = 'sweet_bangla';
export const BOOTSTRAPPED_ADMIN_EMAIL = 'roy.tanushree@gmail.com';
export const PREAPPROVED_CASHIER_EMAIL = 'namasyatherockstar@gmail.com';
export const OWNER_EMAILS = [BOOTSTRAPPED_ADMIN_EMAIL, PREAPPROVED_CASHIER_EMAIL] as const;

export function isOwnerEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return OWNER_EMAILS.some((owner) => owner.toLowerCase() === normalized);
}

export const DEFAULT_PAYTM_NUMBER = '9650409996@ptsbi';
export const SEVEN_GAME_ENTRY_FEE = 5;
export const SEVEN_GAME_DISCOUNT_RATE = 0.05;
export const MAX_SEVEN_GAME_DISCOUNT = 10;
export const BILL_DISCOUNT_OPTIONS = [0, 5, 10, 15] as const;
export type BillDiscountPercent = (typeof BILL_DISCOUNT_OPTIONS)[number];

export const MAX_PRODUCT_NAME_LENGTH = 100;
export const MAX_INSTRUCTIONS_LENGTH = 300;
export const MAX_CANCEL_REASON_LENGTH = 200;
export const MAX_OPERATOR_LABEL_LENGTH = 60;
export const MAX_LOGO_DATA_URL_LENGTH = 200000;

export interface StaffMember {
  uid: string;
  email: string;
  displayName: string;
  operatorLabel: string;
  role: UserRole;
  requestedRole: UserRole;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  price: number;
  imageUrl: string;
  visualVariant: string;
  inStock: boolean;
  sortOrder: number;
  stallId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface OrderItem {
  productId: string;
  name: string;
  category: ProductCategory;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  sequenceNumber: number;
  stallId: string;
  items: OrderItem[];
  subtotal: number;
  sevenGamePlayed: boolean;
  sevenGamePrediction: SevenGamePrediction;
  sevenGameRoll1: number;
  sevenGameRoll2: number;
  sevenGameWon: boolean;
  sevenGameEntryFee: number;
  discountAmount: number;
  totalBill: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  amountCollected: number;
  paytmVerified: boolean;
  orderStatus: OrderStatus;
  specialInstructions: string;
  cashierUid: string;
  cashierName: string;
  updatedByUid: string;
  cancelReason: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface BrandingSettings {
  eventName: string;
  brandName: string;
  subtitle: string;
  paytmNumber: string;
  paytmUpiId: string;
  paytmQrDataUrl: string;
  logoDataUrl: string;
  updatedByUid?: string;
  updatedAt?: unknown;
}

export interface SevenGameState {
  enabled: boolean;
  played: boolean;
  prediction: SevenGamePrediction;
  roll1: number;
  roll2: number;
  won: boolean;
}
