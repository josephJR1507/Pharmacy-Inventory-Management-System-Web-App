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
      toast.error("The amount received is less than the total");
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
      toast.success("Sale completed");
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
    <div className="flex flex-col gap-5 lg:h-[calc(100vh-8rem)] lg:flex-row">
      {/* Left: Product Search & Results */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="mb-3">
          <h1 className="text-2xl font-bold text-foreground">New sale</h1>
          <p className="text-muted-foreground">Find a product, tap the unit being bought, then take payment.</p>
        </div>
        {/* Giant search bar */}
        <div className="relative mb-5">
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 h-6 w-6 text-muted-foreground" />
          <Input
            ref={searchRef}
            aria-label="Find a product"
            placeholder="Type a product name or scan a barcode"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-14 h-14 text-lg md:text-lg rounded-xl border-2 border-brand shadow-card"
            autoFocus
          />
        </div>

        {/* Search results */}
        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {searching && (
            <p className="text-muted-foreground text-center py-8">Searching...</p>
          )}
          {!searching && search && products.length === 0 && (
            <p className="text-muted-foreground text-center py-8">
              Nothing matches “{search}”. Check the spelling, or add it on the Products page.
            </p>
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
                      className="flex items-center gap-2 px-4 py-2.5 rounded-lg border-2 border-brand bg-white text-brand-deep hover:bg-brand hover:text-white transition-colors text-sm font-bold disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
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
            <div className="flex flex-col items-center justify-center h-full rounded-card border border-dashed border-input bg-white p-8 text-center">
              <div className="w-16 h-16 rounded-full bg-brand-tint flex items-center justify-center mb-4">
                <ShoppingCart className="h-8 w-8 text-brand" />
              </div>
              <p className="text-lg font-bold">How to make a sale</p>
              <ol className="mt-3 space-y-2 text-left text-base">
                {["Search for the product in the box above.", "Tap a unit (for example piece or box) to add it to the cart.", "Press Take payment, enter the cash received, and complete the sale."].map((step, i) => (
                  <li key={step} className="flex gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">{i + 1}</span>
                    <span className="pt-0.5">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>

      {/* Right: Cart */}
      <div className="flex min-h-[420px] w-full flex-col overflow-hidden rounded-card border border-surface-border bg-white shadow-card lg:w-[400px]">
        {/* Cart header */}
        <div className="px-5 py-4 border-b border-surface-border/50">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-lg tracking-tight">Cart</h2>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setCustomerDialogOpen(true)}
                title="Choose a customer"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-input text-sm font-bold text-brand-deep hover:bg-brand-tint transition-colors cursor-pointer"
              >
                <UserCircle className="h-4 w-4" />
                {cart.customerName || "Walk-in customer"}
              </button>
              {cart.items.length > 0 && (
                <button
                  onClick={() => cart.clearCart()}
                  className="px-2 py-1.5 rounded-xl text-xs text-status-error-text hover:bg-status-error-bg/50 transition-colors cursor-pointer"
                >
                  Empty cart
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2">
          {cart.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
              <p className="text-center">The cart is empty.<br />Products you add appear here.</p>
            </div>
          ) : (
            cart.items.map((item) => (
              <div
                key={item.productUnitId}
                className="flex flex-wrap items-center justify-end gap-3 py-3 border-b border-surface-border last:border-0"
              >
                <div className="w-full min-w-0">
                  <p className="font-bold text-sm">{item.productName}</p>
                  <p className="text-xs text-muted-foreground">
                    ₱{item.unitPrice.toFixed(2)} / {item.unitName}
                    {item.discountAmount > 0 && (
                      <span className="text-brand ml-1">-₱{item.discountAmount.toFixed(2)}</span>
                    )}
                  </p>
                </div>
                <div className="mr-auto flex items-center gap-1">
                  <button
                    aria-label="One less"
                    onClick={() => cart.updateQuantity(item.productUnitId, item.quantity - 1)}
                    className="h-10 w-10 rounded-lg flex items-center justify-center border border-input bg-white hover:bg-brand-tint transition-colors cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-8 text-center text-sm font-semibold">{item.quantity}</span>
                  <button
                    aria-label="One more"
                    onClick={() => cart.updateQuantity(item.productUnitId, Math.min(item.quantity + 1, item.maxStock))}
                    className="h-10 w-10 rounded-lg flex items-center justify-center border border-input bg-white hover:bg-brand-tint transition-colors cursor-pointer"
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
                  aria-label="Remove from cart"
                  title="Remove from cart"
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
            {discounts.length > 0 && <p className="mb-1.5 text-sm font-bold">Discount (tap to apply)</p>}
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
                  className={`px-3 py-1.5 rounded-full border text-sm transition-colors cursor-pointer ${
                    cart.discountType === d.name
                      ? "border-brand bg-brand font-bold text-white"
                      : "border-input bg-white text-foreground hover:bg-brand-tint"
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
            <div className="flex justify-between text-sm text-brand">
              <span>Discount ({cart.discountType})</span>
              <span>-₱{cart.discountAmount.toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between text-xl font-bold tracking-tight pt-1">
            <span>Total</span>
            <span>₱{total.toFixed(2)}</span>
          </div>
          <button
            className="w-full h-14 rounded-xl bg-brand text-white text-lg font-bold flex items-center justify-center gap-2 hover:bg-brand-hover transition-colors disabled:bg-muted disabled:text-muted-foreground disabled:pointer-events-none cursor-pointer"
            disabled={cart.items.length === 0}
            onClick={() => {
              cart.setAmountPaid(Math.ceil(total));
              setPayDialogOpen(true);
            }}
          >
            <Receipt className="h-5 w-5" />
            {cart.items.length === 0 ? "Add a product to continue" : `Take payment ₱${total.toFixed(2)}`}
          </button>
        </div>
      </div>

      {/* Payment Dialog */}
      <Dialog open={payDialogOpen} onOpenChange={setPayDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Take payment</DialogTitle>
            <DialogDescription>
              Total to pay: <span className="text-lg font-bold text-foreground">₱{total.toFixed(2)}</span>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>How is the customer paying?</Label>
              <div className="grid grid-cols-2 gap-2">
                {(["CASH", "GCASH"] as const).map((method) => (
                  <Button
                    key={method}
                    type="button"
                    variant={cart.paymentMethod === method ? "default" : "outline"}
                    aria-pressed={cart.paymentMethod === method}
                    onClick={() => cart.setPaymentMethod(method)}
                  >
                    {method === "CASH" ? "Cash" : "GCash"}
                  </Button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Amount received (₱)</Label>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={cart.amountPaid}
                onChange={(e) =>
                  cart.setAmountPaid(parseFloat(e.target.value) || 0)
                }
                className="text-lg md:text-lg h-12"
                autoFocus
              />
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="secondary" size="sm" onClick={() => cart.setAmountPaid(Math.round(total * 100) / 100)}>
                  Exact amount
                </Button>
                {[100, 500, 1000].filter((bill) => bill >= total).map((bill) => (
                  <Button key={bill} type="button" variant="secondary" size="sm" onClick={() => cart.setAmountPaid(bill)}>
                    ₱{bill}
                  </Button>
                ))}
              </div>
            </div>
            {cart.amountPaid >= total && (
              <div className="bg-brand-tint p-3 rounded-lg text-center">
                <span className="text-sm text-muted-foreground">Change</span>
                <p className="text-2xl font-bold text-brand">
                  ₱{(cart.amountPaid - total).toFixed(2)}
                </p>
              </div>
            )}
            {cart.amountPaid < total && (
              <p className="text-sm text-status-error-text text-center">
                ₱{(total - cart.amountPaid).toFixed(2)} more is needed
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
                {processing ? "Saving..." : "Complete sale"}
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
              <div className="flex items-center justify-between bg-brand-tint p-2 rounded-lg">
                <span className="text-sm font-medium">{cart.customerName}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Remove customer"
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
                      <span className="text-xs bg-brand/15 text-brand px-2 py-0.5 rounded-full">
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
              Continue as walk-in (no discount)
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
