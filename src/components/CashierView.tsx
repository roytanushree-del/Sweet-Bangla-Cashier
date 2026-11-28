import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Dices,
  Download,
  Edit3,
  Maximize2,
  Minus,
  Percent,
  Plus,
  QrCode,
  Search,
  Share2,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { QRCodeSVG } from 'qrcode.react';
import { DEFAULT_PAYTM_QR_PATH } from '../data/initialCatalog';
import { formatOrderNumber, placeOrderTransaction } from '../services/firestoreService';
import {
  BILL_DISCOUNT_OPTIONS,
  BillDiscountPercent,
  BrandingSettings,
  CartItem,
  MAX_INSTRUCTIONS_LENGTH,
  PaymentMethod,
  Product,
  ProductCategory,
  SEVEN_GAME_ENTRY_FEE,
  SevenGamePrediction,
  StaffMember,
  UserRole,
} from '../types/pos';
import { ProductArtwork } from './ProductArtwork';

interface CashierViewProps {
  products: Product[];
  loadingProducts: boolean;
  branding: BrandingSettings;
  staff: StaffMember;
  nextSequenceNumber: number;
  onGoToSeeOrders: () => void;
  onGoToEditMenu?: () => void;
}

const CATEGORIES: Array<'All' | ProductCategory> = [
  'All',
  ProductCategory.CHOCOLATES,
  ProductCategory.BENGALI_SWEETS,
  ProductCategory.SAVOURIES,
];

function makeOrderIdempotencyKey(): string {
  return `ord_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export const CashierView: React.FC<CashierViewProps> = ({
  products,
  loadingProducts,
  branding,
  staff,
  nextSequenceNumber,
  onGoToSeeOrders,
  onGoToEditMenu,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [operatorName, setOperatorName] = useState<string>(
    staff.operatorLabel === 'Admin' ? 'Aishik' : staff.operatorLabel || 'Aishik'
  );
  const upcomingOrderNumber = useMemo(
    () => formatOrderNumber(operatorName, nextSequenceNumber),
    [operatorName, nextSequenceNumber]
  );
  const aishikOrderPreview = formatOrderNumber('Aishik', nextSequenceNumber);
  const namasyaOrderPreview = formatOrderNumber('Namasya', nextSequenceNumber);
  const [specialInstructions, setSpecialInstructions] = useState('');

  // Optional THE SEVEN GAME & Discount state during bill
  const [billDiscountPercent, setBillDiscountPercent] = useState<BillDiscountPercent>(0);
  const [sevenGameSelected, setSevenGameSelected] = useState(false);

  // Payment state
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(PaymentMethod.CASH);
  const [cashCollectedInput, setCashCollectedInput] = useState<string>('');
  const [paytmVerified, setPaytmVerified] = useState(false);
  const [copiedPaytm, setCopiedPaytm] = useState(false);
  const [useStaticQrImage, setUseStaticQrImage] = useState(false);
  const [customerQrModalOpen, setCustomerQrModalOpen] = useState(false);
  const [qrExportNotice, setQrExportNotice] = useState<string | null>(null);
  const qrSvgContainerRef = useRef<HTMLDivElement | null>(null);

  // Submission & feedback state
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => makeOrderIdempotencyKey());
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [lastPlacedOrder, setLastPlacedOrder] = useState<{
    orderNumber: string;
    totalBill: number;
    paymentMethod: PaymentMethod;
  } | null>(null);

  // Mobile cart drawer state
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat = selectedCategory === 'All' || p.category === selectedCategory;
      const matchesQuery = !q || p.name.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [products, searchQuery, selectedCategory]);

  const cartQtyById = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cart) {
      map.set(item.product.id, item.quantity);
    }
    return map;
  }, [cart]);

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [cart]
  );

  const totalItemCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const billDiscountAmount = useMemo(
    () => Number(((subtotal * billDiscountPercent) / 100).toFixed(2)),
    [subtotal, billDiscountPercent]
  );

  const appliedGameFee = sevenGameSelected ? SEVEN_GAME_ENTRY_FEE : 0;
  const appliedDiscount = useMemo(
    () => Number(Math.min(subtotal, billDiscountAmount).toFixed(2)),
    [subtotal, billDiscountAmount]
  );

  const finalTotal = useMemo(
    () => Number(Math.max(0, subtotal + appliedGameFee - appliedDiscount).toFixed(2)),
    [subtotal, appliedGameFee, appliedDiscount]
  );

  const effectiveCashCollected = useMemo(() => {
    if (cashCollectedInput.trim() === '') return finalTotal;
    const parsed = Number(cashCollectedInput);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  }, [cashCollectedInput, finalTotal]);

  const cashChangeDue = useMemo(
    () => Math.max(0, Number((effectiveCashCollected - finalTotal).toFixed(2))),
    [effectiveCashCollected, finalTotal]
  );

  const resolvedUpiId = useMemo(() => {
    if (branding.paytmUpiId && branding.paytmUpiId.trim()) {
      return branding.paytmUpiId.trim();
    }
    return branding.paytmNumber.includes('@')
      ? branding.paytmNumber.trim()
      : `${branding.paytmNumber.trim()}@ptsbi`;
  }, [branding.paytmUpiId, branding.paytmNumber]);

  const upiPayUri = useMemo(() => {
    const payeeName = branding.brandName || 'SWEET BANGLA';
    return `upi://pay?pa=${encodeURIComponent(resolvedUpiId)}&pn=${encodeURIComponent(
      payeeName
    )}&am=${finalTotal.toFixed(2)}&cu=INR&tn=${encodeURIComponent(
      `Order ${upcomingOrderNumber}`
    )}`;
  }, [resolvedUpiId, branding.brandName, finalTotal, upcomingOrderNumber]);

  const isDynamicQrActive = !branding.paytmQrDataUrl && !useStaticQrImage;

  const resetCheckoutSecurity = () => {
    setPaytmVerified(false);
    setSubmitError(null);
  };

  const addToCart = (product: Product) => {
    if (!product.inStock) return;
    resetCheckoutSecurity();
    setLastPlacedOrder(null);
    setCart((prev) => {
      const existing = prev.find((ci) => ci.product.id === product.id);
      if (existing) {
        return prev.map((ci) =>
          ci.product.id === product.id ? { ...ci, quantity: ci.quantity + 1 } : ci
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateQuantity = (productId: string, delta: number) => {
    resetCheckoutSecurity();
    setCart((prev) =>
      prev
        .map((ci) =>
          ci.product.id === productId ? { ...ci, quantity: ci.quantity + delta } : ci
        )
        .filter((ci) => ci.quantity > 0)
    );
  };

  const removeFromCart = (productId: string) => {
    resetCheckoutSecurity();
    setCart((prev) => prev.filter((ci) => ci.product.id !== productId));
  };

  const clearCart = () => {
    setCart([]);
    setSpecialInstructions('');
    setBillDiscountPercent(0);
    setSevenGameSelected(false);
    setCashCollectedInput('');
    setPaytmVerified(false);
    setSubmitError(null);
    setIdempotencyKey(makeOrderIdempotencyKey());
  };

  const handleSelectSevenGame = (selected: boolean) => {
    setPaytmVerified(false);
    setSevenGameSelected(selected);
  };

  const handleCopyPaytm = async () => {
    try {
      await navigator.clipboard.writeText(branding.paytmNumber);
      setCopiedPaytm(true);
      setTimeout(() => setCopiedPaytm(false), 1800);
    } catch {
      // Clipboard unavailable in constrained context
    }
  };

  const buildQrCardPngBlob = async (): Promise<Blob | null> => {
    const width = 640;
    const height = 820;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Card background
    ctx.fillStyle = '#FAF6F0';
    ctx.fillRect(0, 0, width, height);

    // Top chocolate banner
    ctx.fillStyle = '#3B2219';
    ctx.fillRect(0, 0, width, 128);

    ctx.fillStyle = '#D49A2A';
    ctx.font = '600 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText((branding.eventName || 'RAUNAQ-E-VIRASAT').toUpperCase(), width / 2, 42);

    ctx.fillStyle = '#FAF6F0';
    ctx.font = '700 32px serif';
    ctx.fillText(branding.brandName || 'SWEET BANGLA', width / 2, 84);

    ctx.fillStyle = '#E5D8C8';
    ctx.font = '500 16px sans-serif';
    ctx.fillText(`Order #${upcomingOrderNumber}`, width / 2, 112);

    // White inner card
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#D1E7E8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(44, 154, width - 88, height - 210, 20);
    ctx.fill();
    ctx.stroke();

    // Amount pill inside card
    ctx.fillStyle = '#EEF6F6';
    ctx.beginPath();
    ctx.roundRect(120, 178, width - 240, 88, 14);
    ctx.fill();

    ctx.fillStyle = '#0E5E63';
    ctx.font = '700 16px sans-serif';
    ctx.fillText('AMOUNT TO BE PAID', width / 2, 208);

    ctx.fillStyle = '#0A464A';
    ctx.font = '700 40px monospace';
    ctx.fillText(`₹${finalTotal.toFixed(2)}`, width / 2, 250);

    // Draw QR image onto canvas
    let qrImgSrc: string | null = null;
    let revokeObjUrl: string | null = null;

    if (isDynamicQrActive && qrSvgContainerRef.current) {
      const svgEl = qrSvgContainerRef.current.querySelector('svg');
      if (svgEl) {
        const serialized = new XMLSerializer().serializeToString(svgEl);
        const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
        revokeObjUrl = URL.createObjectURL(svgBlob);
        qrImgSrc = revokeObjUrl;
      }
    } else if (branding.paytmQrDataUrl) {
      qrImgSrc = branding.paytmQrDataUrl;
    } else {
      qrImgSrc = DEFAULT_PAYTM_QR_PATH;
    }

    if (qrImgSrc) {
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = () => {
          const maxBox = 350;
          const scale = Math.min(maxBox / img.width, maxBox / img.height);
          const drawW = img.width * scale;
          const drawH = img.height * scale;
          ctx.drawImage(img, (width - drawW) / 2, 290 + (maxBox - drawH) / 2, drawW, drawH);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = qrImgSrc!;
      });
    }

    if (revokeObjUrl) {
      URL.revokeObjectURL(revokeObjUrl);
    }

    // Bottom UPI details
    ctx.fillStyle = '#0A464A';
    ctx.font = '700 20px monospace';
    ctx.fillText(resolvedUpiId, width / 2, 682);

    ctx.fillStyle = '#5C4033';
    ctx.font = '500 16px sans-serif';
    ctx.fillText('Scan with Paytm, GPay, PhonePe or any UPI app', width / 2, 718);

    ctx.fillStyle = '#8C6D5E';
    ctx.font = '500 14px sans-serif';
    ctx.fillText(`Paytm No: ${branding.paytmNumber}`, width / 2, 744);

    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });
  };

  const handleDownloadQrCard = async () => {
    const blob = await buildQrCardPngBlob();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sweet-bangla-${upcomingOrderNumber}-rs${finalTotal.toFixed(0)}.png`;
    a.click();
    URL.revokeObjectURL(url);
    setQrExportNotice(`Downloaded QR card showing ₹${finalTotal.toFixed(2)}`);
    setTimeout(() => setQrExportNotice(null), 2500);
  };

  const handleShareQrCard = async () => {
    const shareText = `Sweet Bangla · Order #${upcomingOrderNumber}\nAmount to Pay: ₹${finalTotal.toFixed(
      2
    )}\nUPI ID: ${resolvedUpiId}`;

    const blob = await buildQrCardPngBlob();
    if (blob && typeof navigator !== 'undefined' && navigator.share) {
      const file = new File(
        [blob],
        `sweet-bangla-${upcomingOrderNumber}-rs${finalTotal.toFixed(0)}.png`,
        { type: 'image/png' }
      );
      try {
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `Pay ₹${finalTotal.toFixed(2)} - Sweet Bangla`,
            text: shareText,
            files: [file],
          });
          return;
        }
        await navigator.share({
          title: `Pay ₹${finalTotal.toFixed(2)} - Sweet Bangla`,
          text: shareText,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
      }
    }

    // Fallback: download PNG with amount & copy summary text
    await handleDownloadQrCard();
    try {
      await navigator.clipboard.writeText(shareText);
      setQrExportNotice(`QR image downloaded & ₹${finalTotal.toFixed(2)} details copied`);
      setTimeout(() => setQrExportNotice(null), 2800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const canPlaceOrder =
    cart.length > 0 &&
    !submitting &&
    (paymentMethod === PaymentMethod.CASH
      ? effectiveCashCollected >= finalTotal
      : paytmVerified === true);

  const handlePlaceOrder = async () => {
    if (!canPlaceOrder) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const amountCollected =
        paymentMethod === PaymentMethod.CASH ? effectiveCashCollected : finalTotal;

      const result = await placeOrderTransaction({
        idempotencyOrderId: idempotencyKey,
        cart,
        subtotal,
        sevenGame: {
          enabled: sevenGameSelected,
          played: sevenGameSelected,
          prediction: SevenGamePrediction.NONE,
          roll1: 0,
          roll2: 0,
          won: false,
        },
        sevenGameEntryFee: appliedGameFee,
        discountAmount: appliedDiscount,
        totalBill: finalTotal,
        paymentMethod,
        amountCollected,
        paytmVerified: paymentMethod === PaymentMethod.PAYTM ? paytmVerified : false,
        specialInstructions,
        cashierUid: staff.uid,
        cashierName: operatorName,
      });

      setLastPlacedOrder({
        orderNumber: result.orderNumber,
        totalBill: finalTotal,
        paymentMethod,
      });
      clearCart();
      setMobileCartOpen(false);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? 'Could not place order. Please check connection and try again.'
          : 'Failed to place order.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const renderCartAndCheckout = (scope: 'desktop' | 'mobile') => (
    <div className="flex flex-col h-full">
      {/* Cashier Operator & Cart Header */}
      <div className="p-4 border-b border-[#E5D8C8] flex items-center justify-between gap-3">
        <div>
          <div className="flex items-baseline gap-2">
            <h2 className="font-display text-lg font-bold text-[#3B2219]">Current Bill</h2>
            <span className="text-xs font-bold font-mono-tabular text-[#0E5E63]">
              #{upcomingOrderNumber}
            </span>
          </div>
          <p className="text-xs text-[#6B4F43] tabular-nums">
            {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'} in order
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor={`operator-select-${scope}`} className="sr-only">
            Active Operator
          </label>
          <select
            id={`operator-select-${scope}`}
            value={operatorName}
            onChange={(e) => setOperatorName(e.target.value)}
            className="text-xs font-semibold text-[#3B2219] bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-[#0E5E63] transition-colors"
          >
            <option value="Aishik">Aishik ({aishikOrderPreview})</option>
            <option value="Namasya">Namasya ({namasyaOrderPreview})</option>
            {staff.operatorLabel &&
              staff.operatorLabel !== 'Aishik' &&
              staff.operatorLabel !== 'Namasya' && (
                <option value={staff.operatorLabel}>
                  {staff.operatorLabel} ({formatOrderNumber(staff.operatorLabel, nextSequenceNumber)})
                </option>
              )}
          </select>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={clearCart}
              title="Clear cart"
              className="p-1.5 text-[#8C6D5E] hover:text-[#9B2C2C] active:scale-90 transition-all cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Cart & Payment */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Optional THE SEVEN GAME OPTION during bill (Yes / No) */}
        <div className="border border-[#D49A2A]/60 rounded-xl bg-[#FAF6F0] p-3.5 space-y-2.5 shadow-xs transition-colors">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Dices
                className={`w-4 h-4 text-[#D49A2A] shrink-0 transition-transform duration-300 ${
                  sevenGameSelected ? 'rotate-12 scale-110' : ''
                }`}
              />
              <div>
                <span className="block text-xs font-bold tracking-wide text-[#3B2219]">
                  THE SEVEN GAME OPTION
                </span>
                <span className="block text-[11px] text-[#6B4F43]">
                  Optional · Adds ₹{SEVEN_GAME_ENTRY_FEE} to the bill
                </span>
              </div>
            </div>
            <AnimatePresence>
              {sevenGameSelected && (
                <motion.span
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.85 }}
                  transition={{ type: 'spring', stiffness: 450, damping: 28 }}
                  className="text-xs font-bold font-mono-tabular text-[#B57B14]"
                >
                  +₹{SEVEN_GAME_ENTRY_FEE}.00
                </motion.span>
              )}
            </AnimatePresence>
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white border border-[#E5D8C8]">
            {[
              { selected: false, label: 'No' },
              { selected: true, label: `Seven Game (+₹${SEVEN_GAME_ENTRY_FEE})` },
            ].map((opt) => {
              const isActive = sevenGameSelected === opt.selected;
              return (
                <button
                  key={String(opt.selected)}
                  type="button"
                  onClick={() => handleSelectSevenGame(opt.selected)}
                  className={`relative py-2 px-3 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? opt.selected
                        ? 'text-[#2A1812]'
                        : 'text-[#FAF6F0]'
                      : 'text-[#5C4033] hover:text-[#2A1812]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId={`seven-game-pill-${scope}`}
                      transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                      className={`absolute inset-0 rounded-lg shadow-xs ${
                        opt.selected ? 'bg-[#D49A2A]' : 'bg-[#3B2219]'
                      }`}
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bill Discount Option (None / 5% / 10% / 15%) */}
        <div className="border border-[#DFD1C0] rounded-xl bg-white p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Percent
                className={`w-4 h-4 text-[#0E5E63] shrink-0 transition-transform duration-300 ${
                  billDiscountPercent > 0 ? 'rotate-12 scale-110' : ''
                }`}
              />
              <div>
                <span className="block text-xs font-bold tracking-wide text-[#3B2219]">
                  Discount Option
                </span>
                <span className="block text-[11px] text-[#6B4F43]">
                  Optional · Choose 5%, 10%, or 15% off
                </span>
              </div>
            </div>
            <AnimatePresence>
              {billDiscountPercent > 0 && subtotal > 0 && (
                <motion.span
                  key={billDiscountAmount}
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.85 }}
                  transition={{ type: 'spring', stiffness: 450, damping: 28 }}
                  className="text-xs font-bold font-mono-tabular text-[#0E5E63]"
                >
                  -₹{billDiscountAmount.toFixed(2)}
                </motion.span>
              )}
            </AnimatePresence>
          </div>

          <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-[#FAF6F0] border border-[#E5D8C8]">
            {BILL_DISCOUNT_OPTIONS.map((pct) => {
              const active = billDiscountPercent === pct;
              return (
                <button
                  key={pct}
                  type="button"
                  onClick={() => {
                    setBillDiscountPercent(pct);
                    resetCheckoutSecurity();
                  }}
                  className={`relative py-2 px-2 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    active ? 'text-white' : 'text-[#5C4033] hover:text-[#2A1812]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId={`discount-pill-${scope}`}
                      transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-[#0E5E63] shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{pct === 0 ? 'None' : `${pct}%`}</span>
                </button>
              );
            })}
          </div>
        </div>

        {cart.length === 0 ? (
          <div className="py-8 text-center">
            <ShoppingBag className="w-8 h-8 text-[#C5B19B] mx-auto mb-2 animate-gentle-float" />
            <p className="text-sm font-medium text-[#5C4033]">Cart is empty</p>
            <p className="text-xs text-[#8C6D5E] mt-1">
              Tap any sweet, chocolate, or savoury card to add it to the bill.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#EFE6D8]">
            <AnimatePresence initial={false}>
              {cart.map(({ product, quantity }) => (
                <motion.div
                  key={product.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#2A1812] truncate">
                      {product.name}
                    </p>
                    <p className="text-xs text-[#6B4F43] font-mono-tabular">
                      ₹{product.price} × {quantity} = ₹{(product.price * quantity).toFixed(0)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateQuantity(product.id, -1)}
                      aria-label={`Decrease ${product.name}`}
                      className="w-8 h-8 flex items-center justify-center rounded-lg border border-[#DFD1C0] bg-[#FAF6F0] text-[#3B2219] hover:bg-[#EFE6D8] active:scale-95 transition-all duration-150 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-7 text-center text-sm font-bold font-mono-tabular text-[#2A1812]">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(product.id, 1)}
                      aria-label={`Increase ${product.name}`}
                      className="w-8 h-8 flex items-center justify-center rounded-lg border border-[#DFD1C0] bg-[#FAF6F0] text-[#3B2219] hover:bg-[#EFE6D8] active:scale-95 transition-all duration-150 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeFromCart(product.id)}
                      aria-label={`Remove ${product.name}`}
                      className="w-8 h-8 flex items-center justify-center rounded-lg text-[#8C6D5E] hover:text-[#9B2C2C] hover:bg-[#FDF2F2] active:scale-95 transition-all duration-150 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}

        {/* Special Instructions */}
        {cart.length > 0 && (
          <div>
            <label
              htmlFor="special-instructions"
              className="block text-xs font-medium text-[#5C4033] mb-1.5"
            >
              Special Packing / Kitchen Note (optional)
            </label>
            <input
              id="special-instructions"
              type="text"
              value={specialInstructions}
              onChange={(e) => setSpecialInstructions(e.target.value)}
              maxLength={MAX_INSTRUCTIONS_LENGTH}
              placeholder="e.g. Separate chutney, gift box..."
              className="w-full px-3 py-2 text-sm bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg focus:outline-none focus:border-[#0E5E63] transition-colors"
            />
          </div>
        )}

        {/* Bill Summary */}
        {(cart.length > 0 || billDiscountPercent > 0 || sevenGameSelected) && (
          <div className="space-y-1.5 text-sm border-t border-[#EFE6D8] pt-3">
            <div className="flex justify-between text-[#5C4033]">
              <span>Items Subtotal</span>
              <span className="font-mono-tabular">₹{subtotal.toFixed(2)}</span>
            </div>
            {billDiscountPercent > 0 && (
              <div className="flex justify-between text-[#0E5E63] font-medium">
                <span>Bill Discount ({billDiscountPercent}%)</span>
                <span className="font-mono-tabular">- ₹{billDiscountAmount.toFixed(2)}</span>
              </div>
            )}
            {appliedGameFee > 0 && (
              <div className="flex justify-between text-[#5C4033]">
                <span>The Seven Game</span>
                <span className="font-mono-tabular">+ ₹{appliedGameFee.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-bold text-[#2A1812] pt-2 border-t border-[#E5D8C8]">
              <span>Total Payable</span>
              <motion.span
                key={finalTotal}
                initial={{ opacity: 0.4, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="font-mono-tabular text-lg text-[#3B2219]"
              >
                ₹{finalTotal.toFixed(2)}
              </motion.span>
            </div>
          </div>
        )}

        {/* Payment Method Selection */}
        {cart.length > 0 && (
          <div className="space-y-3 border-t border-[#EFE6D8] pt-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6B4F43]">
              Payment Method
            </p>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#FAF6F0] border border-[#E5D8C8]">
              {[
                { id: PaymentMethod.CASH, label: 'Option A: Cash', bg: 'bg-[#3B2219] text-[#FAF6F0]' },
                { id: PaymentMethod.PAYTM, label: 'Option B: Paytm', bg: 'bg-[#0E5E63] text-white' },
              ].map((m) => {
                const isActive = paymentMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setPaymentMethod(m.id);
                      setPaytmVerified(false);
                    }}
                    className={`relative py-2.5 px-3 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                      isActive ? (m.id === PaymentMethod.CASH ? 'text-[#FAF6F0]' : 'text-white') : 'text-[#5C4033] hover:text-[#2A1812]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId={`payment-pill-${scope}`}
                        transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                        className={`absolute inset-0 rounded-lg shadow-xs ${
                          m.id === PaymentMethod.CASH ? 'bg-[#3B2219]' : 'bg-[#0E5E63]'
                        }`}
                      />
                    )}
                    <span className="relative z-10">{m.label}</span>
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait">
              {paymentMethod === PaymentMethod.CASH ? (
                <motion.div
                  key="cash-panel"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="p-3 rounded-xl bg-[#FAF6F0] border border-[#E5D8C8] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`cash-collected-${scope}`}
                      className="text-xs font-medium text-[#5C4033]"
                    >
                      Cash Collected (₹)
                    </label>
                    <button
                      type="button"
                      onClick={() => setCashCollectedInput(String(finalTotal))}
                      className="text-xs font-semibold text-[#0E5E63] hover:underline cursor-pointer"
                    >
                      Exact ₹{finalTotal.toFixed(0)}
                    </button>
                  </div>
                  <input
                    id={`cash-collected-${scope}`}
                    type="number"
                    min={0}
                    step="1"
                    value={cashCollectedInput}
                    placeholder={String(finalTotal)}
                    onChange={(e) => setCashCollectedInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-[#DFD1C0] rounded-lg focus:outline-none focus:border-[#0E5E63]"
                  />
                  {effectiveCashCollected < finalTotal ? (
                    <p className="text-xs text-[#9B2C2C] font-medium">
                      Collected amount is less than ₹{finalTotal.toFixed(2)}.
                    </p>
                  ) : (
                    cashChangeDue > 0 && (
                      <p className="text-xs text-[#0E5E63] font-semibold font-mono-tabular">
                        Change to return: ₹{cashChangeDue.toFixed(2)}
                      </p>
                    )
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="paytm-panel"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="p-3.5 rounded-xl bg-[#F0F7F7] border border-[#B8D8DA] space-y-3"
                >
                  {/* Scannable Paytm / UPI QR Code */}
                  <div className="flex flex-col items-center text-center bg-white border border-[#D1E7E8] rounded-xl p-3.5">
                    <div className="w-full rounded-lg bg-[#EEF6F6] border border-[#CFE4E5] px-3 py-2 mb-3">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#0E5E63]">
                        Amount to Pay
                      </p>
                      <motion.p
                        key={finalTotal}
                        initial={{ opacity: 0.5, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.16 }}
                        className="text-2xl font-bold font-mono-tabular text-[#0A464A] leading-tight"
                      >
                        ₹{finalTotal.toFixed(2)}
                      </motion.p>
                    </div>

                    {branding.paytmQrDataUrl ? (
                      <img
                        src={branding.paytmQrDataUrl}
                        alt={`Paytm QR for ${branding.paytmNumber}`}
                        referrerPolicy="no-referrer"
                        className="w-44 h-44 object-contain rounded-lg animate-soft-pop"
                      />
                    ) : useStaticQrImage && resolvedUpiId === '9650409996@ptsbi' ? (
                      <img
                        src={DEFAULT_PAYTM_QR_PATH}
                        alt="Paytm UPI QR 9650409996@ptsbi"
                        referrerPolicy="no-referrer"
                        className="w-48 h-auto max-h-60 object-contain rounded-lg animate-soft-pop"
                      />
                    ) : (
                      <div
                        ref={qrSvgContainerRef}
                        className="relative p-2.5 bg-white rounded-xl border border-[#D1E7E8] overflow-hidden"
                      >
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute left-2 right-2 top-2 h-0.5 bg-gradient-to-r from-transparent via-[#0E5E63]/45 to-transparent animate-scan-sweep"
                        />
                        <QRCodeSVG
                          value={upiPayUri}
                          size={164}
                          bgColor="#FFFFFF"
                          fgColor="#0A464A"
                          level="M"
                        />
                      </div>
                    )}

                  <p className="text-xs font-semibold text-[#0A464A] mt-2">
                    Scan with Paytm or any UPI app · Order{' '}
                    <span className="font-mono-tabular font-bold">{upcomingOrderNumber}</span>
                  </p>
                  <p className="text-[11px] text-[#0E5E63] font-medium mt-0.5">
                    {isDynamicQrActive
                      ? `QR auto-fills ₹${finalTotal.toFixed(2)} when scanned`
                      : `Customer enters ₹${finalTotal.toFixed(2)} in UPI app`}
                  </p>
                  <p className="text-xs text-[#5C4033] font-mono-tabular mt-1">
                    {resolvedUpiId}
                  </p>

                  {/* QR Customer Display, Share & Download Actions */}
                  <div className="w-full grid grid-cols-3 gap-1.5 mt-3 pt-2.5 border-t border-[#E6F1F2]">
                    <button
                      type="button"
                      onClick={() => setCustomerQrModalOpen(true)}
                      className="inline-flex items-center justify-center gap-1 px-2 py-1.5 bg-[#0E5E63] text-white text-[11px] font-semibold rounded-lg hover:bg-[#0A464A] transition-colors cursor-pointer"
                    >
                      <Maximize2 className="w-3 h-3" />
                      Large QR
                    </button>
                    <button
                      type="button"
                      onClick={handleShareQrCard}
                      className="inline-flex items-center justify-center gap-1 px-2 py-1.5 bg-[#FAF6F0] border border-[#DFD1C0] text-[#3B2219] text-[11px] font-semibold rounded-lg hover:bg-[#EFE6D8] transition-colors cursor-pointer"
                    >
                      <Share2 className="w-3 h-3" />
                      Send QR
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadQrCard}
                      className="inline-flex items-center justify-center gap-1 px-2 py-1.5 bg-[#FAF6F0] border border-[#DFD1C0] text-[#3B2219] text-[11px] font-semibold rounded-lg hover:bg-[#EFE6D8] transition-colors cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      Save PNG
                    </button>
                  </div>

                  {!branding.paytmQrDataUrl && resolvedUpiId === '9650409996@ptsbi' && (
                    <button
                      type="button"
                      onClick={() => setUseStaticQrImage((v) => !v)}
                      className="mt-2 text-[11px] font-semibold text-[#0E5E63] hover:underline cursor-pointer"
                    >
                      {useStaticQrImage
                        ? 'Switch to Amount-Locked QR (auto-fills ₹)'
                        : 'Show Static Paytm QR Card'}
                    </button>
                  )}

                  {qrExportNotice && (
                    <p className="text-[11px] font-semibold text-[#0E5E63] mt-1.5">
                      {qrExportNotice}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs text-[#0A464A] font-medium">Paytm Number</p>
                    <p className="text-base font-bold font-mono-tabular text-[#0A464A]">
                      {branding.paytmNumber}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyPaytm}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-[#B8D8DA] text-xs font-semibold text-[#0A464A] rounded-lg hover:bg-[#E4F1F1] transition-colors cursor-pointer"
                  >
                    {copiedPaytm ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedPaytm ? 'Copied' : 'Copy'}
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs border-t border-[#D1E7E8] pt-2">
                  <span className="text-[#0A464A]">Amount Payable</span>
                  <span className="font-bold font-mono-tabular text-sm text-[#0A464A]">
                    ₹{finalTotal.toFixed(2)}
                  </span>
                </div>

                <label className="flex items-start gap-2.5 cursor-pointer select-none pt-1">
                  <input
                    type="checkbox"
                    checked={paytmVerified}
                    onChange={(e) => setPaytmVerified(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#0E5E63] rounded cursor-pointer shrink-0"
                  />
                  <span className="text-xs font-semibold text-[#0A464A] leading-snug">
                    I have verified on my phone that ₹{finalTotal.toFixed(2)} Paytm payment was received on {branding.paytmNumber}.
                  </span>
                </label>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Checkout Footer CTA */}
      <div className="p-4 border-t border-[#E5D8C8] bg-white">
        {submitError && (
          <p className="text-xs text-[#9B2C2C] font-medium mb-2">{submitError}</p>
        )}
        <button
          type="button"
          onClick={handlePlaceOrder}
          disabled={!canPlaceOrder}
          className="w-full py-3.5 px-5 bg-[#3B2219] text-[#FAF6F0] text-sm font-bold tracking-wide rounded-xl hover:bg-[#2A1812] active:scale-[0.985] disabled:opacity-45 disabled:cursor-not-allowed transition-all duration-150 cursor-pointer"
        >
          {submitting
            ? 'Placing Order...'
            : cart.length === 0
              ? 'Add Items to Place Order'
              : paymentMethod === PaymentMethod.PAYTM && !paytmVerified
                ? 'Verify Paytm Payment Above'
                : `PLACE ORDER · ₹${finalTotal.toFixed(2)}`}
        </button>
      </div>
    </div>
  );

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
      {/* Order Placed Confirmation Banner */}
      <AnimatePresence>
        {lastPlacedOrder && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            className="relative overflow-hidden mb-5 p-4 rounded-xl bg-[#EEF6F6] border border-[#A9D1D3] flex flex-wrap items-center justify-between gap-3 shadow-xs"
          >
            <div className="flex items-center gap-3">
              <motion.div
                initial={{ scale: 0.5, rotate: -15 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 460, damping: 20, delay: 0.06 }}
                className="w-9 h-9 rounded-lg bg-[#0E5E63] text-white flex items-center justify-center shrink-0"
              >
                <Check className="w-5 h-5" />
              </motion.div>
              <div>
                <p className="text-sm font-bold text-[#0A464A]">
                  Order <span className="font-mono-tabular">{lastPlacedOrder.orderNumber}</span> Sent to Preparation Screen
                </p>
                <p className="text-xs text-[#0E5E63] font-mono-tabular">
                  Paid ₹{lastPlacedOrder.totalBill.toFixed(2)} via{' '}
                  {lastPlacedOrder.paymentMethod === PaymentMethod.PAYTM ? 'Paytm (Verified)' : 'Cash'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onGoToSeeOrders}
                className="px-3.5 py-2 bg-[#0E5E63] text-white text-xs font-semibold rounded-lg hover:bg-[#0A464A] active:scale-[0.97] transition-all duration-150 cursor-pointer"
              >
                View in SEE ORDERS
              </button>
              <button
                type="button"
                onClick={() => setLastPlacedOrder(null)}
                className="text-xs text-[#5C4033] hover:text-[#2A1812] cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Search, Categories & Product Grid */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-5">
          {/* Search + Category Filter Bar */}
          <div className="bg-white border border-[#E5D8C8] rounded-xl p-4 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#8C6D5E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search chocolates, Bengali sweets, savouries..."
                className="w-full pl-10 pr-9 py-2.5 text-sm bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg focus:outline-none focus:border-[#0E5E63]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8C6D5E] hover:text-[#2A1812] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 overflow-x-auto pb-0.5">
              <div className="flex items-center gap-1.5">
                {CATEGORIES.map((category) => {
                  const isSelected = selectedCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setSelectedCategory(category)}
                      className={`relative px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        isSelected ? 'text-[#FAF6F0]' : 'bg-[#FAF6F0] text-[#5C4033] hover:bg-[#EFE6D8]'
                      }`}
                    >
                      {isSelected && (
                        <motion.span
                          layoutId="category-filter-pill"
                          transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                          className="absolute inset-0 rounded-lg bg-[#3B2219]"
                        />
                      )}
                      <span className="relative z-10">{category}</span>
                    </button>
                  );
                })}
              </div>

              {staff.role === UserRole.ADMIN && onGoToEditMenu && (
                <button
                  type="button"
                  onClick={onGoToEditMenu}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0E5E63] bg-[#EEF6F6] border border-[#CFE4E5] rounded-lg hover:bg-[#E1EFEF] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit Menu
                </button>
              )}
            </div>
          </div>

          {/* Product Grid */}
          {loadingProducts ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-white border border-[#E5D8C8] rounded-xl overflow-hidden animate-pulse"
                >
                  <div className="aspect-[4/3] bg-[#EFE6D8]" />
                  <div className="p-3.5 space-y-2">
                    <div className="h-3 w-1/2 bg-[#EFE6D8] rounded" />
                    <div className="h-4 w-3/4 bg-[#E5D8C8] rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="bg-white border border-[#E5D8C8] rounded-xl p-12 text-center">
              <p className="text-sm font-semibold text-[#3B2219]">No matching items found</p>
              <p className="text-xs text-[#6B4F43] mt-1">
                Try another search term or switch category filters.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {filteredProducts.map((product, index) => {
                const qty = cartQtyById.get(product.id) || 0;
                return (
                  <motion.button
                    key={product.id}
                    type="button"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    whileHover={product.inStock ? { y: -4 } : undefined}
                    whileTap={product.inStock ? { scale: 0.975 } : undefined}
                    transition={{
                      duration: 0.22,
                      delay: Math.min(index * 0.025, 0.2),
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    onClick={() => addToCart(product)}
                    disabled={!product.inStock}
                    className={`group text-left bg-white border rounded-xl overflow-hidden transition-shadow duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E5E63] ${
                      !product.inStock
                        ? 'border-[#E5D8C8] opacity-60 cursor-not-allowed'
                        : qty > 0
                          ? 'border-[#0E5E63] shadow-sm hover:shadow-md cursor-pointer'
                          : 'border-[#E5D8C8] hover:border-[#C59B43] hover:shadow-md cursor-pointer'
                    }`}
                  >
                    <div className="aspect-[4/3] w-full relative overflow-hidden">
                      <ProductArtwork
                        name={product.name}
                        category={product.category}
                        imageUrl={product.imageUrl}
                        visualVariant={product.visualVariant}
                        className="w-full h-full transition-transform duration-300 group-hover:scale-[1.04]"
                      />
                      {qty > 0 && (
                        <motion.span
                          key={qty}
                          initial={{ scale: 0.75, opacity: 0.7 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                          className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-md bg-[#0E5E63] text-white text-xs font-bold font-mono-tabular shadow-sm"
                        >
                          {qty} in bill
                        </motion.span>
                      )}
                      {!product.inStock && (
                        <span className="absolute inset-0 bg-[#2A1812]/55 flex items-center justify-center text-xs font-bold text-white tracking-wide">
                          Out of Stock
                        </span>
                      )}
                    </div>

                    <div className="p-3.5">
                      <p className="text-xs text-[#8C6D5E] mb-0.5 truncate">
                        {product.category}
                      </p>
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-sm sm:text-base font-semibold text-[#2A1812] leading-snug line-clamp-2">
                          {product.name}
                        </h3>
                        <span className="text-sm sm:text-base font-bold font-mono-tabular text-[#3B2219] shrink-0">
                          ₹{product.price}
                        </span>
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Desktop Persistent Cart & Checkout */}
        <aside className="hidden lg:flex lg:flex-col lg:col-span-5 xl:col-span-4 bg-white border border-[#E5D8C8] rounded-xl overflow-hidden lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)]">
          {renderCartAndCheckout('desktop')}
        </aside>
      </div>

      {/* Mobile Compact Cart Trigger (respects <= 15% mobile viewport sticky cap) */}
      <div className="lg:hidden fixed bottom-3 left-4 right-4 z-30">
        <button
          type="button"
          onClick={() => setMobileCartOpen(true)}
          className="w-full py-3 px-4 bg-[#3B2219] text-[#FAF6F0] rounded-xl shadow-lg flex items-center justify-between text-sm font-bold active:scale-[0.985] transition-transform duration-150 cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[#D49A2A]" />
            <span>
              View Bill ({totalItemCount} {totalItemCount === 1 ? 'item' : 'items'})
            </span>
          </span>
          <span className="font-mono-tabular">₹{finalTotal.toFixed(2)}</span>
        </button>
      </div>

      {/* Mobile Full Cart Drawer */}
      <AnimatePresence>
        {mobileCartOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="lg:hidden fixed inset-0 z-50 bg-[#2A1812]/50 flex items-end sm:items-center justify-center"
          >
            <motion.div
              initial={{ y: 24, opacity: 0.9 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 24, opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="bg-white w-full max-w-lg h-[90vh] rounded-t-2xl sm:rounded-2xl overflow-hidden flex flex-col"
            >
              <div className="px-4 py-3 border-b border-[#E5D8C8] flex items-center justify-between bg-[#FAF6F0]">
                <span className="text-xs font-bold uppercase tracking-wider text-[#5C4033]">
                  Checkout Drawer
                </span>
                <button
                  type="button"
                  onClick={() => setMobileCartOpen(false)}
                  className="p-1.5 rounded-lg text-[#5C4033] hover:bg-[#EFE6D8] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 overflow-hidden">{renderCartAndCheckout('mobile')}</div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Customer-Facing Large QR Modal */}
      <AnimatePresence>
        {customerQrModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 bg-[#2A1812]/65 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="bg-white border border-[#E5D8C8] rounded-2xl w-full max-w-sm overflow-hidden shadow-xl"
            >
            <div className="bg-[#3B2219] text-[#FAF6F0] px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-[#D49A2A]" />
                <div>
                  <h3 className="font-display text-base font-bold leading-tight">
                    {branding.brandName || 'SWEET BANGLA'}
                  </h3>
                  <p className="text-[11px] text-[#E5D8C8]">
                    Order #{upcomingOrderNumber}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCustomerQrModalOpen(false)}
                aria-label="Close QR window"
                className="p-1.5 rounded-lg text-[#E5D8C8] hover:text-white hover:bg-[#523225] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 flex flex-col items-center text-center space-y-4">
              <div className="w-full rounded-xl bg-[#EEF6F6] border border-[#B8D8DA] px-4 py-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#0E5E63]">
                  Amount to Pay
                </p>
                <p className="text-3xl font-bold font-mono-tabular text-[#0A464A]">
                  ₹{finalTotal.toFixed(2)}
                </p>
              </div>

              <div className="p-3 bg-white border border-[#E5D8C8] rounded-xl">
                {branding.paytmQrDataUrl ? (
                  <img
                    src={branding.paytmQrDataUrl}
                    alt={`Paytm QR for ${branding.paytmNumber}`}
                    referrerPolicy="no-referrer"
                    className="w-56 h-56 object-contain rounded-lg"
                  />
                ) : useStaticQrImage && resolvedUpiId === '9650409996@ptsbi' ? (
                  <img
                    src={DEFAULT_PAYTM_QR_PATH}
                    alt="Paytm UPI QR 9650409996@ptsbi"
                    referrerPolicy="no-referrer"
                    className="w-56 h-auto max-h-64 object-contain rounded-lg"
                  />
                ) : (
                  <QRCodeSVG
                    value={upiPayUri}
                    size={220}
                    bgColor="#FFFFFF"
                    fgColor="#0A464A"
                    level="M"
                  />
                )}
              </div>

              <div>
                <p className="text-xs font-semibold text-[#2A1812]">
                  Scan with Paytm, GPay, PhonePe or any UPI app
                </p>
                <p className="text-xs font-mono-tabular text-[#0E5E63] mt-0.5">
                  {resolvedUpiId}
                </p>
              </div>

              <div className="w-full grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleShareQrCard}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 bg-[#0E5E63] text-white text-xs font-bold rounded-xl hover:bg-[#0A464A] cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Send QR Card
                </button>
                <button
                  type="button"
                  onClick={handleDownloadQrCard}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 bg-[#FAF6F0] border border-[#DFD1C0] text-[#3B2219] text-xs font-bold rounded-xl hover:bg-[#EFE6D8] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PNG
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
