import React, { useState } from 'react';
import { 
  X, 
  Store, 
  Search, 
  ShoppingBag, 
  CreditCard, 
  Banknote, 
  ArrowRightLeft, 
  Plus, 
  Minus, 
  Trash2, 
  Printer, 
  CheckCircle2, 
  Package,
  Layers
} from 'lucide-react';
import { StoreProduct, StoreOrder, ProductVariantItem } from '../../types/storeStudio';
import { storeStudioService } from '../../services/storeStudioService';
import { toast } from 'react-toastify';

interface StorefrontPosModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: StoreProduct[];
  currencySymbol?: string;
  currencyCode?: string;
  isDark?: boolean;
  onSaleComplete?: (order: StoreOrder) => void;
}

interface CartItem {
  cartItemId: string;
  product: StoreProduct;
  quantity: number;
  selectedVariant?: ProductVariantItem;
}

export const StorefrontPosModal: React.FC<StorefrontPosModalProps> = ({
  isOpen,
  onClose,
  products,
  currencySymbol = '$',
  currencyCode = 'USD',
  isDark = false,
  onSaleComplete
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'physical'>('all');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [customerPhone, setCustomerPhone] = useState('+1 (555) 000-0000');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'transfer'>('cash');
  const [cashTendered, setCashTendered] = useState<string>('0');
  const [completedOrder, setCompletedOrder] = useState<StoreOrder | null>(null);
  const [variantPickerProduct, setVariantPickerProduct] = useState<StoreProduct | null>(null);

  if (!isOpen) return null;

  const filteredProducts = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (p.sku && p.sku.toLowerCase().includes(searchQuery.toLowerCase()));
    if (!matchesSearch) return false;
    if (filterType === 'physical') {
      return p.type === 'physical' || p.format.toLowerCase().includes('physical');
    }
    return true;
  });

  const addToCart = (product: StoreProduct, variant?: ProductVariantItem) => {
    const key = `${product.id}_${variant?.id || 'base'}`;
    setCart(prev => {
      const existing = prev.find(item => item.cartItemId === key);
      if (existing) {
        return prev.map(item => 
          item.cartItemId === key 
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { cartItemId: key, product, quantity: 1, selectedVariant: variant }];
    });
    if (variant) {
      toast.success(`Added ${product.name} (${variant.title})`);
    }
  };

  const updateQuantity = (cartItemId: string, delta: number) => {
    setCart(prev => {
      return prev.map(item => {
        if (item.cartItemId === cartItemId) {
          const newQty = item.quantity + delta;
          return newQty > 0 ? { ...item, quantity: newQty } : null;
        }
        return item;
      }).filter(Boolean) as CartItem[];
    });
  };

  const removeFromCart = (cartItemId: string) => {
    setCart(prev => prev.filter(i => i.cartItemId !== cartItemId));
  };

  const subtotal = cart.reduce((sum, item) => {
    const p = item.selectedVariant ? item.selectedVariant.price : item.product.price;
    return sum + (p * item.quantity);
  }, 0);
  const totalDue = subtotal;
  const numTendered = parseFloat(cashTendered) || 0;
  const changeReturn = paymentMethod === 'cash' ? Math.max(0, numTendered - totalDue) : 0;

  const handleCheckout = () => {
    if (cart.length === 0) return;
    if (paymentMethod === 'cash' && numTendered < totalDue && numTendered > 0) {
      toast.warn(`Cash tendered (${currencySymbol}${numTendered}) is less than total due (${currencySymbol}${totalDue})`);
    }

    const { order } = storeStudioService.processPosSale({
      customerName,
      customerPhone,
      items: cart,
      paymentMethod,
      cashTendered: paymentMethod === 'cash' ? (numTendered || totalDue) : totalDue,
      currency: currencyCode
    });

    setCompletedOrder(order);
    if (onSaleComplete) onSaleComplete(order);
    toast.success(`POS Sale ${order.orderNumber} Completed! (${currencySymbol}${totalDue.toFixed(2)})`);
  };

  const resetForNewSale = () => {
    setCart([]);
    setCashTendered('0');
    setCompletedOrder(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn font-sans">
      <div className={`relative w-full max-w-5xl rounded-3xl shadow-2xl border overflow-hidden flex flex-col max-h-[92vh] ${
        isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#E8E4DC]'
      }`}>
        {/* Header */}
        <div className={`px-6 py-4 border-b flex items-center justify-between ${
          isDark ? 'border-zinc-800 bg-zinc-950' : 'border-[#E8E4DC] bg-[#F8F7F4]'
        }`}>
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
              isDark ? 'bg-[#FF9B35]/15 text-[#FF9B35]' : 'bg-[#FFF5EC] text-[#FF9B35]'
            }`}>
              <Store className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className={`text-base font-bold ${isDark ? 'text-zinc-100' : 'text-[#17191D]'}`}>Point of Sale (POS) Counter</h2>
                <span className={`text-[11px] font-medium ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>
                  · Headquarters / Main Warehouse
                </span>
              </div>
              <p className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-[#52545A]'}`}>
                Process in-person retail orders, scan SKUs, and issue instant store receipts
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className={`p-1.5 rounded-full transition-colors cursor-pointer ${
              isDark ? 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800' : 'text-[#777A80] hover:text-[#17191D] hover:bg-[#F2EFE9]'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        {completedOrder ? (
          /* Receipt Screen */
          <div className="p-8 flex flex-col items-center justify-center space-y-6 text-center max-w-lg mx-auto">
            <div className={`w-16 h-16 rounded-full border flex items-center justify-center ${
              isDark ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400' : 'bg-emerald-50 border-emerald-200 text-emerald-600'
            }`}>
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <span className={`text-xs font-mono font-bold uppercase tracking-widest block ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                Transaction Successful
              </span>
              <h3 className={`text-2xl font-bold mt-1 ${isDark ? 'text-zinc-100' : 'text-[#17191D]'}`}>Receipt {completedOrder.orderNumber}</h3>
              <p className={`text-xs mt-1 ${isDark ? 'text-zinc-400' : 'text-[#52545A]'}`}>
                Completed {new Date(completedOrder.createdAt).toLocaleTimeString()} · {completedOrder.customerName}
              </p>
            </div>

            <div className={`w-full p-4 rounded-2xl border border-dashed font-mono text-xs space-y-2 text-left tabular-nums ${
              isDark ? 'border-zinc-700 bg-zinc-950' : 'border-[#D4CFC4] bg-[#F8F7F4]'
            }`}>
              <div className={`flex justify-between font-bold border-b pb-2 ${
                isDark ? 'border-zinc-800 text-zinc-100' : 'border-[#E8E4DC] text-[#17191D]'
              }`}>
                <span>ITEM</span>
                <span>TOTAL</span>
              </div>
              {completedOrder.items.map((it, idx) => (
                <div key={idx} className={`flex justify-between ${isDark ? 'text-zinc-300' : 'text-[#52545A]'}`}>
                  <span>{it.quantity}x {it.name}</span>
                  <span>{currencySymbol}{(it.price * it.quantity).toFixed(2)}</span>
                </div>
              ))}
              <div className={`border-t pt-2 space-y-1 font-bold ${isDark ? 'border-zinc-800' : 'border-[#E8E4DC]'}`}>
                <div className={`flex justify-between text-sm ${isDark ? 'text-zinc-100' : 'text-[#17191D]'}`}>
                  <span>TOTAL DUE:</span>
                  <span>{currencySymbol}{completedOrder.total.toFixed(2)}</span>
                </div>
                <div className={`flex justify-between text-[11px] ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>
                  <span>Payment Method:</span>
                  <span className="uppercase">{completedOrder.paymentMethod}</span>
                </div>
                {completedOrder.paymentMethod === 'cash' && (
                  <>
                    <div className={`flex justify-between text-[11px] ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>
                      <span>Cash Tendered:</span>
                      <span>{currencySymbol}{(completedOrder.cashTendered || completedOrder.total).toFixed(2)}</span>
                    </div>
                    <div className={`flex justify-between text-[11px] ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                      <span>Change Return:</span>
                      <span>{currencySymbol}{(completedOrder.changeReturn || 0).toFixed(2)}</span>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3 w-full">
              <button
                onClick={() => window.print()}
                className={`flex-1 py-2.5 rounded-full border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                  isDark ? 'border-zinc-800 bg-zinc-950 text-zinc-200 hover:bg-zinc-800' : 'border-[#E8E4DC] hover:bg-[#F2EFE9] text-[#17191D]'
                }`}
              >
                <Printer className="w-4 h-4" />
                <span>Print Receipt</span>
              </button>
              <button
                onClick={resetForNewSale}
                className="flex-1 py-2.5 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-semibold shadow-sm cursor-pointer"
              >
                New POS Sale
              </button>
            </div>
          </div>
        ) : (
          /* Split View POS Interface */
          <div className="flex-1 grid grid-cols-12 min-h-0 overflow-hidden">
            {/* Left Products Grid */}
            <div className={`col-span-7 border-r flex flex-col p-5 overflow-hidden ${
              isDark ? 'border-zinc-800 bg-zinc-950' : 'border-[#E8E4DC] bg-[#F8F7F4]'
            }`}>
              {/* Search & Filter */}
              <div className="flex items-center gap-2 mb-4">
                <div className="relative flex-1">
                  <Search className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${isDark ? 'text-zinc-500' : 'text-[#777A80]'}`} />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search products by name or SKU..."
                    className={`w-full pl-9 pr-3 py-2 rounded-full border text-xs focus:outline-hidden focus:border-[#FF9B35] ${
                      isDark
                        ? 'border-zinc-800 bg-zinc-900 text-zinc-100 placeholder-zinc-500'
                        : 'border-[#E8E4DC] bg-white text-[#17191D] placeholder-[#777A80]'
                    }`}
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setFilterType('all')}
                    className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      filterType === 'all'
                        ? isDark ? 'bg-white text-[#17191D]' : 'bg-[#17191D] text-white'
                        : isDark ? 'bg-zinc-900 border border-zinc-800 text-zinc-300 hover:bg-zinc-800' : 'bg-white border border-[#E8E4DC] text-[#52545A] hover:bg-[#F2EFE9]'
                    }`}
                  >
                    All
                  </button>
                  <button
                    onClick={() => setFilterType('physical')}
                    className={`px-3.5 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      filterType === 'physical'
                        ? isDark ? 'bg-white text-[#17191D]' : 'bg-[#17191D] text-white'
                        : isDark ? 'bg-zinc-900 border border-zinc-800 text-zinc-300 hover:bg-zinc-800' : 'bg-white border border-[#E8E4DC] text-[#52545A] hover:bg-[#F2EFE9]'
                    }`}
                  >
                    Physical Goods
                  </button>
                </div>
              </div>

              {/* Product Tiles Grid */}
              <div className="flex-1 overflow-y-auto grid grid-cols-2 gap-3 pr-1">
                {filteredProducts.map((prod) => (
                  <button
                    key={prod.id}
                    onClick={() => {
                      if (prod.variants && prod.variants.length > 0) {
                        setVariantPickerProduct(prod);
                      } else {
                        addToCart(prod);
                      }
                    }}
                    className={`p-3 rounded-2xl border hover:border-[#FF9B35] hover:shadow-sm transition-all text-left flex flex-col justify-between group cursor-pointer ${
                      isDark ? 'border-zinc-800 bg-zinc-900' : 'border-[#E8E4DC] bg-white'
                    }`}
                  >
                    <div>
                      <div className={`w-full h-24 rounded-xl overflow-hidden mb-2 relative ${isDark ? 'bg-zinc-950' : 'bg-[#F2EFE9]'}`}>
                        {prod.images?.[0] ? (
                          <img
                            src={prod.images[0]}
                            alt={prod.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className={`w-full h-full flex items-center justify-center ${isDark ? 'text-zinc-600' : 'text-[#777A80]'}`}>
                            <Package className="w-6 h-6" />
                          </div>
                        )}
                        <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#17191D]/85 text-white tracking-wider backdrop-blur-xs">
                          {prod.badge || prod.format.toUpperCase()}
                        </span>
                      </div>
                      <h4 className={`text-xs font-bold line-clamp-1 group-hover:text-[#FF9B35] transition-colors ${isDark ? 'text-zinc-100' : 'text-[#17191D]'}`}>
                        {prod.name}
                      </h4>
                      <p className={`text-[10px] mt-0.5 ${isDark ? 'text-zinc-500' : 'text-[#777A80]'}`}>SKU: {prod.sku || 'N/A'}</p>
                      {prod.variants && prod.variants.length > 0 && (
                        <span className="text-[10px] font-semibold text-[#FF9B35] mt-1 inline-flex items-center gap-1">
                          <Layers className="w-2.5 h-2.5" />
                          {prod.variants.length} Variants
                        </span>
                      )}
                    </div>

                    <div className={`flex items-center justify-between mt-3 pt-2 border-t ${isDark ? 'border-zinc-800' : 'border-[#E8E4DC]'}`}>
                      <span className={`text-xs font-bold font-mono tabular-nums ${isDark ? 'text-zinc-100' : 'text-[#17191D]'}`}>
                        {currencySymbol}{prod.price.toFixed(2)}
                      </span>
                      <span className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors ${
                        isDark
                          ? 'bg-[#FF9B35]/15 text-[#FF9B35] group-hover:bg-white group-hover:text-[#17191D]'
                          : 'bg-[#FFF5EC] text-[#FF9B35] group-hover:bg-[#17191D] group-hover:text-white'
                      }`}>
                        <Plus className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Right Register Panel (Dark themed terminal) */}
            <div className="col-span-5 bg-[#17191D] text-white flex flex-col p-5 justify-between">
              <div className="space-y-4">
                {/* Customer Details */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-zinc-400 font-bold uppercase tracking-wider mb-1">
                      Customer Name
                    </label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-white focus:outline-hidden focus:border-[#FF9B35]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-zinc-400 font-bold uppercase tracking-wider mb-1">
                      Phone / WhatsApp
                    </label>
                    <input
                      type="text"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-white focus:outline-hidden focus:border-[#FF9B35]"
                    />
                  </div>
                </div>

                {/* Cart Items List */}
                <div className="rounded-2xl bg-zinc-950/70 border border-zinc-800 p-3 max-h-48 overflow-y-auto space-y-2">
                  {cart.length === 0 ? (
                    <div className="py-8 text-center text-zinc-500 text-xs">
                      <ShoppingBag className="w-6 h-6 mx-auto mb-1.5 text-zinc-600 opacity-60" />
                      <span>Cart is currently empty</span>
                      <p className="text-[10px] text-zinc-600 mt-0.5">Click items on the left to add them to register</p>
                    </div>
                  ) : (
                    cart.map((item) => {
                      const itemPrice = item.selectedVariant ? item.selectedVariant.price : item.product.price;
                      return (
                        <div
                          key={item.cartItemId}
                          className="flex items-center justify-between text-xs py-1.5 border-b border-zinc-800/80 last:border-0"
                        >
                          <div className="min-w-0 flex-1 pr-2">
                            <p className="font-bold text-white truncate text-[11px]">{item.product.name}</p>
                            {item.selectedVariant && (
                              <span className="text-[10px] text-[#FF9B35] font-semibold block truncate">
                                {item.selectedVariant.title}
                              </span>
                            )}
                            <span className="text-[10px] text-zinc-400 font-mono tabular-nums">
                              {currencySymbol}{itemPrice.toFixed(2)} each
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              onClick={() => updateQuantity(item.cartItemId, -1)}
                              className="w-5 h-5 rounded-full bg-zinc-800 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-6 text-center text-xs font-bold text-white font-mono tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              onClick={() => updateQuantity(item.cartItemId, 1)}
                              className="w-5 h-5 rounded-full bg-zinc-800 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                            <span className="text-xs font-bold text-[#FF9B35] font-mono tabular-nums w-14 text-right">
                              {currencySymbol}{(itemPrice * item.quantity).toFixed(2)}
                            </span>
                            <button
                              onClick={() => removeFromCart(item.cartItemId)}
                              className="text-zinc-500 hover:text-rose-400 p-1 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Bottom Payment Block */}
              <div className="pt-3 border-t border-zinc-800 space-y-3">
                <div className="flex items-baseline justify-between text-xs text-zinc-400">
                  <span>Subtotal:</span>
                  <span className="font-mono tabular-nums text-zinc-200">{currencySymbol}{subtotal.toFixed(2)}</span>
                </div>
                <div className="flex items-baseline justify-between text-base font-bold text-white">
                  <span>Total Due:</span>
                  <span className="text-xl font-mono tabular-nums text-[#FF9B35]">{currencySymbol}{totalDue.toFixed(2)}</span>
                </div>

                {/* Payment Methods */}
                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cash')}
                    className={`py-2 px-1.5 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      paymentMethod === 'cash' ? 'bg-white text-[#17191D]' : 'bg-zinc-900 border border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                    }`}
                  >
                    <Banknote className="w-3.5 h-3.5" />
                    <span>Cash</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card')}
                    className={`py-2 px-1.5 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      paymentMethod === 'card' ? 'bg-white text-[#17191D]' : 'bg-zinc-900 border border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                    }`}
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>Card / POS</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('transfer')}
                    className={`py-2 px-1.5 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      paymentMethod === 'transfer' ? 'bg-white text-[#17191D]' : 'bg-zinc-900 border border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                    }`}
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                    <span>Transfer</span>
                  </button>
                </div>

                {/* Cash Tendered & Change Return */}
                {paymentMethod === 'cash' && (
                  <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                    <div>
                      <label className="block text-[10px] text-zinc-400 font-bold mb-1">Cash Tendered ($)</label>
                      <input
                        type="number"
                        value={cashTendered}
                        onChange={(e) => setCashTendered(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-white text-xs font-mono tabular-nums focus:outline-hidden focus:border-[#FF9B35]"
                        placeholder="0"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-zinc-400 font-bold mb-1">Change Return</label>
                      <div className="px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-emerald-400 font-mono tabular-nums text-xs font-bold">
                        {currencySymbol}{changeReturn.toFixed(2)}
                      </div>
                    </div>
                  </div>
                )}

                <button
                  onClick={handleCheckout}
                  disabled={cart.length === 0}
                  className={`w-full py-3 rounded-full text-xs font-semibold tracking-wide transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer ${
                    cart.length > 0 
                      ? 'bg-nc-gradient hover:opacity-95 text-white' 
                      : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span className="tabular-nums">Complete POS Sale ({currencySymbol}{totalDue.toFixed(2)})</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Quick Variant Picker Dialog for POS */}
        {variantPickerProduct && (
          <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fadeIn">
            <div className={`rounded-3xl p-5 max-w-md w-full shadow-2xl border space-y-4 ${
              isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#E8E4DC]'
            }`}>
              <div className={`flex items-center justify-between border-b pb-3 ${isDark ? 'border-zinc-800' : 'border-[#E8E4DC]'}`}>
                <div className="flex items-center gap-2">
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold ${
                    isDark ? 'bg-[#FF9B35]/15 text-[#FF9B35]' : 'bg-[#FFF5EC] text-[#FF9B35]'
                  }`}>
                    <Layers className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className={`text-xs font-bold truncate ${isDark ? 'text-zinc-100' : 'text-[#17191D]'}`}>{variantPickerProduct.name}</h4>
                    <span className={`text-[10px] ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>Select variant to add to register</span>
                  </div>
                </div>
                <button
                  onClick={() => setVariantPickerProduct(null)}
                  className={`p-1.5 rounded-full cursor-pointer ${isDark ? 'text-zinc-400 hover:text-zinc-100' : 'text-[#777A80] hover:text-[#17191D]'}`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto">
                {variantPickerProduct.variants?.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => {
                      addToCart(variantPickerProduct, v);
                      setVariantPickerProduct(null);
                    }}
                    className={`w-full p-3 rounded-2xl border hover:border-[#FF9B35] flex items-center justify-between transition-all cursor-pointer text-left group ${
                      isDark ? 'border-zinc-800 bg-zinc-950 hover:bg-[#FF9B35]/10' : 'border-[#E8E4DC] hover:bg-[#FFF5EC]/50'
                    }`}
                  >
                    <div>
                      <p className={`text-xs font-bold ${isDark ? 'text-zinc-100' : 'text-[#17191D]'}`}>{v.title}</p>
                      <span className={`text-[10px] font-mono tabular-nums ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>SKU: {v.sku} · {v.inventory} in stock</span>
                    </div>
                    <span className="text-xs font-bold text-[#FF9B35] font-mono tabular-nums">
                      {currencySymbol}{v.price.toFixed(2)}
                    </span>
                  </button>
                ))}
              </div>

              <div className={`pt-2 border-t flex justify-end ${isDark ? 'border-zinc-800' : 'border-[#E8E4DC]'}`}>
                <button
                  onClick={() => setVariantPickerProduct(null)}
                  className={`px-4 py-1.5 rounded-full border text-xs font-semibold cursor-pointer ${
                    isDark ? 'bg-zinc-950 border-zinc-800 hover:bg-zinc-800 text-zinc-200' : 'bg-[#F8F7F4] border-[#E8E4DC] hover:bg-[#F2EFE9] text-[#17191D]'
                  }`}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
