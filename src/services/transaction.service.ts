import { prisma } from "@/lib/db";
import { deductStockFIFO } from "@/services/inventory.service";
import { syncAfterWrite } from "@/lib/sync-helper";
import { format } from "date-fns";

export async function generateTransactionNumber(): Promise<string> {
  const today = format(new Date(), "yyyyMMdd");
  const prefix = `TXN-${today}-`;

  const last = await prisma.transaction.findFirst({
    where: { transactionNumber: { startsWith: prefix } },
    orderBy: { transactionNumber: "desc" },
    select: { transactionNumber: true },
  });

  let seq = 1;
  if (last) {
    const lastSeq = parseInt(last.transactionNumber.replace(prefix, ""));
    if (!isNaN(lastSeq)) seq = lastSeq + 1;
  }

  return `${prefix}${seq.toString().padStart(4, "0")}`;
}

export type SaleItem = {
  productId: string;
  productUnitId: string;
  unitName: string;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
};

export type CreateSaleParams = {
  branchId: string;
  cashierId: string;
  customerId?: string;
  items: SaleItem[];
  discountAmount: number;
  discountType?: string;
  paymentMethod: "CASH" | "GCASH";
  amountPaid: number;
  notes?: string;
};

export async function createSale(params: CreateSaleParams) {
  const transactionNumber = await generateTransactionNumber();

  const subtotal = params.items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity - item.discountAmount,
    0
  );
  const total = subtotal - params.discountAmount;
  const change = params.amountPaid - total;

  if (change < 0) {
    throw new Error("Insufficient payment amount");
  }

  // Validate stock and get unit conversion factors
  for (const item of params.items) {
    const unit = await prisma.productUnit.findUnique({
      where: { id: item.productUnitId },
    });
    if (!unit) throw new Error(`Unit not found for ${item.unitName}`);

    const baseQty = item.quantity * unit.conversionFactor;

    const inventory = await prisma.inventory.findUnique({
      where: {
        productId_branchId: {
          productId: item.productId,
          branchId: params.branchId,
        },
      },
    });

    if (!inventory || inventory.quantity < baseQty) {
      const product = await prisma.product.findUnique({
        where: { id: item.productId },
        select: { name: true },
      });
      throw new Error(
        `Insufficient stock for ${product?.name || "product"}: need ${baseQty}, have ${inventory?.quantity || 0}`
      );
    }
  }

  // Create transaction
  const transaction = await prisma.transaction.create({
    data: {
      branchId: params.branchId,
      cashierId: params.cashierId,
      customerId: params.customerId || null,
      transactionNumber,
      subtotal,
      discountAmount: params.discountAmount,
      discountType: params.discountType || null,
      total,
      paymentMethod: params.paymentMethod,
      amountPaid: params.amountPaid,
      change,
      status: "COMPLETED",
      notes: params.notes || null,
    },
  });

  // Deduct stock via FIFO and create transaction items
  for (const item of params.items) {
    const unit = await prisma.productUnit.findUnique({
      where: { id: item.productUnitId },
    });
    const baseQty = item.quantity * (unit?.conversionFactor || 1);

    const deductions = await deductStockFIFO(
      item.productId,
      params.branchId,
      baseQty
    );

    // Use the first batch for the transaction item record
    const primaryBatchId = deductions.length > 0 ? deductions[0].batchId : null;

    await prisma.transactionItem.create({
      data: {
        transactionId: transaction.id,
        productId: item.productId,
        productUnitId: item.productUnitId,
        batchId: primaryBatchId,
        unitName: item.unitName,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        discountAmount: item.discountAmount,
        subtotal: item.unitPrice * item.quantity - item.discountAmount,
      },
    });
  }

  // Queue for cloud sync
  await syncAfterWrite({
    branchId: params.branchId,
    table: "transactions",
    id: transaction.id,
    action: "INSERT",
    data: { transactionNumber, total, paymentMethod: params.paymentMethod },
  });

  return prisma.transaction.findUnique({
    where: { id: transaction.id },
    include: {
      items: {
        include: {
          product: { select: { name: true, genericName: true } },
          productUnit: { select: { unitName: true } },
        },
      },
      customer: { select: { firstName: true, lastName: true } },
      cashier: { select: { firstName: true, lastName: true } },
      branch: { select: { name: true } },
    },
  });
}
