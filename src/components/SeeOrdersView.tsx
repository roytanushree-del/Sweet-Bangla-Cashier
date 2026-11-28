import React, { useMemo, useState } from 'react';
import { Clock, Edit3, Search } from 'lucide-react';
import { motion } from 'motion/react';
import { Order, OrderStatus, PaymentMethod, Product, StaffMember, UserRole } from '../types/pos';
import { EditOrderModal } from './EditOrderModal';

interface SeeOrdersViewProps {
  orders: Order[];
  loading: boolean;
  products?: Product[];
  staff?: StaffMember;
}

const STATUS_LABEL: Record<OrderStatus, string> = {
  [OrderStatus.ACTIVE]: 'Queued',
  [OrderStatus.ACCEPTED]: 'Preparing',
  [OrderStatus.COMPLETED]: 'Completed',
  [OrderStatus.CANCELLED]: 'Cancelled',
};

const STATUS_STYLE: Record<OrderStatus, string> = {
  [OrderStatus.ACTIVE]: 'text-[#9A6700] font-semibold',
  [OrderStatus.ACCEPTED]: 'text-[#0E5E63] font-semibold',
  [OrderStatus.COMPLETED]: 'text-[#166534] font-semibold',
  [OrderStatus.CANCELLED]: 'text-[#9B2C2C] font-semibold',
};

export const SeeOrdersView: React.FC<SeeOrdersViewProps> = ({
  orders,
  loading,
  products = [],
  staff,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const canEditOrders = staff?.role === UserRole.ADMIN;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      const matchStatus = statusFilter === 'all' || o.orderStatus === statusFilter;
      const matchSearch =
        !q ||
        o.orderNumber.toLowerCase().includes(q) ||
        o.cashierName.toLowerCase().includes(q) ||
        o.items.some((i) => i.name.toLowerCase().includes(q));
      return matchStatus && matchSearch;
    });
  }, [orders, search, statusFilter]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#3B2219]">See Orders</h2>
          <p className="text-sm text-[#6B4F43] mt-0.5">
            Real-time log of all placed stall orders, payment confirmations, and preparation status.
          </p>
        </div>
        <p className="text-xs font-mono-tabular text-[#6B4F43]">
          Showing {filtered.length} of {orders.length} orders
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E5D8C8] rounded-xl p-4 flex flex-col md:flex-row gap-3 md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#8C6D5E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Order ID (SB-1001), item, or cashier..."
            className="w-full pl-10 pr-4 py-2 text-sm bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg focus:outline-none focus:border-[#0E5E63]"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          {[
            { id: 'all', label: 'All Orders' },
            { id: OrderStatus.ACTIVE, label: 'Queued' },
            { id: OrderStatus.ACCEPTED, label: 'Preparing' },
            { id: OrderStatus.COMPLETED, label: 'Completed' },
            { id: OrderStatus.CANCELLED, label: 'Cancelled' },
          ].map((tab) => {
            const isActive = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id as 'all' | OrderStatus)}
                className={`relative px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#FAF6F0]'
                    : 'bg-[#FAF6F0] text-[#5C4033] hover:bg-[#EFE6D8]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="see-orders-status-pill"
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

      {loading ? (
        <div className="bg-white border border-[#E5D8C8] rounded-xl p-8 text-center text-sm text-[#6B4F43]">
          Syncing live orders...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#E5D8C8] rounded-xl p-12 text-center">
          <Clock className="w-8 h-8 text-[#C5B19B] mx-auto mb-2" />
          <p className="text-sm font-semibold text-[#3B2219]">No orders yet</p>
          <p className="text-xs text-[#6B4F43] mt-1">
            Orders placed from the Cashier dashboard appear here immediately.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((order, index) => {
            const timeStr = new Date(order.createdAtMs).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });
            const dateStr = new Date(order.createdAtMs).toLocaleDateString([], {
              day: '2-digit',
              month: 'short',
            });

            return (
              <motion.article
                key={order.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.2,
                  delay: Math.min(index * 0.03, 0.2),
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="bg-white border border-[#E5D8C8] rounded-xl p-5 flex flex-col justify-between gap-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-xl font-bold font-mono-tabular text-[#3B2219]">
                        {order.orderNumber}
                      </h3>
                      <p className="text-xs text-[#6B4F43] mt-0.5">
                        {dateStr} · {timeStr} · Cashier: {order.cashierName}
                      </p>
                    </div>
                    <span className={`text-xs ${STATUS_STYLE[order.orderStatus]}`}>
                      {STATUS_LABEL[order.orderStatus]}
                    </span>
                  </div>

                  <div className="border-t border-[#EFE6D8] pt-3 space-y-1.5">
                    {order.items.map((item, idx) => (
                      <div
                        key={`${order.id}_${idx}`}
                        className="flex items-center justify-between text-sm gap-2"
                      >
                        <span className="text-[#2A1812]">
                          <span className="font-bold font-mono-tabular text-[#0E5E63] mr-1.5">
                            {item.quantity}×
                          </span>
                          {item.name}
                        </span>
                        <span className="font-mono-tabular text-[#5C4033] shrink-0">
                          ₹{item.lineTotal.toFixed(0)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {order.specialInstructions && (
                    <p className="text-xs text-[#5C4033] bg-[#FAF6F0] px-3 py-2 rounded-lg">
                      Note: {order.specialInstructions}
                    </p>
                  )}

                  {order.sevenGamePlayed ? (
                    <p className="text-xs text-[#6B4F43] font-mono-tabular">
                      The Seven Game: +₹{order.sevenGameEntryFee}
                      {order.sevenGameRoll1 > 0 || order.sevenGameRoll2 > 0
                        ? ` (Rolled ${order.sevenGameRoll1}+${order.sevenGameRoll2})`
                        : ''}
                      {order.discountAmount > 0 ? ` · Discount -₹${order.discountAmount.toFixed(2)}` : ''}
                    </p>
                  ) : order.discountAmount > 0 ? (
                    <p className="text-xs text-[#0E5E63] font-medium font-mono-tabular">
                      Discount Applied: -₹{order.discountAmount.toFixed(2)}
                    </p>
                  ) : null}

                  {order.orderStatus === OrderStatus.CANCELLED && order.cancelReason && (
                    <p className="text-xs text-[#9B2C2C] bg-[#FDF2F2] px-3 py-2 rounded-lg">
                      Cancelled: {order.cancelReason}
                    </p>
                  )}
                </div>

                <div className="border-t border-[#EFE6D8] pt-3 flex items-center justify-between text-xs gap-2">
                  <span className="text-[#5C4033]">
                    {order.paymentMethod === PaymentMethod.PAYTM
                      ? 'Paytm · Verified Paid'
                      : 'Cash · Paid'}
                  </span>
                  <div className="flex items-center gap-2.5">
                    {canEditOrders && (
                      <button
                        type="button"
                        onClick={() => setEditingOrder(order)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF6F0] border border-[#DFD1C0] text-[#3B2219] font-semibold hover:bg-[#EFE6D8] transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3 text-[#0E5E63]" />
                        Edit
                      </button>
                    )}
                    <span className="text-base font-bold font-mono-tabular text-[#3B2219]">
                      ₹{order.totalBill.toFixed(2)}
                    </span>
                  </div>
                </div>
              </motion.article>
            );
          })}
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
