import React, { useMemo, useState } from 'react';
import { Edit3, History, Search } from 'lucide-react';
import { motion } from 'motion/react';
import { Order, OrderStatus, PaymentMethod, Product, StaffMember, UserRole } from '../types/pos';
import { EditOrderModal } from './EditOrderModal';

interface OrderHistoryViewProps {
  orders: Order[];
  loading: boolean;
  products?: Product[];
  staff?: StaffMember;
}

export const OrderHistoryView: React.FC<OrderHistoryViewProps> = ({
  orders,
  loading,
  products = [],
  staff,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentMethod>('all');
  const [statusFilter, setStatusFilter] = useState<
    'closed' | OrderStatus.COMPLETED | OrderStatus.CANCELLED
  >('closed');
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const canEditOrders = staff?.role === UserRole.ADMIN;

  // Keep closed orders (Completed & Cancelled) strictly separated from active queue
  const closedOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.orderStatus === OrderStatus.COMPLETED || o.orderStatus === OrderStatus.CANCELLED
      ),
    [orders]
  );

  const completedCount = useMemo(
    () => closedOrders.filter((o) => o.orderStatus === OrderStatus.COMPLETED).length,
    [closedOrders]
  );

  const cancelledCount = useMemo(
    () => closedOrders.filter((o) => o.orderStatus === OrderStatus.CANCELLED).length,
    [closedOrders]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return closedOrders.filter((o) => {
      const matchStatus = statusFilter === 'closed' || o.orderStatus === statusFilter;
      const matchPayment = paymentFilter === 'all' || o.paymentMethod === paymentFilter;
      const matchSearch =
        !q ||
        o.orderNumber.toLowerCase().includes(q) ||
        o.items.some((item) => item.name.toLowerCase().includes(q));
      return matchStatus && matchPayment && matchSearch;
    });
  }, [closedOrders, searchQuery, paymentFilter, statusFilter]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-6 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5D8C8] pb-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#3B2219]">
            Order History
          </h2>
          <p className="text-sm text-[#6B4F43] mt-0.5">
            Preserved archive of all completed and cancelled orders. Active queue orders are kept separate on the Prep screen.
          </p>
        </div>

        <div className="flex items-center gap-6 text-sm shrink-0">
          <div>
            <span className="text-xs text-[#6B4F43] block">Completed</span>
            <span className="text-xl font-bold font-mono-tabular text-[#0E5E63]">
              {completedCount}
            </span>
          </div>
          <div className="h-8 w-px bg-[#E5D8C8]" />
          <div>
            <span className="text-xs text-[#6B4F43] block">Cancelled (Preserved)</span>
            <span className="text-xl font-bold font-mono-tabular text-[#9B2C2C]">
              {cancelledCount}
            </span>
          </div>
        </div>
      </div>

      {/* Search & Filter Controls */}
      <div className="bg-white border border-[#E5D8C8] rounded-xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
        <div className="md:col-span-5 relative">
          <Search className="w-4 h-4 text-[#8C6D5E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Order ID (SB-1001) or product name..."
            className="w-full pl-10 pr-4 py-2 text-sm bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg focus:outline-none focus:border-[#0E5E63]"
          />
        </div>

        <div className="md:col-span-3">
          <label htmlFor="history-payment-filter" className="sr-only">
            Filter by Payment Method
          </label>
          <select
            id="history-payment-filter"
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value as 'all' | PaymentMethod)}
            className="w-full px-3 py-2 text-xs font-semibold bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg text-[#3B2219] focus:outline-none focus:border-[#0E5E63]"
          >
            <option value="all">All Payment Methods</option>
            <option value={PaymentMethod.CASH}>Cash Only</option>
            <option value={PaymentMethod.PAYTM}>Paytm Only</option>
          </select>
        </div>

        <div className="md:col-span-4 flex items-center gap-1.5 justify-start md:justify-end overflow-x-auto">
          {[
            { id: 'closed', label: 'All Closed' },
            { id: OrderStatus.COMPLETED, label: 'Completed' },
            { id: OrderStatus.CANCELLED, label: 'Cancelled' },
          ].map((tab) => {
            const isActive = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  setStatusFilter(tab.id as 'closed' | OrderStatus.COMPLETED | OrderStatus.CANCELLED)
                }
                className={`relative px-3 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#FAF6F0]'
                    : 'bg-[#FAF6F0] text-[#5C4033] hover:bg-[#EFE6D8]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="history-status-pill"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    className="absolute inset-0 bg-[#3B2219] rounded-lg"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* History Table */}
      {loading ? (
        <div className="bg-white border border-[#E5D8C8] rounded-xl p-8 text-center text-sm text-[#6B4F43]">
          Loading order history...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#E5D8C8] rounded-xl p-12 text-center">
          <History className="w-8 h-8 text-[#C5B19B] mx-auto mb-2" />
          <p className="text-sm font-semibold text-[#3B2219]">No closed orders match your filters</p>
          <p className="text-xs text-[#6B4F43] mt-1">
            Completed and cancelled orders from the live preparation screen appear here.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#E5D8C8] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5D8C8] bg-[#FAF6F0] text-xs font-semibold text-[#5C4033]">
                  <th className="py-3 px-4">Order ID</th>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Products</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Total Bill</th>
                  {canEditOrders && <th className="py-3 px-4 text-right">Edit</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE6D8] text-sm">
                {filtered.map((order, idx) => {
                  const dt = new Date(order.createdAtMs);
                  const dateLabel = dt.toLocaleDateString([], {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  });
                  const timeLabel = dt.toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <motion.tr
                      key={order.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.16, delay: Math.min(idx * 0.02, 0.16) }}
                      className="hover:bg-[#FAF6F0]/70 transition-colors align-top"
                    >
                      <td className="py-3.5 px-4 font-bold font-mono-tabular text-[#3B2219] whitespace-nowrap">
                        {order.orderNumber}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#5C4033] whitespace-nowrap">
                        <div>{dateLabel}</div>
                        <div className="font-mono-tabular text-[#8C6D5E]">{timeLabel}</div>
                      </td>
                      <td className="py-3.5 px-4 min-w-[220px]">
                        <div className="space-y-0.5">
                          {order.items.map((item, idx) => (
                            <div key={`${order.id}_h_${idx}`} className="text-xs text-[#2A1812]">
                              <span className="font-bold font-mono-tabular text-[#0E5E63] mr-1">
                                {item.quantity}×
                              </span>
                              {item.name}
                            </div>
                          ))}
                        </div>
                        {order.sevenGamePlayed ? (
                          <p className="text-xs text-[#8C6D5E] mt-1 font-mono-tabular">
                            Seven Game: +₹{order.sevenGameEntryFee} fee
                            {order.discountAmount > 0 ? ` / -₹${order.discountAmount} disc` : ''}
                          </p>
                        ) : order.discountAmount > 0 ? (
                          <p className="text-xs text-[#0E5E63] mt-1 font-mono-tabular">
                            Discount: -₹{order.discountAmount.toFixed(2)}
                          </p>
                        ) : null}
                        {order.orderStatus === OrderStatus.CANCELLED && order.cancelReason && (
                          <p className="text-xs text-[#9B2C2C] mt-1">
                            Reason: {order.cancelReason}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#5C4033] whitespace-nowrap">
                        {order.paymentMethod === PaymentMethod.PAYTM ? 'Paytm (Verified)' : 'Cash'}
                        <div className="text-[#8C6D5E]">By {order.cashierName}</div>
                      </td>
                      <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            order.orderStatus === OrderStatus.COMPLETED
                              ? 'text-[#0E5E63]'
                              : 'text-[#9B2C2C]'
                          }`}
                        >
                          {order.orderStatus === OrderStatus.COMPLETED ? 'Completed' : 'Cancelled'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold font-mono-tabular text-[#3B2219] whitespace-nowrap">
                        ₹{order.totalBill.toFixed(2)}
                      </td>
                      {canEditOrders && (
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setEditingOrder(order)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF6F0] border border-[#DFD1C0] text-xs font-semibold text-[#3B2219] hover:bg-[#EFE6D8] transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3 text-[#0E5E63]" />
                            Edit
                          </button>
                        </td>
                      )}
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {editingOrder && staff && (
        <EditOrderModal
          key={editingOrder.id}
          order={editingOrder}
          products={products}
          adminUid={staff.uid}
          onClose={() => setEditingOrder(null)}
        />
      )}
    </div>
  );
};
