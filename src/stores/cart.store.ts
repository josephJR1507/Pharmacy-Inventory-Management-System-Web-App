import { create } from "zustand";

export type CartItem = {
  productId: string;
  productUnitId: string;
  productName: string;
  unitName: string;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  maxStock: number;
  conversionFactor: number;
};

type CartStore = {
  items: CartItem[];
  customerId: string | null;
  customerName: string | null;
  discountAmount: number;
  discountType: string | null;
  paymentMethod: "CASH" | "GCASH";
  amountPaid: number;
  notes: string;

  addItem: (item: CartItem) => void;
  updateQuantity: (productUnitId: string, quantity: number) => void;
  updateItemDiscount: (productUnitId: string, discount: number) => void;
  removeItem: (productUnitId: string) => void;
  setCustomer: (id: string | null, name: string | null) => void;
  setDiscount: (amount: number, type: string | null) => void;
  setPaymentMethod: (method: "CASH" | "GCASH") => void;
  setAmountPaid: (amount: number) => void;
  setNotes: (notes: string) => void;
  clearCart: () => void;

  getSubtotal: () => number;
  getTotal: () => number;
  getChange: () => number;
};

export const useCartStore = create<CartStore>((set, get) => ({
  items: [],
  customerId: null,
  customerName: null,
  discountAmount: 0,
  discountType: null,
  paymentMethod: "CASH",
  amountPaid: 0,
  notes: "",

  addItem: (item) => {
    const existing = get().items.find(
      (i) => i.productUnitId === item.productUnitId
    );
    if (existing) {
      set({
        items: get().items.map((i) =>
          i.productUnitId === item.productUnitId
            ? { ...i, quantity: i.quantity + item.quantity }
            : i
        ),
      });
    } else {
      set({ items: [...get().items, item] });
    }
  },

  updateQuantity: (productUnitId, quantity) => {
    if (quantity <= 0) {
      get().removeItem(productUnitId);
      return;
    }
    set({
      items: get().items.map((i) =>
        i.productUnitId === productUnitId ? { ...i, quantity } : i
      ),
    });
  },

  updateItemDiscount: (productUnitId, discount) => {
    set({
      items: get().items.map((i) =>
        i.productUnitId === productUnitId
          ? { ...i, discountAmount: discount }
          : i
      ),
    });
  },

  removeItem: (productUnitId) => {
    set({
      items: get().items.filter((i) => i.productUnitId !== productUnitId),
    });
  },

  setCustomer: (id, name) => set({ customerId: id, customerName: name }),

  setDiscount: (amount, type) =>
    set({ discountAmount: amount, discountType: type }),

  setPaymentMethod: (method) => set({ paymentMethod: method }),

  setAmountPaid: (amount) => set({ amountPaid: amount }),

  setNotes: (notes) => set({ notes }),

  clearCart: () =>
    set({
      items: [],
      customerId: null,
      customerName: null,
      discountAmount: 0,
      discountType: null,
      paymentMethod: "CASH",
      amountPaid: 0,
      notes: "",
    }),

  getSubtotal: () =>
    get().items.reduce(
      (sum, i) => sum + i.unitPrice * i.quantity - i.discountAmount,
      0
    ),

  getTotal: () => get().getSubtotal() - get().discountAmount,

  getChange: () => get().amountPaid - get().getTotal(),
}));
