"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  Receipt,
  UserCircle,
  X,
} from "lucide-react";
import { useCartStore } from "@/stores/cart.store";
import { generateReceiptHTML } from "@/lib/receipt";
import toast from "react-hot-toast";

type ProductUnit = {
  id: string;
  unitName: string;
  conversionFactor: number;
  sellingPrice: number;
  isBaseUnit: boolean;
};

type SearchProduct = {
  id: string;
  name: string;
  genericName: string | null;
  brand: string | null;
  barcode: string | null;
  units: ProductUnit[];
  inventory: { quantity: number }[];
};

type Customer = {
  id: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  discount: { id: string; name: string; type: string; value: number } | null;
};

type Discount = {
  id: string;
  name: string;
  type: string;
  value: number;
};

export default function POSPage() {
  const cart = useCartStore();
  const [search, setSearch] = useState("");
  const [products, setProducts] = useState<SearchProduct[]>([]);
  const [searching, setSearching] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [discounts, setDiscounts] = useState<Discount[]>([]);
  const [payDialogOpen, setPayDialogOpen] = useState(false);
  const [customerDialogOpen, setCustomerDialogOpen] = useState(false);
  const [customerSearch, setCustomerSearch] = useState("");
  const [processing, setProcessing] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/discounts")
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setDiscounts(json.data);
      })
      .catch(() => {});
  }, []);

  const searchProducts = useCallback(async (query: string) => {
    if (!query || query.length < 1) {
      setProducts([]);
      return;
    }
    setSearching(true);
    const res = await fetch(`/api/products?search=${encodeURIComponent(query)}&limit=10`);
    const json = await res.json();
    if (json.success) setProducts(json.data);
    setSearching(false);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => searchProducts(search), 300);
    return () => clearTimeout(timer);
  }, [search, searchProducts]);

  const searchCustomers = useCallback(async (query: string) => {
    if (!query) {
      setCustomers([]);
      return;
    }
    const res = await fetch(`/api/customers?search=${encodeURIComponent(query)}`);
    const json = await res.json();
    if (json.success) setCustomers(json.data);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => searchCustomers(customerSearch), 300);
    return () => clearTimeout(timer);
  }, [customerSearch, searchCustomers]);

  const addToCart = (product: SearchProduct, unit: ProductUnit) => {
    const stock = product.inventory[0]?.quantity || 0;
    const maxInUnit = Math.floor(stock / unit.conversionFactor);

    if (maxInUnit <= 0) {
      toast.error("Out of stock");
      return;
    }

    cart.addItem({
      productId: product.id,
      productUnitId: unit.id,
      productName: product.name,
      unitName: unit.unitName,
      quantity: 1,
      unitPrice: unit.sellingPrice,
      discountAmount: 0,
      maxStock: maxInUnit,
      conversionFactor: unit.conversionFactor,
    });

    setSearch("");
    setProducts([]);
    searchRef.current?.focus();
  };

  const applyDiscount = (discount: Discount) => {
    const subtotal = cart.getSubtotal();
    const amount =
      discount.type === "PERCENTAGE"
        ? subtotal * (discount.value / 100)
        : discount.value;
    cart.setDiscount(Math.round(amount * 100) / 100, discount.name);
  };

  const handlePay = async () => {
    if (cart.items.length === 0) return;

    const total = cart.getTotal();
    if (cart.amountPaid < total) {
      toast.error("Insufficient payment");
      return;
    }

    setProcessing(true);

    const res = await fetch("/api/sales", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId: cart.customerId || undefined,
        items: cart.items.map((i) => ({
          productId: i.productId,
          productUnitId: i.productUnitId,
          unitName: i.unitName,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          discountAmount: i.discountAmount,
        })),
        discountAmount: cart.discountAmount,
        discountType: cart.discountType || undefined,
        paymentMethod: cart.paymentMethod,
        amountPaid: cart.amountPaid,
        notes: cart.notes || undefined,
      }),
    });

    const json = await res.json();
    setProcessing(false);

    if (json.success) {
      toast.success("Sale completed!");
      setPayDialogOpen(false);

      // Generate and open receipt
      const txn = json.data;
      const receiptHTML = generateReceiptHTML({
        transactionNumber: txn.transactionNumber,
        date: txn.createdAt,
        branch: txn.branch,
        cashier: txn.cashier,
        customer: txn.customer,
        items: txn.items.map((i: Record<string, unknown>) => ({
          name: (i.product as Record<string, unknown>).name,
          unitName: (i.productUnit as Record<string, unknown>).unitName,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          discountAmount: i.discountAmount,
          subtotal: i.subtotal,
        })),
        subtotal: txn.subtotal,
        discountAmount: txn.discountAmount,
        discountType: txn.discountType,
        total: txn.total,
        paymentMethod: txn.paymentMethod,
        amountPaid: txn.amountPaid,
        change: txn.change,
      });

      const receiptWindow = window.open("", "_blank", "width=350,height=600");
      if (receiptWindow) {
        receiptWindow.document.write(receiptHTML);
        receiptWindow.document.close();
      }

      cart.clearCart();
    } else {
      toast.error(json.error || "Failed to process sale");
    }
  };

  const subtotal = cart.getSubtotal();
  const total = cart.getTotal();

  return (
    <div className="flex gap-5 h-[calc(100vh-8rem)]">
      {/* Left: Product Search & Results */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Giant search bar */}
        <div className="relative mb-5">
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 h-6 w-6 text-muted-foreground" />
          <Input
            ref={searchRef}
            placeholder="Search product name, barcode, or generic name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-14 h-14 text-lg rounded-2xl shadow-card border-0 bg-surface-card"
            autoFocus
          />
        </div>

        {/* Search results */}
        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {searching && (
            <p className="text-muted-foreground text-center py-8">Searching...</p>
          )}
          {!searching && search && products.length === 0 && (
            <p className="text-muted-foreground text-center py-8">No products found</p>
          )}
          {products.map((product) => {
            const stock = product.inventory[0]?.quantity || 0;
            return (
              <div
                key={product.id}
                className="bg-surface-card rounded-2xl shadow-card p-5 hover:shadow-card-hover transition-shadow duration-200"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <p className="font-semibold text-base">{product.name}</p>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      {[product.genericName, product.brand]
                        .filter(Boolean)
                        .join(" · ")}
                      {product.barcode && ` · ${product.barcode}`}
                    </p>
                  </div>
                  <Badge
                    variant={stock > 0 ? "success" : "destructive"}
                  >
                    {stock} in stock
                  </Badge>
                </div>
                <div className="flex gap-2 flex-wrap">
                  {product.units.map((unit) => (
                    <button
                      key={unit.id}
                      onClick={() => addToCart(product, unit)}
                      disabled={stock < unit.conversionFactor}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-surface-border bg-surface-bg hover:bg-brand-teal hover:text-white hover:border-brand-teal transition-all duration-150 text-sm font-medium disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      {unit.unitName} — ₱{unit.sellingPrice.toFixed(2)}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
          {!search && (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
              <div className="w-20 h-20 rounded-3xl bg-surface-card shadow-card flex items-center justify-center mb-5">
                <ShoppingCart className="h-9 w-9 opacity-40" />
              </div>
              <p className="text-lg font-medium">Ready to sell</p>
              <p className="text-sm mt-1">Search for a product to begin</p>
            </div>
          )}
        </div>
      </div>

      {/* Right: Cart */}
      <div className="w-[380px] flex flex-col rounded-2xl bg-surface-card shadow-card overflow-hidden">
        {/* Cart header */}
        <div className="px-5 py-4 border-b border-surface-border/50">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-lg tracking-tight">Cart</h2>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setCustomerDialogOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm text-muted-foreground hover:bg-surface-bg transition-colors cursor-pointer"
              >
                <UserCircle className="h-4 w-4" />
                {cart.customerName || "Walk-in"}
              </button>
              {cart.items.length > 0 && (
                <button
                  onClick={() => cart.clearCart()}
                  className="px-2 py-1.5 rounded-xl text-xs text-status-error-text hover:bg-status-error-bg/50 transition-colors cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2">
          {cart.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
              <p className="text-sm">No items yet</p>
            </div>
          ) : (
            cart.items.map((item) => (
              <div
                key={item.productUnitId}
                className="flex items-center gap-3 py-3 border-b border-surface-border/40 last:border-0"
              >
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{item.productName}</p>
                  <p className="text-xs text-muted-foreground">
                    ₱{item.unitPrice.toFixed(2)} / {item.unitName}
                    {item.discountAmount > 0 && (
                      <span className="text-brand-teal ml-1">-₱{item.discountAmount.toFixed(2)}</span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-0.5 bg-surface-bg rounded-xl p-0.5">
                  <button
                    onClick={() => cart.updateQuantity(item.productUnitId, item.quantity - 1)}
                    className="h-8 w-8 rounded-lg flex items-center justify-center hover:bg-surface-card transition-colors cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-8 text-center text-sm font-semibold">{item.quantity}</span>
                  <button
                    onClick={() => cart.updateQuantity(item.productUnitId, Math.min(item.quantity + 1, item.maxStock))}
                    className="h-8 w-8 rounded-lg flex items-center justify-center hover:bg-surface-card transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="text-right w-20">
                  <p className="text-sm font-semibold">
                    ₱{(item.unitPrice * item.quantity - item.discountAmount).toFixed(2)}
                  </p>
                </div>
                <button
                  onClick={() => cart.removeItem(item.productUnitId)}
                  className="h-7 w-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-status-error-text hover:bg-status-error-bg/50 transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Discount pills */}
        {cart.items.length > 0 && (
          <div className="px-5 pb-3">
            <div className="flex gap-1.5 flex-wrap">
              {discounts.map((d) => (
                <button
                  key={d.id}
                  onClick={() => {
                    if (cart.discountType === d.name) {
                      cart.setDiscount(0, null);
                    } else {
                      applyDiscount(d);
                    }
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-all cursor-pointer ${
                    cart.discountType === d.name
                      ? "bg-brand-teal text-white"
                      : "bg-surface-bg text-muted-foreground hover:bg-brand-teal/10"
                  }`}
                >
                  {d.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Totals + Pay */}
        <div className="border-t border-surface-border/50 p-5 space-y-3 bg-surface-bg/30">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Subtotal</span>
            <span>₱{subtotal.toFixed(2)}</span>
          </div>
          {cart.discountAmount > 0 && (
            <div className="flex justify-between text-sm text-brand-teal">
              <span>Discount ({cart.discountType})</span>
              <span>-₱{cart.discountAmount.toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between text-xl font-bold tracking-tight pt-1">
            <span>Total</span>
            <span>₱{total.toFixed(2)}</span>
          </div>
          <button
            className="w-full h-14 rounded-2xl bg-brand-teal text-white text-lg font-semibold flex items-center justify-center gap-2 hover:brightness-110 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 disabled:opacity-40 disabled:pointer-events-none shadow-[0_4px_12px_rgba(62,122,116,0.3)] cursor-pointer"
            disabled={cart.items.length === 0}
            onClick={() => {
              cart.setAmountPaid(Math.ceil(total));
              setPayDialogOpen(true);
            }}
          >
            <Receipt className="h-5 w-5" />
            Pay ₱{total.toFixed(2)}
          </button>
        </div>
      </div>

      {/* Payment Dialog */}
      <Dialog open={payDialogOpen} onOpenChange={setPayDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Payment</DialogTitle>
            <DialogDescription>
              Total: ₱{total.toFixed(2)}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Payment Method</Label>
              <Select
                value={cart.paymentMethod}
                onValueChange={(v) => {
                  if (v === "CASH" || v === "GCASH")
                    cart.setPaymentMethod(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CASH">Cash</SelectItem>
                  <SelectItem value="GCASH">GCash</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Amount Paid</Label>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={cart.amountPaid}
                onChange={(e) =>
                  cart.setAmountPaid(parseFloat(e.target.value) || 0)
                }
                className="text-lg h-12"
                autoFocus
              />
            </div>
            {cart.amountPaid >= total && (
              <div className="bg-brand-secondary/30 p-3 rounded-lg text-center">
                <span className="text-sm text-muted-foreground">Change</span>
                <p className="text-2xl font-bold text-brand-teal">
                  ₱{(cart.amountPaid - total).toFixed(2)}
                </p>
              </div>
            )}
            {cart.amountPaid < total && (
              <p className="text-sm text-status-error-text text-center">
                Insufficient amount (₱{(total - cart.amountPaid).toFixed(2)} short)
              </p>
            )}
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setPayDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                className="flex-1 "
                disabled={cart.amountPaid < total || processing}
                onClick={handlePay}
              >
                {processing ? "Processing..." : "Complete Sale"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Customer Dialog */}
      <Dialog open={customerDialogOpen} onOpenChange={setCustomerDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Select Customer</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {cart.customerId && (
              <div className="flex items-center justify-between bg-brand-secondary/30 p-2 rounded-lg">
                <span className="text-sm font-medium">{cart.customerName}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => {
                    cart.setCustomer(null, null);
                    cart.setDiscount(0, null);
                    setCustomerDialogOpen(false);
                  }}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            )}
            <Input
              placeholder="Search customer by name or phone..."
              value={customerSearch}
              onChange={(e) => setCustomerSearch(e.target.value)}
            />
            <div className="max-h-48 overflow-y-auto space-y-1">
              {customers.map((c) => (
                <button
                  key={c.id}
                  className="w-full text-left p-2 rounded hover:bg-surface-bg text-sm cursor-pointer"
                  onClick={() => {
                    cart.setCustomer(c.id, `${c.firstName} ${c.lastName}`);
                    if (c.discount && cart.items.length > 0) {
                      applyDiscount(c.discount);
                      toast.success(`Applied ${c.discount.name} for ${c.firstName}`);
                    } else if (c.discount) {
                      applyDiscount(c.discount);
                    }
                    setCustomerDialogOpen(false);
                    setCustomerSearch("");
                  }}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">
                        {c.firstName} {c.lastName}
                      </p>
                      {c.phone && <p className="text-xs text-muted-foreground">{c.phone}</p>}
                    </div>
                    {c.discount && (
                      <span className="text-xs bg-brand-secondary text-brand-teal px-2 py-0.5 rounded-full">
                        {c.discount.name}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                cart.setCustomer(null, null);
                cart.setDiscount(0, null);
                setCustomerDialogOpen(false);
              }}
            >
              Walk-in Customer (No Discount)
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
