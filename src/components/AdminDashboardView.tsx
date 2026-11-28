import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { motion } from 'motion/react';
import { DEFAULT_BRANDING, DEFAULT_EVENT_LOGO_PATH } from '../data/initialCatalog';
import {
  clearAllOrdersAndResetCounter,
  createProduct,
  removeProduct,
  restoreDefaultMenu,
  saveBrandingSettings,
  updateProduct,
  updateStaffRoleByAdmin,
} from '../services/firestoreService';
import {
  BrandingSettings,
  isOwnerEmail,
  MAX_LOGO_DATA_URL_LENGTH,
  MAX_PRODUCT_NAME_LENGTH,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  ProductCategory,
  StaffMember,
  UserRole,
} from '../types/pos';

interface AdminDashboardViewProps {
  orders: Order[];
  products: Product[];
  branding: BrandingSettings;
  staff: StaffMember;
  allStaff: StaffMember[];
  activeSubTab: AdminSubTab;
  onSubTabChange: (tab: AdminSubTab) => void;
}

export type AdminSubTab = 'sales' | 'products' | 'branding' | 'staff';

const VISUAL_VARIANTS = [
  { id: 'milk-chocolate', label: 'Milk Chocolate Art' },
  { id: 'dark-chocolate', label: 'Dark Chocolate Art' },
  { id: 'white-chocolate', label: 'White Chocolate Art' },
  { id: 'almond-chocolate', label: 'Almond Chocolate Art' },
  { id: 'chocolate-brownie', label: 'Brownie Art' },
  { id: 'sandesh', label: 'Sandesh Art' },
  { id: 'narkel-naddu', label: 'Narkel Naddu Art' },
  { id: 'patishapta', label: 'Patishapta Art' },
  { id: 'gajar-halwa', label: 'Gajar Halwa Art' },
  { id: 'vegetable-chop', label: 'Vegetable Chop Art' },
  { id: 'papri-chaat', label: 'Papri Chaat Art' },
];

async function resizeImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 256;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.fillStyle = '#FAF6F0';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        if (dataUrl.length > MAX_LOGO_DATA_URL_LENGTH) {
          const compact = canvas.toDataURL('image/jpeg', 0.6);
          if (compact.length > MAX_LOGO_DATA_URL_LENGTH) {
            reject(new Error('Logo image is too large even after compression.'));
            return;
          }
          resolve(compact);
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  orders,
  products,
  branding,
  staff,
  allStaff,
  activeSubTab,
  onSubTabChange,
}) => {
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Product Form State
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<ProductCategory>(ProductCategory.CHOCOLATES);
  const [newPrice, setNewPrice] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [newVisualVariant, setNewVisualVariant] = useState('milk-chocolate');
  const [savingProduct, setSavingProduct] = useState(false);

  // Edit Product State
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState<ProductCategory>(ProductCategory.CHOCOLATES);
  const [editPrice, setEditPrice] = useState('');
  const [editVisualVariant, setEditVisualVariant] = useState('milk-chocolate');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editInStock, setEditInStock] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Branding Form State
  const [brandEventName, setBrandEventName] = useState(branding.eventName);
  const [brandTitle, setBrandTitle] = useState(branding.brandName);
  const [brandSubtitle, setBrandSubtitle] = useState(branding.subtitle);
  const [brandPaytm, setBrandPaytm] = useState(branding.paytmNumber);
  const [brandPaytmUpiId, setBrandPaytmUpiId] = useState(branding.paytmUpiId);
  const [brandPaytmQrDataUrl, setBrandPaytmQrDataUrl] = useState(branding.paytmQrDataUrl);
  const [brandLogoDataUrl, setBrandLogoDataUrl] = useState(branding.logoDataUrl);
  const [savingBrand, setSavingBrand] = useState(false);

  useEffect(() => {
    setBrandEventName(branding.eventName);
    setBrandTitle(branding.brandName);
    setBrandSubtitle(branding.subtitle);
    setBrandPaytm(branding.paytmNumber);
    setBrandPaytmUpiId(branding.paytmUpiId);
    setBrandPaytmQrDataUrl(branding.paytmQrDataUrl);
    setBrandLogoDataUrl(branding.logoDataUrl);
  }, [branding]);

  // Staff Edit State
  const [staffLabels, setStaffLabels] = useState<Record<string, string>>({});
  const [staffRoles, setStaffRoles] = useState<Record<string, UserRole>>({});
  const [savingStaffUid, setSavingStaffUid] = useState<string | null>(null);

  // Clear Orders State
  const [confirmClearOrders, setConfirmClearOrders] = useState(false);
  const [clearingOrders, setClearingOrders] = useState(false);

  // Sales Metrics Calculation
  const salesMetrics = useMemo(() => {
    const validOrders = orders.filter((o) => o.orderStatus !== OrderStatus.CANCELLED);
    const completedOrders = orders.filter((o) => o.orderStatus === OrderStatus.COMPLETED);
    const cancelledOrders = orders.filter((o) => o.orderStatus === OrderStatus.CANCELLED);

    let totalSales = 0;
    let cashCollections = 0;
    let paytmCollections = 0;
    let totalGameFees = 0;
    let totalDiscounts = 0;

    for (const o of validOrders) {
      totalSales += o.totalBill;
      if (o.paymentMethod === PaymentMethod.CASH) {
        cashCollections += o.totalBill;
      } else {
        paytmCollections += o.totalBill;
      }
      totalGameFees += o.sevenGameEntryFee;
      totalDiscounts += o.discountAmount;
    }

    return {
      totalOrders: orders.length,
      totalSales,
      cashCollections,
      paytmCollections,
      totalGameFees,
      totalDiscounts,
      completedCount: completedOrders.length,
      cancelledCount: cancelledOrders.length,
    };
  }, [orders]);

  // Daily Sales Summary grouped by local date
  const dailySummary = useMemo(() => {
    const groups = new Map<
      string,
      {
        dateKey: string;
        ordersCount: number;
        cancelledCount: number;
        cashTotal: number;
        paytmTotal: number;
        gameFees: number;
        discounts: number;
        netSales: number;
      }
    >();

    for (const o of orders) {
      const d = new Date(o.createdAtMs);
      const dateKey = d.toLocaleDateString([], {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
      });

      const current = groups.get(dateKey) || {
        dateKey,
        ordersCount: 0,
        cancelledCount: 0,
        cashTotal: 0,
        paytmTotal: 0,
        gameFees: 0,
        discounts: 0,
        netSales: 0,
      };

      current.ordersCount += 1;
      if (o.orderStatus === OrderStatus.CANCELLED) {
        current.cancelledCount += 1;
      } else {
        current.netSales += o.totalBill;
        if (o.paymentMethod === PaymentMethod.CASH) {
          current.cashTotal += o.totalBill;
        } else {
          current.paytmTotal += o.totalBill;
        }
        current.gameFees += o.sevenGameEntryFee;
        current.discounts += o.discountAmount;
      }

      groups.set(dateKey, current);
    }

    return Array.from(groups.values());
  }, [orders]);

  const handleExportCsv = () => {
    const header = [
      'Order ID',
      'Date',
      'Time',
      'Status',
      'Payment Method',
      'Cashier',
      'Items',
      'Subtotal',
      'Seven Game Fee',
      'Discount',
      'Total Bill',
    ];
    const rows = orders.map((o) => {
      const dt = new Date(o.createdAtMs);
      const itemsText = o.items.map((i) => `${i.quantity}x ${i.name}`).join('; ');
      return [
        o.orderNumber,
        dt.toLocaleDateString(),
        dt.toLocaleTimeString(),
        o.orderStatus,
        o.paymentMethod,
        o.cashierName,
        `"${itemsText.replace(/"/g, '""')}"`,
        o.subtotal.toFixed(2),
        o.sevenGameEntryFee.toFixed(2),
        o.discountAmount.toFixed(2),
        o.totalBill.toFixed(2),
      ].join(',');
    });
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sweet-bangla-sales-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleClearAllOrders = async () => {
    setClearingOrders(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const removedCount = await clearAllOrdersAndResetCounter();
      setConfirmClearOrders(false);
      setNotice(
        `Removed ${removedCount} ${removedCount === 1 ? 'order' : 'orders'} and reset next Order ID to 1001 across all devices.`
      );
    } catch {
      setErrorMsg('Could not remove orders. Please try again.');
    } finally {
      setClearingOrders(false);
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = Number(newPrice);
    if (!newName.trim() || !Number.isFinite(priceNum) || priceNum < 0) {
      setErrorMsg('Please enter a valid product name and non-negative price.');
      return;
    }
    setSavingProduct(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      await createProduct({
        name: newName.trim(),
        category: newCategory,
        price: priceNum,
        imageUrl: newImageUrl.trim(),
        visualVariant: newVisualVariant,
        inStock: true,
        sortOrder: products.length + 1,
      });
      setNewName('');
      setNewPrice('');
      setNewImageUrl('');
      setNotice('Product added to live menu.');
    } catch {
      setErrorMsg('Could not add product.');
    } finally {
      setSavingProduct(false);
    }
  };

  const startEditProduct = (p: Product) => {
    setEditingProductId(p.id);
    setEditName(p.name);
    setEditCategory(p.category);
    setEditPrice(String(p.price));
    setEditVisualVariant(p.visualVariant || 'milk-chocolate');
    setEditImageUrl(p.imageUrl || '');
    setEditInStock(p.inStock);
  };

  const handleSaveEditProduct = async (p: Product) => {
    const priceNum = Number(editPrice);
    if (!editName.trim() || !Number.isFinite(priceNum) || priceNum < 0) {
      setErrorMsg('Invalid product name or price.');
      return;
    }
    setSavingProduct(true);
    setErrorMsg(null);
    try {
      await updateProduct(p.id, {
        name: editName.trim(),
        category: editCategory,
        price: priceNum,
        imageUrl: editImageUrl.trim(),
        visualVariant: editVisualVariant,
        inStock: editInStock,
        sortOrder: p.sortOrder,
      });
      setEditingProductId(null);
      setNotice(`Updated ${editName.trim()} across all devices.`);
    } catch {
      setErrorMsg('Could not update product.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    setSavingProduct(true);
    setErrorMsg(null);
    try {
      await removeProduct(productId);
      setConfirmDeleteId(null);
      setNotice('Product removed from catalog.');
    } catch {
      setErrorMsg('Could not delete product.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleRestoreDefaults = async () => {
    setSavingProduct(true);
    setErrorMsg(null);
    try {
      await restoreDefaultMenu(staff.uid);
      setNotice('Restored initial 11 Sweet Bangla menu items.');
    } catch {
      setErrorMsg('Could not restore default menu.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const dataUrl = await resizeImageFileToDataUrl(file);
      setBrandLogoDataUrl(dataUrl);
      setNotice('Logo preview updated. Click "Save Branding" to sync across devices.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not process uploaded logo.');
    }
  };

  const handlePaytmQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const dataUrl = await resizeImageFileToDataUrl(file);
      setBrandPaytmQrDataUrl(dataUrl);
      setNotice('Custom Paytm QR updated. Click "Save Branding" to sync across devices.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not process uploaded QR image.');
    }
  };

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBrand(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      await saveBrandingSettings(
        {
          eventName: brandEventName,
          brandName: brandTitle,
          subtitle: brandSubtitle,
          paytmNumber: brandPaytm,
          paytmUpiId: brandPaytmUpiId,
          paytmQrDataUrl: brandPaytmQrDataUrl,
          logoDataUrl: brandLogoDataUrl,
        },
        staff.uid
      );
      setNotice('Branding, Paytm QR, and Raunaq-e-Virasat logo saved across all devices.');
    } catch {
      setErrorMsg('Could not save branding settings.');
    } finally {
      setSavingBrand(false);
    }
  };

  const handleSaveStaffMember = async (member: StaffMember) => {
    setSavingStaffUid(member.uid);
    setErrorMsg(null);
    setNotice(null);
    try {
      const nextRole = staffRoles[member.uid] ?? member.role;
      const nextLabel = staffLabels[member.uid] ?? member.operatorLabel;
      await updateStaffRoleByAdmin(member.uid, nextRole, nextLabel);
      setNotice(`Updated access for ${member.displayName}.`);
    } catch {
      setErrorMsg('Could not update staff role.');
    } finally {
      setSavingStaffUid(null);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header & Sub-navigation */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E5D8C8] pb-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#3B2219]">
            Administrator & Reports
          </h2>
          <p className="text-sm text-[#6B4F43] mt-0.5">
            Live revenue analytics, menu & price control, Raunaq-e-Virasat branding, and staff access.
          </p>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          {[
            { id: 'sales', label: 'Sales Report' },
            { id: 'products', label: 'Products & Prices' },
            { id: 'branding', label: 'Logo & Stall Info' },
            { id: 'staff', label: 'Staff Access' },
          ].map((tab) => {
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  onSubTabChange(tab.id as AdminSubTab);
                  setNotice(null);
                  setErrorMsg(null);
                }}
                className={`relative px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#FAF6F0]'
                    : 'bg-white border border-[#E5D8C8] text-[#5C4033] hover:bg-[#EFE6D8]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="admin-subtab-pill"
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

      {notice && (
        <div className="p-3.5 rounded-xl bg-[#EEF6F6] border border-[#A9D1D3] text-xs font-semibold text-[#0A464A]">
          {notice}
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-[#FDF2F2] border border-[#F5C2C2] text-xs font-semibold text-[#9B2C2C]">
          {errorMsg}
        </div>
      )}

      {/* TAB 1: SALES REPORT */}
      {activeSubTab === 'sales' && (
        <div className="space-y-6 animate-fade-slide-up">
          {/* 8 KPI Metrics Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E5D8C8] rounded-xl p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm">
              <p className="text-xs text-[#6B4F43]">Total Sales (Net)</p>
              <p className="text-2xl font-bold font-mono-tabular text-[#3B2219] mt-1">
                ₹{salesMetrics.totalSales.toFixed(2)}
              </p>
            </div>
            <div className="bg-white border border-[#E5D8C8] rounded-xl p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm">
              <p className="text-xs text-[#6B4F43]">Total Orders</p>
              <p className="text-2xl font-bold font-mono-tabular text-[#3B2219] mt-1">
                {salesMetrics.totalOrders}
              </p>
            </div>
            <div className="bg-white border border-[#E5D8C8] rounded-xl p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm">
              <p className="text-xs text-[#6B4F43]">Cash Collections</p>
              <p className="text-2xl font-bold font-mono-tabular text-[#3B2219] mt-1">
                ₹{salesMetrics.cashCollections.toFixed(2)}
              </p>
            </div>
            <div className="bg-white border border-[#E5D8C8] rounded-xl p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm">
              <p className="text-xs text-[#6B4F43]">Paytm Collections</p>
              <p className="text-2xl font-bold font-mono-tabular text-[#0E5E63] mt-1">
                ₹{salesMetrics.paytmCollections.toFixed(2)}
              </p>
            </div>
            <div className="bg-white border border-[#E5D8C8] rounded-xl p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm">
              <p className="text-xs text-[#6B4F43]">Seven Game Fees</p>
              <p className="text-2xl font-bold font-mono-tabular text-[#B57B14] mt-1">
                ₹{salesMetrics.totalGameFees.toFixed(2)}
              </p>
            </div>
            <div className="bg-white border border-[#E5D8C8] rounded-xl p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm">
              <p className="text-xs text-[#6B4F43]">Total Discounts</p>
              <p className="text-2xl font-bold font-mono-tabular text-[#5C4033] mt-1">
                ₹{salesMetrics.totalDiscounts.toFixed(2)}
              </p>
            </div>
            <div className="bg-white border border-[#E5D8C8] rounded-xl p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm">
              <p className="text-xs text-[#6B4F43]">Completed Orders</p>
              <p className="text-2xl font-bold font-mono-tabular text-[#0E5E63] mt-1">
                {salesMetrics.completedCount}
              </p>
            </div>
            <div className="bg-white border border-[#E5D8C8] rounded-xl p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm">
              <p className="text-xs text-[#6B4F43]">Cancelled Orders</p>
              <p className="text-2xl font-bold font-mono-tabular text-[#9B2C2C] mt-1">
                {salesMetrics.cancelledCount}
              </p>
            </div>
          </div>

          {/* Daily Sales Summary */}
          <div className="bg-white border border-[#E5D8C8] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5D8C8] flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#3B2219]">
                  Daily Sales Summary
                </h3>
                <p className="text-xs text-[#6B4F43]">
                  Cancelled orders are excluded from net revenue totals while remaining logged.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={orders.length === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FAF6F0] border border-[#DFD1C0] text-xs font-semibold text-[#3B2219] rounded-lg hover:bg-[#EFE6D8] disabled:opacity-50 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
                {!confirmClearOrders ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClearOrders(true)}
                    disabled={orders.length === 0 || clearingOrders}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FDF2F2] border border-[#F5C2C2] text-xs font-semibold text-[#9B2C2C] rounded-lg hover:bg-[#FBE4E4] disabled:opacity-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove All Orders
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FDF2F2] border border-[#F5C2C2]">
                    <span className="text-xs font-semibold text-[#9B2C2C]">
                      Delete all {orders.length} orders & reset IDs to 1001?
                    </span>
                    <button
                      type="button"
                      onClick={handleClearAllOrders}
                      disabled={clearingOrders}
                      className="px-2.5 py-1 bg-[#9B2C2C] text-white text-xs font-bold rounded hover:bg-[#7B2121] disabled:opacity-50 cursor-pointer"
                    >
                      {clearingOrders ? 'Removing...' : 'Confirm Delete'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearOrders(false)}
                      disabled={clearingOrders}
                      className="px-2 py-1 text-xs font-semibold text-[#5C4033] hover:text-[#2A1812] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>

            {dailySummary.length === 0 ? (
              <p className="p-8 text-center text-sm text-[#6B4F43]">
                No transactions recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FAF6F0] border-b border-[#E5D8C8] text-xs font-semibold text-[#5C4033]">
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4 text-right">Orders</th>
                      <th className="py-3 px-4 text-right">Cancelled</th>
                      <th className="py-3 px-4 text-right">Cash</th>
                      <th className="py-3 px-4 text-right">Paytm</th>
                      <th className="py-3 px-4 text-right">Game Fees</th>
                      <th className="py-3 px-4 text-right">Discounts</th>
                      <th className="py-3 px-4 text-right">Net Sales</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE6D8] text-sm font-mono-tabular">
                    {dailySummary.map((row) => (
                      <tr key={row.dateKey}>
                        <td className="py-3 px-4 font-sans font-semibold text-[#2A1812]">
                          {row.dateKey}
                        </td>
                        <td className="py-3 px-4 text-right">{row.ordersCount}</td>
                        <td className="py-3 px-4 text-right text-[#9B2C2C]">{row.cancelledCount}</td>
                        <td className="py-3 px-4 text-right">₹{row.cashTotal.toFixed(2)}</td>
                        <td className="py-3 px-4 text-right text-[#0E5E63]">
                          ₹{row.paytmTotal.toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-right">₹{row.gameFees.toFixed(2)}</td>
                        <td className="py-3 px-4 text-right">₹{row.discounts.toFixed(2)}</td>
                        <td className="py-3 px-4 text-right font-bold text-[#3B2219]">
                          ₹{row.netSales.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Individual Transactions */}
          <div className="bg-white border border-[#E5D8C8] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5D8C8]">
              <h3 className="font-display text-lg font-bold text-[#3B2219]">
                Individual Transactions
              </h3>
            </div>
            {orders.length === 0 ? (
              <p className="p-8 text-center text-sm text-[#6B4F43]">No orders recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FAF6F0] border-b border-[#E5D8C8] text-xs font-semibold text-[#5C4033]">
                      <th className="py-2.5 px-4">Order ID</th>
                      <th className="py-2.5 px-4">Time</th>
                      <th className="py-2.5 px-4">Cashier</th>
                      <th className="py-2.5 px-4">Payment</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Game Fee</th>
                      <th className="py-2.5 px-4 text-right">Discount</th>
                      <th className="py-2.5 px-4 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE6D8] text-xs">
                    {orders.map((o) => (
                      <tr key={o.id}>
                        <td className="py-2.5 px-4 font-bold font-mono-tabular text-[#3B2219]">
                          {o.orderNumber}
                        </td>
                        <td className="py-2.5 px-4 font-mono-tabular text-[#6B4F43]">
                          {new Date(o.createdAtMs).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="py-2.5 px-4 text-[#2A1812]">{o.cashierName}</td>
                        <td className="py-2.5 px-4 text-[#5C4033]">
                          {o.paymentMethod === PaymentMethod.PAYTM ? 'Paytm' : 'Cash'}
                        </td>
                        <td className="py-2.5 px-4 font-semibold capitalize">
                          <span
                            className={
                              o.orderStatus === OrderStatus.CANCELLED
                                ? 'text-[#9B2C2C]'
                                : o.orderStatus === OrderStatus.COMPLETED
                                  ? 'text-[#0E5E63]'
                                  : 'text-[#B57B14]'
                            }
                          >
                            {o.orderStatus}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">
                          ₹{o.sevenGameEntryFee.toFixed(0)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">
                          ₹{o.discountAmount.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-bold font-mono-tabular text-[#3B2219]">
                          ₹{o.totalBill.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PRODUCTS & PRICING */}
      {activeSubTab === 'products' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start animate-fade-slide-up">
          {/* Add Product Form */}
          <form
            onSubmit={handleAddProduct}
            className="lg:col-span-4 bg-white border border-[#E5D8C8] rounded-xl p-5 space-y-4"
          >
            <h3 className="font-display text-lg font-bold text-[#3B2219]">Add New Product</h3>
            <div>
              <label className="block text-xs font-medium text-[#5C4033] mb-1">
                Product Name
              </label>
              <input
                type="text"
                required
                maxLength={MAX_PRODUCT_NAME_LENGTH}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Mishti Doi (100g)"
                className="w-full px-3 py-2 text-sm bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg focus:outline-none focus:border-[#0E5E63]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#5C4033] mb-1">
                  Category
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as ProductCategory)}
                  className="w-full px-3 py-2 text-sm bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg focus:outline-none focus:border-[#0E5E63]"
                >
                  <option value={ProductCategory.CHOCOLATES}>Chocolates</option>
                  <option value={ProductCategory.BENGALI_SWEETS}>Bengali Sweets</option>
                  <option value={ProductCategory.SAVOURIES}>Savouries</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C4033] mb-1">
                  Price (₹)
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  step="1"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  placeholder="40"
                  className="w-full px-3 py-2 text-sm font-mono-tabular bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg focus:outline-none focus:border-[#0E5E63]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5C4033] mb-1">
                Card Artwork Style
              </label>
              <select
                value={newVisualVariant}
                onChange={(e) => setNewVisualVariant(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg focus:outline-none focus:border-[#0E5E63]"
              >
                {VISUAL_VARIANTS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5C4033] mb-1">
                Optional Image Path / URL
              </label>
              <input
                type="text"
                value={newImageUrl}
                onChange={(e) => setNewImageUrl(e.target.value)}
                placeholder="Leave blank for boutique illustration"
                className="w-full px-3 py-2 text-sm bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg focus:outline-none focus:border-[#0E5E63]"
              />
            </div>

            <button
              type="submit"
              disabled={savingProduct}
              className="w-full py-2.5 px-4 bg-[#3B2219] text-[#FAF6F0] text-xs font-bold rounded-lg hover:bg-[#2A1812] disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {savingProduct ? 'Saving...' : 'Add Product'}
            </button>

            <div className="pt-3 border-t border-[#EFE6D8]">
              <button
                type="button"
                onClick={handleRestoreDefaults}
                disabled={savingProduct}
                className="w-full py-2 px-3 border border-[#DFD1C0] text-xs font-semibold text-[#5C4033] rounded-lg hover:bg-[#FAF6F0] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restore Default 11 Menu Items
              </button>
            </div>
          </form>

          {/* Product Catalog Table */}
          <div className="lg:col-span-8 bg-white border border-[#E5D8C8] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5D8C8] flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#3B2219]">
                Live Menu Catalog ({products.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAF6F0] border-b border-[#E5D8C8] text-xs font-semibold text-[#5C4033]">
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Price</th>
                    <th className="py-3 px-4">Availability</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE6D8] text-sm">
                  {products.map((p) => {
                    const isEditing = editingProductId === p.id;
                    return (
                      <tr key={p.id}>
                        <td className="py-3 px-4">
                          {isEditing ? (
                            <div className="space-y-1.5">
                              <input
                                type="text"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                className="w-full px-2.5 py-1.5 text-sm bg-[#FAF6F0] border border-[#0E5E63] rounded"
                              />
                              <select
                                value={editVisualVariant}
                                onChange={(e) => setEditVisualVariant(e.target.value)}
                                className="w-full px-2 py-1 text-xs bg-[#FAF6F0] border border-[#DFD1C0] rounded"
                              >
                                {VISUAL_VARIANTS.map((v) => (
                                  <option key={v.id} value={v.id}>
                                    {v.label}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                value={editImageUrl}
                                onChange={(e) => setEditImageUrl(e.target.value)}
                                placeholder="Image URL (optional)"
                                className="w-full px-2 py-1 text-xs bg-[#FAF6F0] border border-[#DFD1C0] rounded"
                              />
                            </div>
                          ) : (
                            <span className="font-semibold text-[#2A1812]">{p.name}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-[#5C4033]">
                          {isEditing ? (
                            <select
                              value={editCategory}
                              onChange={(e) =>
                                setEditCategory(e.target.value as ProductCategory)
                              }
                              className="px-2 py-1.5 text-xs bg-[#FAF6F0] border border-[#0E5E63] rounded"
                            >
                              <option value={ProductCategory.CHOCOLATES}>Chocolates</option>
                              <option value={ProductCategory.BENGALI_SWEETS}>
                                Bengali Sweets
                              </option>
                              <option value={ProductCategory.SAVOURIES}>Savouries</option>
                            </select>
                          ) : (
                            p.category
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono-tabular font-semibold">
                          {isEditing ? (
                            <input
                              type="number"
                              min={0}
                              value={editPrice}
                              onChange={(e) => setEditPrice(e.target.value)}
                              className="w-20 px-2 py-1.5 text-sm bg-[#FAF6F0] border border-[#0E5E63] rounded"
                            />
                          ) : (
                            `₹${p.price}`
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {isEditing ? (
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editInStock}
                                onChange={(e) => setEditInStock(e.target.checked)}
                                className="accent-[#0E5E63]"
                              />
                              <span>In Stock</span>
                            </label>
                          ) : (
                            <span
                              className={
                                p.inStock
                                  ? 'text-[#0E5E63] font-semibold'
                                  : 'text-[#9B2C2C] font-semibold'
                              }
                            >
                              {p.inStock ? 'In Stock' : 'Out of Stock'}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleSaveEditProduct(p)}
                                className="px-2.5 py-1 bg-[#0E5E63] text-white text-xs font-semibold rounded hover:bg-[#0A464A] cursor-pointer"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingProductId(null)}
                                className="text-xs text-[#6B4F43] hover:text-[#2A1812] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : confirmDeleteId === p.id ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleDeleteProduct(p.id)}
                                className="px-2.5 py-1 bg-[#9B2C2C] text-white text-xs font-semibold rounded cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-xs text-[#6B4F43] cursor-pointer"
                              >
                                Keep
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => startEditProduct(p)}
                                aria-label={`Edit ${p.name}`}
                                className="p-1.5 text-[#5C4033] hover:text-[#0E5E63] cursor-pointer"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(p.id)}
                                aria-label={`Delete ${p.name}`}
                                className="p-1.5 text-[#8C6D5E] hover:text-[#9B2C2C] cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: EVENT LOGO & BRANDING */}
      {activeSubTab === 'branding' && (
        <form
          onSubmit={handleSaveBranding}
          className="max-w-2xl bg-white border border-[#E5D8C8] rounded-xl p-6 space-y-5 animate-fade-slide-up"
        >
          <h3 className="font-display text-lg font-bold text-[#3B2219]">
            Raunaq-e-Virasat Event Logo & Stall Settings
          </h3>

          <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-5 border-b border-[#EFE6D8]">
            <div className="w-24 h-24 rounded-xl overflow-hidden border border-[#E5D8C8] bg-[#FAF6F0] shrink-0">
              <img
                src={brandLogoDataUrl || DEFAULT_EVENT_LOGO_PATH}
                alt="Event Logo Preview"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="space-y-2.5">
              <p className="text-xs text-[#6B4F43]">
                Upload the official Raunaq-e-Virasat event logo. It resizes automatically and syncs live to all connected devices.
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="inline-flex items-center gap-2 px-4 py-2 bg-[#3B2219] text-[#FAF6F0] text-xs font-semibold rounded-lg hover:bg-[#2A1812] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Upload Event Logo
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="sr-only"
                  />
                </label>
                {brandLogoDataUrl && (
                  <button
                    type="button"
                    onClick={() => setBrandLogoDataUrl('')}
                    className="px-3 py-2 border border-[#DFD1C0] text-xs font-semibold text-[#5C4033] rounded-lg hover:bg-[#FAF6F0] cursor-pointer"
                  >
                    Reset to Default Crest
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#5C4033] mb-1">
                Event Name
              </label>
              <input
                type="text"
                value={brandEventName}
                onChange={(e) => setBrandEventName(e.target.value)}
                maxLength={80}
                className="w-full px-3 py-2 text-sm bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg focus:outline-none focus:border-[#0E5E63]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C4033] mb-1">
                Paytm Payment Number
              </label>
              <input
                type="text"
                value={brandPaytm}
                onChange={(e) => setBrandPaytm(e.target.value)}
                maxLength={20}
                className="w-full px-3 py-2 text-sm font-mono-tabular bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg focus:outline-none focus:border-[#0E5E63]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C4033] mb-1">
                Brand Title
              </label>
              <input
                type="text"
                value={brandTitle}
                onChange={(e) => setBrandTitle(e.target.value)}
                maxLength={80}
                className="w-full px-3 py-2 text-sm bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg focus:outline-none focus:border-[#0E5E63]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C4033] mb-1">
                Subtitle
              </label>
              <input
                type="text"
                value={brandSubtitle}
                onChange={(e) => setBrandSubtitle(e.target.value)}
                maxLength={120}
                className="w-full px-3 py-2 text-sm bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg focus:outline-none focus:border-[#0E5E63]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#5C4033] mb-1">
                Paytm / UPI ID (used to generate dynamic QR codes)
              </label>
              <input
                type="text"
                value={brandPaytmUpiId}
                onChange={(e) => setBrandPaytmUpiId(e.target.value)}
                maxLength={100}
                placeholder="9650409996@ptsbi"
                className="w-full px-3 py-2 text-sm font-mono-tabular bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg focus:outline-none focus:border-[#0E5E63]"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#EFE6D8] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#3B2219]">
                Paytm QR Code Mode
              </p>
              <p className="text-xs text-[#6B4F43]">
                {brandPaytmQrDataUrl
                  ? 'Using custom uploaded Paytm QR image.'
                  : 'Auto-generating live UPI QR code with exact order amount.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#FAF6F0] border border-[#DFD1C0] text-xs font-semibold text-[#3B2219] rounded-lg hover:bg-[#EFE6D8] cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Upload Custom Paytm QR
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePaytmQrUpload}
                  className="sr-only"
                />
              </label>
              {brandPaytmQrDataUrl && (
                <button
                  type="button"
                  onClick={() => setBrandPaytmQrDataUrl('')}
                  className="px-3 py-2 border border-[#DFD1C0] text-xs font-semibold text-[#5C4033] rounded-lg hover:bg-[#FAF6F0] cursor-pointer"
                >
                  Use Auto UPI QR
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => {
                setBrandEventName(DEFAULT_BRANDING.eventName);
                setBrandTitle(DEFAULT_BRANDING.brandName);
                setBrandSubtitle(DEFAULT_BRANDING.subtitle);
                setBrandPaytm(DEFAULT_BRANDING.paytmNumber);
                setBrandPaytmUpiId(DEFAULT_BRANDING.paytmUpiId);
              }}
              className="text-xs font-medium text-[#6B4F43] hover:text-[#2A1812] cursor-pointer"
            >
              Reset Text Defaults
            </button>

            <button
              type="submit"
              disabled={savingBrand}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0E5E63] text-white text-xs font-bold rounded-lg hover:bg-[#0A464A] disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {savingBrand ? 'Saving...' : 'Save Branding'}
            </button>
          </div>
        </form>
      )}

      {/* TAB 4: STAFF ACCESS */}
      {activeSubTab === 'staff' && (
        <div className="bg-white border border-[#E5D8C8] rounded-xl overflow-hidden animate-fade-slide-up">
          <div className="px-5 py-4 border-b border-[#E5D8C8] space-y-2">
            <div>
              <h3 className="font-display text-lg font-bold text-[#3B2219]">
                Stall Operators & Role-Based Access
              </h3>
              <p className="text-xs text-[#6B4F43] mt-0.5">
                When Aishik, Namasya, or preparation staff sign in on another device with Google, approve and assign their role here.
              </p>
            </div>
            <div className="p-3 rounded-lg bg-[#EEF6F6] border border-[#CFE4E5] text-xs text-[#0A464A]">
              <span className="font-bold">Pre-Approved Stall Administrators & Editors (Owners):</span>{' '}
              <span className="font-mono-tabular">roy.tanushree@gmail.com</span>,{' '}
              <span className="font-mono-tabular font-semibold">namasyatherockstar@gmail.com</span>{' '}
              — automatically granted full Administrator & editing permissions (Menu & Prices, Orders, Logo & Branding, and Staff Access) on Google Sign-In.
            </div>
          </div>

          {!isOwnerEmail(staff.email) ? (
            <p className="p-6 text-sm text-[#6B4F43]">
              Only stall owners can list and modify staff accounts.
            </p>
          ) : allStaff.length === 0 ? (
            <p className="p-8 text-center text-sm text-[#6B4F43]">No staff accounts registered yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAF6F0] border-b border-[#E5D8C8] text-xs font-semibold text-[#5C4033]">
                    <th className="py-3 px-4">Google Account</th>
                    <th className="py-3 px-4">Operator Label</th>
                    <th className="py-3 px-4">Requested</th>
                    <th className="py-3 px-4">Assigned Role</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE6D8] text-sm">
                  {allStaff.map((m) => {
                    const currentRole = staffRoles[m.uid] ?? m.role;
                    const currentLabel = staffLabels[m.uid] ?? m.operatorLabel;
                    const isSelfBootstrapped = isOwnerEmail(m.email);
                    return (
                      <tr key={m.uid}>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-[#2A1812]">{m.displayName}</div>
                          <div className="text-xs text-[#6B4F43]">{m.email}</div>
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="text"
                            value={currentLabel}
                            onChange={(e) =>
                              setStaffLabels((prev) => ({ ...prev, [m.uid]: e.target.value }))
                            }
                            maxLength={60}
                            className="px-2.5 py-1.5 text-xs bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg w-36"
                          />
                        </td>
                        <td className="py-3 px-4 text-xs text-[#6B4F43] capitalize">
                          {m.requestedRole}
                        </td>
                        <td className="py-3 px-4">
                          <select
                            value={currentRole}
                            disabled={isSelfBootstrapped}
                            onChange={(e) =>
                              setStaffRoles((prev) => ({
                                ...prev,
                                [m.uid]: e.target.value as UserRole,
                              }))
                            }
                            className="px-2.5 py-1.5 text-xs font-semibold bg-[#FAF6F0] border border-[#DFD1C0] rounded-lg disabled:opacity-60"
                          >
                            <option value={UserRole.PENDING}>Pending Approval</option>
                            <option value={UserRole.CASHIER}>Cashier</option>
                            <option value={UserRole.PREP}>Preparation Staff</option>
                            <option value={UserRole.ADMIN}>Administrator</option>
                          </select>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            disabled={savingStaffUid === m.uid}
                            onClick={() => handleSaveStaffMember(m)}
                            className="px-3 py-1.5 bg-[#0E5E63] text-white text-xs font-semibold rounded-lg hover:bg-[#0A464A] disabled:opacity-50 cursor-pointer"
                          >
                            {savingStaffUid === m.uid ? 'Saving...' : 'Save'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
