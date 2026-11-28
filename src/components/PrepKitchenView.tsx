import React, { useMemo, useState } from 'react';
import { CheckCircle2, ChefHat, Clock, XCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { updateOrderStatus } from '../services/firestoreService';
import { Order, OrderStatus, PaymentMethod, StaffMember } from '../types/pos';

interface PrepKitchenViewProps {
  orders: Order[];
  loading: boolean;
  staff: StaffMember;
}

export const PrepKitchenView: React.FC<PrepKitchenViewProps> = ({
  orders,
  loading,
  staff,
}) => {
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);
  const [cancelReasonInput, setCancelReasonInput] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  // Only active & accepted orders belong in the live preparation queue (oldest first so FIFO packing!)
  const activeQueue = useMemo(() => {
    const queue = orders.filter(
      (o) => o.orderStatus === OrderStatus.ACTIVE || o.orderStatus === OrderStatus.ACCEPTED
    );
    return queue.sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  }, [orders]);

  const queuedCount = useMemo(
    () => activeQueue.filter((o) => o.orderStatus === OrderStatus.ACTIVE).length,
    [activeQueue]
  );

  const preparingCount = useMemo(
    () => activeQueue.filter((o) => o.orderStatus === OrderStatus.ACCEPTED).length,
    [activeQueue]
  );

  const handleStatusChange = async (
    orderId: string,
    nextStatus: OrderStatus,
    reason = ''
  ) => {
    setBusyOrderId(orderId);
    setActionError(null);
    try {
      await updateOrderStatus(orderId, nextStatus, staff.uid, reason);
      if (nextStatus === OrderStatus.CANCELLED) {
        setCancellingOrderId(null);
        setCancelReasonInput('');
      }
    } catch {
      setActionError('Could not update order status. Please check permissions or connection.');
    } finally {
      setBusyOrderId(null);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5D8C8] pb-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#3B2219]">
            Live Preparation Screen
          </h2>
          <p className="text-sm text-[#6B4F43] mt-0.5">
            Real-time packing queue synchronized with the Cashier terminal. Completed and cancelled orders move automatically to Order History.
          </p>
        </div>

        <div className="flex items-center gap-6 text-sm shrink-0">
          <div>
            <span className="text-xs text-[#6B4F43] block">New / Queued</span>
            <motion.span
              key={queuedCount}
              initial={{ scale: 0.82, opacity: 0.5 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 450, damping: 26 }}
              className="inline-block text-xl font-bold font-mono-tabular text-[#D49A2A]"
            >
              {queuedCount}
            </motion.span>
          </div>
          <div className="h-8 w-px bg-[#E5D8C8]" />
          <div>
            <span className="text-xs text-[#6B4F43] block">Preparing</span>
            <motion.span
              key={preparingCount}
              initial={{ scale: 0.82, opacity: 0.5 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 450, damping: 26 }}
              className="inline-block text-xl font-bold font-mono-tabular text-[#0E5E63]"
            >
              {preparingCount}
            </motion.span>
          </div>
        </div>
      </div>

      {actionError && (
        <div className="p-3.5 rounded-xl bg-[#FDF2F2] border border-[#F5C2C2] text-xs font-medium text-[#9B2C2C]">
          {actionError}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="bg-white border border-[#E5D8C8] rounded-xl p-6 h-64 animate-pulse"
            />
          ))}
        </div>
      ) : activeQueue.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="bg-white border border-[#E5D8C8] rounded-xl p-14 text-center"
        >
          <ChefHat className="w-10 h-10 text-[#C5B19B] mx-auto mb-3 animate-gentle-float" />
          <h3 className="font-display text-xl font-bold text-[#3B2219]">
            All Caught Up
          </h3>
          <p className="text-sm text-[#6B4F43] mt-1 max-w-md mx-auto">
            No active orders in the preparation queue right now. New orders placed by Aishik or Namasya will appear here instantly.
          </p>
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          <AnimatePresence initial={false}>
            {activeQueue.map((order, index) => {
              const isAccepted = order.orderStatus === OrderStatus.ACCEPTED;
              const isBusy = busyOrderId === order.id;
              const isCancelling = cancellingOrderId === order.id;
              const timeStr = new Date(order.createdAtMs).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <motion.article
                  key={order.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{
                    duration: 0.2,
                    delay: Math.min(index * 0.03, 0.18),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className={`bg-white rounded-xl border p-5 flex flex-col justify-between gap-5 transition-all duration-200 hover:shadow-sm ${
                    isAccepted ? 'border-[#0E5E63]' : 'border-[#D49A2A]'
                  }`}
                >
                <div className="space-y-4">
                  {/* Card Top: Large Order ID & Status */}
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#EFE6D8]">
                    <div>
                      <p className="text-xs font-medium text-[#6B4F43]">Order ID</p>
                      <h3 className="text-3xl font-bold font-mono-tabular text-[#3B2219] tracking-tight leading-none mt-1">
                        {order.orderNumber}
                      </h3>
                      <p className="text-xs text-[#6B4F43] mt-2 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{timeStr}</span>
                        <span aria-hidden="true">·</span>
                        <span>By {order.cashierName}</span>
                      </p>
                    </div>

                    <div className="text-right space-y-1">
                      <span
                        className={`inline-block text-xs font-bold uppercase tracking-wider ${
                          isAccepted ? 'text-[#0E5E63]' : 'text-[#B57B14]'
                        }`}
                      >
                        {isAccepted ? 'Preparing' : 'Waiting Acceptance'}
                      </span>
                      <p className="text-xs font-medium text-[#5C4033]">
                        {order.paymentMethod === PaymentMethod.PAYTM
                          ? 'PAID · Paytm'
                          : 'PAID · Cash'}
                      </p>
                    </div>
                  </div>

                  {/* Items & Quantities */}
                  <ul className="space-y-2">
                    {order.items.map((item, idx) => (
                      <li
                        key={`${order.id}_item_${idx}`}
                        className="flex items-baseline justify-between gap-3 py-1.5 border-b border-[#F7F1E8] last:border-b-0"
                      >
                        <div className="flex items-baseline gap-2.5 min-w-0">
                          <span className="text-lg font-bold font-mono-tabular text-[#0E5E63] shrink-0">
                            {item.quantity}×
                          </span>
                          <span className="text-base font-semibold text-[#2A1812] leading-snug">
                            {item.name}
                          </span>
                        </div>
                        <span className="text-xs text-[#8C6D5E] shrink-0">
                          {item.category}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {/* Special Instructions */}
                  {order.specialInstructions && (
                    <div className="p-3 rounded-lg bg-[#FDF8EC] border border-[#EED9A7] text-xs text-[#5C4033]">
                      <span className="font-bold text-[#3B2219]">Instructions: </span>
                      {order.specialInstructions}
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="pt-3 border-t border-[#EFE6D8] space-y-2.5">
                  <AnimatePresence mode="wait">
                    {isCancelling ? (
                      <motion.div
                        key="cancelling"
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.16 }}
                        className="p-3 rounded-lg bg-[#FDF2F2] border border-[#F5C2C2] space-y-2.5"
                      >
                        <p className="text-xs font-semibold text-[#9B2C2C]">
                          Cancel {order.orderNumber}? The transaction record will be preserved in Order History.
                        </p>
                        <input
                          type="text"
                          value={cancelReasonInput}
                          onChange={(e) => setCancelReasonInput(e.target.value)}
                          placeholder="Optional reason (e.g. out of stock)"
                          maxLength={200}
                          className="w-full px-3 py-2 text-xs bg-white border border-[#E5B8B8] rounded-lg focus:outline-none focus:border-[#9B2C2C]"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleStatusChange(
                                order.id,
                                OrderStatus.CANCELLED,
                                cancelReasonInput || 'Cancelled from Prep Screen'
                              )
                            }
                            className="flex-1 py-2 px-3 bg-[#9B2C2C] text-white text-xs font-bold rounded-lg hover:bg-[#7D2020] disabled:opacity-50 cursor-pointer"
                          >
                            {isBusy ? 'Cancelling...' : 'Confirm Cancel'}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setCancellingOrderId(null);
                              setCancelReasonInput('');
                            }}
                            className="px-3 py-2 text-xs font-semibold text-[#5C4033] hover:text-[#2A1812] cursor-pointer"
                          >
                            Keep Order
                          </button>
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="actions"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.14 }}
                        className="space-y-2.5"
                      >
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={isBusy || isAccepted}
                            onClick={() => handleStatusChange(order.id, OrderStatus.ACCEPTED)}
                            className={`py-2.5 px-3 text-xs font-bold rounded-lg transition-all duration-150 active:scale-[0.97] cursor-pointer ${
                              isAccepted
                                ? 'bg-[#EEF6F6] text-[#0E5E63] cursor-default'
                                : 'bg-[#D49A2A] text-[#2A1812] hover:bg-[#C0891E]'
                            }`}
                          >
                            {isAccepted ? 'ACCEPTED' : 'ACCEPT ORDER'}
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleStatusChange(order.id, OrderStatus.COMPLETED)}
                            className="py-2.5 px-3 bg-[#0E5E63] text-white text-xs font-bold rounded-lg hover:bg-[#0A464A] active:scale-[0.97] disabled:opacity-50 transition-all duration-150 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            MARK AS COMPLETED
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setCancellingOrderId(order.id);
                            setCancelReasonInput('');
                          }}
                          className="w-full py-2 px-3 border border-[#E5C9C9] text-[#9B2C2C] text-xs font-semibold rounded-lg hover:bg-[#FDF2F2] active:scale-[0.98] disabled:opacity-50 transition-all duration-150 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          CANCEL ORDER
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
};
