import React, { useMemo, useState } from 'react';
import { Minus, Plus, Save, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { deleteOrderByAdmin, updateOrderByAdmin } from '../services/firestoreService';
import {
  BILL_DISCOUNT_OPTIONS,
  MAX_CANCEL_REASON_LENGTH,
  MAX_INSTRUCTIONS_LENGTH,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  Product,
  SEVEN_GAME_ENTRY_FEE,
} from '../types/pos';

interface EditOrderModalProps {
  order: Order | null;
  products: Product[];
  adminUid: string;
  onClose: () => void;
}

export const EditOrderModal: React.FC<EditOrderModalProps> = ({
  order,
  products,
  adminUid,
  onClose,
}) => {
  const [items, setItems] = useState<OrderItem[]>(() => (order ? order.items : []));
  const [addProductId, setAddProductId] = useState<string>(() => products[0]?.id || '');
  const [sevenGamePlayed, setSevenGamePlayed] = useState<boolean>(
    () => Boolean(order?.sevenGamePlayed)
  );
  const [discountInput, setDiscountInput] = useState<string>(
    () => (order ? String(order.discountAmount || 0) : '0')
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    () => order?.paymentMethod || PaymentMethod.CASH
  );
  const [orderStatus, setOrderStatus] = useState<OrderStatus>(
    () => order?.orderStatus || OrderStatus.ACTIVE
  );
  const [cashierName, setCashierName] = useState<string>(() => order?.cashierName || 'Aishik');
  const [specialInstructions, setSpecialInstructions] = useState<string>(
    () => order?.specialInstructions || ''
  );
  const [cancelReason, setCancelReason] = useState<string>(() => order?.cancelReason || '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const subtotal = useMemo(
    () => Number(items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0).toFixed(2)),
    [items]
  );

  const gameFee = sevenGamePlayed
    ? order?.sevenGameEntryFee === 10
      ? 10
      : SEVEN_GAME_ENTRY_FEE
    : 0;

  const parsedDiscount = useMemo(() => {
    const num = Number(discountInput);
    if (!Number.isFinite(num) || num < 0) return 0;
    return Number(Math.min(subtotal, num).toFixed(2));
  }, [discountInput, subtotal]);

  const totalBill = useMemo(
    () => Number(Math.max(0, subtotal + gameFee - parsedDiscount).toFixed(2)),
    [subtotal, gameFee, parsedDiscount]
  );

  if (!order) return null;

  const handleQtyDelta = (idx: number, delta: number) => {
    setItems((prev) =>
      prev
        .map((item, i) => {
          if (i !== idx) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          return {
            ...item,
            quantity: nextQty,
            lineTotal: Number((item.unitPrice * nextQty).toFixed(2)),
          };
        })
        .filter((x): x is OrderItem => x !== null)
    );
  };

  const handleRemoveItem = (idx: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleAddProductToOrder = () => {
    const product = products.find((p) => p.id === addProductId);
    if (!product) return;
    setItems((prev) => {
      const existingIdx = prev.findIndex((i) => i.productId === product.id);
      if (existingIdx >= 0) {
        return prev.map((item, idx) =>
          idx === existingIdx
            ? {
                ...item,
                quantity: item.quantity + 1,
                lineTotal: Number((item.unitPrice * (item.quantity + 1)).toFixed(2)),
              }
            : item
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          category: product.category,
          unitPrice: product.price,
          quantity: 1,
          lineTotal: product.price,
        },
      ];
    });
  };

  const applyPercentDiscount = (pct: number) => {
    setDiscountInput(String(Number(((subtotal * pct) / 100).toFixed(2))));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) {
      setErrorMsg('Order must have at least one item.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      await updateOrderByAdmin(
        order.id,
        {
          items,
          sevenGamePlayed,
          sevenGameEntryFee: gameFee,
          discountAmount: parsedDiscount,
          paymentMethod,
          orderStatus,
          cashierName,
          specialInstructions,
          cancelReason,
        },
        adminUid
      );
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update order.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    setErrorMsg(null);
    try {
      await deleteOrderByAdmin(order.id);
      onClose();
    } catch {
      setErrorMsg('Could not delete order. Please check permissions.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
        className="fixed inset-0 z-50 bg-[#2A1812]/60 flex items-center justify-center p-4"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 10 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="bg-white border border-[#E5D8C8] rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl"
        >
          {/* Header */}
          <div className="bg-[#3B2219] text-[#FAF6F0] px-5 py-4 flex items-center justify-between shrink-0">
            <div>
              <h3 className="font-display text-lg font-bold">
                Edit Order <span className="font-mono-tabular text-[#D49A2A]">{order.orderNumber}</span>
              </h3>
              <p className="text-xs text-[#E5D8C8]">
                Modify items, Seven Game fee, discount, payment method, or status.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close edit order modal"
              className="p-1.5 rounded-lg text-[#E5D8C8] hover:text-white hover:bg-[#523225] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-5">
            {errorMsg && (
              <div className="p-3 rounded-lg bg-[#FDF2F2] border border-[#F5C2C2] text-xs font-semibold text-[#9B2C2C]">
                {errorMsg}
              </div>
            )}

            {/* Order Items */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#5C4033]">
                  Order Items
                </span>
                <span className="text-xs font-mono-tabular text-[#6B4F43]">
                  Subtotal: ₹{subtotal.toFixed(2)}
                </span>
              </div>

              <div className="divide-y divide-[#EFE6D8] border border-[#E5D8C8] rounded-xl bg-[#FAF6F0]/60 px-3">
                {items.map((item, idx) => (
                  <div
                    key={`${item.productId}_${idx}`}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#2A1812] truncate">{item.name}</p>
                      <p className="text-xs text-[#6B4F43] font-mono-tabular">
                        ₹{item.unitPrice} × {item.quantity} = ₹{(item.unitPrice * item.quantity).toFixed(0)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleQtyDelta(idx, -1)}
                        disabled={items.length === 1 && item.quantity <= 1}
                        className="w-7 h-7 flex items-center justify-center rounded-lg border border-[#DFD1C0] bg-white text-[#3B2219] hover:bg-[#EFE6D8] disabled:opacity-40 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center text-xs font-bold font-mono-tabular">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleQtyDelta(idx, 1)}
                        className="w-7 h-7 flex items-center justify-center rounded-lg border border-[#DFD1C0] bg-white text-[#3B2219] hover:bg-[#EFE6D8] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          aria-label={`Remove ${item.name}`}
                          className="w-7 h-7 flex items-center justify-center rounded-lg text-[#8C6D5E] hover:text-[#9B2C2C] hover:bg-[#FDF2F2] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {products.length > 0 && (
                <div className="flex items-center gap-2">
                  <select
                    value={addProductId}
                    onChange={(e) => setAddProductId(e.target.value)}
                    className="flex-1 px-3 py-2 text-xs bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg focus:outline-none focus:border-[#0E5E63]"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (₹{p.price})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddProductToOrder}
                    className="inline-flex items-center gap-1 px-3 py-2 bg-[#0E5E63] text-white text-xs font-semibold rounded-lg hover:bg-[#0A464A] cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Item
                  </button>
                </div>
              )}
            </div>

            {/* Seven Game & Discount */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#5C4033] mb-1.5">
                  THE SEVEN GAME OPTION
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSevenGamePlayed(false)}
                    className={`py-2 px-2.5 text-xs font-bold rounded-lg border transition-colors cursor-pointer ${
                      !sevenGamePlayed
                        ? 'bg-[#3B2219] text-[#FAF6F0] border-[#3B2219]'
                        : 'bg-[#FAF6F0] text-[#5C4033] border-[#DFD1C0]'
                    }`}
                  >
                    No
                  </button>
                  <button
                    type="button"
                    onClick={() => setSevenGamePlayed(true)}
                    className={`py-2 px-2.5 text-xs font-bold rounded-lg border transition-colors cursor-pointer ${
                      sevenGamePlayed
                        ? 'bg-[#D49A2A] text-[#2A1812] border-[#D49A2A]'
                        : 'bg-[#FAF6F0] text-[#5C4033] border-[#DFD1C0]'
                    }`}
                  >
                    Seven Game (+₹5)
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-[#5C4033]">Discount (₹)</label>
                  <div className="flex items-center gap-1">
                    {BILL_DISCOUNT_OPTIONS.map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => applyPercentDiscount(pct)}
                        className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-[#EEF6F6] text-[#0E5E63] hover:bg-[#D7ECEC] cursor-pointer"
                      >
                        {pct === 0 ? '0%' : `${pct}%`}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="number"
                  min={0}
                  max={subtotal}
                  step="0.01"
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono-tabular bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg focus:outline-none focus:border-[#0E5E63]"
                />
              </div>
            </div>

            {/* Status, Payment, Cashier */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#5C4033] mb-1">
                  Order Status
                </label>
                <select
                  value={orderStatus}
                  onChange={(e) => setOrderStatus(e.target.value as OrderStatus)}
                  className="w-full px-3 py-2 text-xs font-semibold bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg focus:outline-none focus:border-[#0E5E63]"
                >
                  <option value={OrderStatus.ACTIVE}>Queued</option>
                  <option value={OrderStatus.ACCEPTED}>Preparing</option>
                  <option value={OrderStatus.COMPLETED}>Completed</option>
                  <option value={OrderStatus.CANCELLED}>Cancelled</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C4033] mb-1">
                  Payment Method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 text-xs font-semibold bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg focus:outline-none focus:border-[#0E5E63]"
                >
                  <option value={PaymentMethod.CASH}>Cash</option>
                  <option value={PaymentMethod.PAYTM}>Paytm (Verified)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C4033] mb-1">
                  Cashier
                </label>
                <input
                  type="text"
                  value={cashierName}
                  onChange={(e) => setCashierName(e.target.value)}
                  maxLength={80}
                  className="w-full px-3 py-2 text-xs font-semibold bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg focus:outline-none focus:border-[#0E5E63]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5C4033] mb-1">
                Special Instructions
              </label>
              <input
                type="text"
                value={specialInstructions}
                onChange={(e) => setSpecialInstructions(e.target.value)}
                maxLength={MAX_INSTRUCTIONS_LENGTH}
                placeholder="Optional packing or kitchen note"
                className="w-full px-3 py-2 text-xs bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg focus:outline-none focus:border-[#0E5E63]"
              />
            </div>

            {orderStatus === OrderStatus.CANCELLED && (
              <div>
                <label className="block text-xs font-medium text-[#9B2C2C] mb-1">
                  Cancel Reason
                </label>
                <input
                  type="text"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  maxLength={MAX_CANCEL_REASON_LENGTH}
                  placeholder="Reason for cancellation"
                  className="w-full px-3 py-2 text-xs bg-[#FDF2F2] border border-[#F5C2C2] rounded-lg focus:outline-none focus:border-[#9B2C2C]"
                />
              </div>
            )}

            {/* Updated Total Preview */}
            <div className="p-3.5 rounded-xl bg-[#FAF6F0] border border-[#E5D8C8] flex items-center justify-between text-sm">
              <span className="font-semibold text-[#5C4033]">Updated Total Bill</span>
              <span className="text-lg font-bold font-mono-tabular text-[#3B2219]">
                ₹{totalBill.toFixed(2)}
              </span>
            </div>

            {/* Footer Actions */}
            <div className="pt-2 border-t border-[#EFE6D8] flex flex-wrap items-center justify-between gap-3">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#9B2C2C] bg-[#FDF2F2] border border-[#F5C2C2] rounded-lg hover:bg-[#FBE4E4] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Order
                </button>
              ) : (
                <div className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={saving}
                    className="px-3 py-2 bg-[#9B2C2C] text-white text-xs font-bold rounded-lg hover:bg-[#7D2020] cursor-pointer"
                  >
                    {saving ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    disabled={saving}
                    className="text-xs font-semibold text-[#5C4033] cursor-pointer"
                  >
                    Keep
                  </button>
                </div>
              )}

              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-[#5C4033] hover:text-[#2A1812] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0E5E63] text-white text-xs font-bold rounded-lg hover:bg-[#0A464A] disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
