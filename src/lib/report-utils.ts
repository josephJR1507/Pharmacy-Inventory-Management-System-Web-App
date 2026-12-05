/**
 * CSV download utility
 */
export function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (val: string | number) => {
    const str = String(val);
    return str.includes(",") || str.includes('"') || str.includes("\n")
      ? `"${str.replace(/"/g, '""')}"`
      : str;
  };

  const csv = [
    headers.map(escape).join(","),
    ...rows.map((row) => row.map(escape).join(",")),
  ].join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${filename}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Generate inferences from sales data
 */
export function getSalesInferences(data: {
  summary: {
    totalSales: number;
    totalTransactions: number;
    totalDiscount: number;
    totalCost: number;
    totalProfit: number;
    averageTransaction: number;
  };
  dailySales: { date: string; sales: number; transactions: number }[];
  paymentBreakdown: { cash: number; gcash: number };
}): string[] {
  const inferences: string[] = [];
  const { summary, dailySales, paymentBreakdown } = data;

  if (summary.totalTransactions === 0) {
    inferences.push("No sales recorded for this period.");
    return inferences;
  }

  // Profit margin
  const margin = summary.totalSales > 0
    ? ((summary.totalProfit / summary.totalSales) * 100).toFixed(1)
    : "0";
  inferences.push(`Profit margin is ${margin}% — ${Number(margin) >= 30 ? "healthy" : Number(margin) >= 15 ? "moderate" : "low, consider reviewing pricing"}.`);

  // Average transaction
  const avg = summary.averageTransaction;
  inferences.push(`Average transaction value is ₱${avg.toFixed(2)} across ${summary.totalTransactions} sales.`);

  // Discounts impact
  if (summary.totalDiscount > 0) {
    const discountPct = ((summary.totalDiscount / (summary.totalSales + summary.totalDiscount)) * 100).toFixed(1);
    inferences.push(`Discounts account for ${discountPct}% of gross sales (₱${summary.totalDiscount.toFixed(2)} total).`);
  }

  // Payment preference
  const total = paymentBreakdown.cash + paymentBreakdown.gcash;
  if (total > 0) {
    const cashPct = ((paymentBreakdown.cash / total) * 100).toFixed(0);
    const gcashPct = ((paymentBreakdown.gcash / total) * 100).toFixed(0);
    if (paymentBreakdown.gcash === 0) {
      inferences.push("All payments are cash. Consider promoting GCash for faster checkout.");
    } else {
      inferences.push(`Payment split: ${cashPct}% Cash, ${gcashPct}% GCash.`);
    }
  }

  // Peak day
  if (dailySales.length > 1) {
    const peak = dailySales.reduce((best, day) => day.sales > best.sales ? day : best, dailySales[0]);
    const lowest = dailySales.filter(d => d.sales > 0).reduce((worst, day) => day.sales < worst.sales ? day : worst, dailySales[0]);
    if (peak.sales > 0) {
      inferences.push(`Best day: ${peak.date} with ₱${peak.sales.toFixed(2)} in sales (${peak.transactions} transactions).`);
    }
    if (lowest.date !== peak.date && lowest.sales > 0) {
      inferences.push(`Slowest day: ${lowest.date} with ₱${lowest.sales.toFixed(2)}.`);
    }
  }

  return inferences;
}

/**
 * Generate inferences from product performance
 */
export function getProductInferences(data: {
  bestSelling: { name: string; brand: string | null; totalQty: number; totalRevenue: number }[];
  slowMoving: { name: string; brand: string | null; totalQty: number; totalRevenue: number }[];
}): string[] {
  const inferences: string[] = [];

  if (data.bestSelling.length === 0) {
    inferences.push("No product sales data for this period.");
    return inferences;
  }

  const top = data.bestSelling[0];
  inferences.push(`Top seller: ${top.name}${top.brand ? ` (${top.brand})` : ""} with ₱${top.totalRevenue.toFixed(2)} revenue and ${top.totalQty} units sold.`);

  if (data.bestSelling.length >= 3) {
    const top3Revenue = data.bestSelling.slice(0, 3).reduce((s, p) => s + p.totalRevenue, 0);
    const totalRevenue = data.bestSelling.reduce((s, p) => s + p.totalRevenue, 0);
    const pct = ((top3Revenue / totalRevenue) * 100).toFixed(0);
    inferences.push(`Top 3 products account for ${pct}% of total revenue — ${Number(pct) > 60 ? "high concentration, diversify if possible" : "well-distributed sales"}.`);
  }

  if (data.slowMoving.length > 0) {
    const slowCount = data.slowMoving.filter(p => p.totalQty <= 2).length;
    if (slowCount > 0) {
      inferences.push(`${slowCount} product(s) sold 2 or fewer units — consider promotions or review stock levels.`);
    }
  }

  return inferences;
}

/**
 * Generate inferences from inventory valuation
 */
export function getInventoryInferences(data: {
  items: { productName: string; quantity: number; retailValue: number; costValue: number; isLow: boolean; reorderLevel: number }[];
  summary: { totalProducts: number; totalRetailValue: number; totalCostValue: number; lowStockCount: number };
}): string[] {
  const inferences: string[] = [];
  const { summary, items } = data;

  if (summary.totalProducts === 0) {
    inferences.push("No inventory data available.");
    return inferences;
  }

  const potentialProfit = summary.totalRetailValue - summary.totalCostValue;
  const markupPct = summary.totalCostValue > 0 ? ((potentialProfit / summary.totalCostValue) * 100).toFixed(0) : "0";
  inferences.push(`Total inventory value: ₱${summary.totalRetailValue.toFixed(2)} retail, ₱${summary.totalCostValue.toFixed(2)} cost. Potential markup: ${markupPct}%.`);

  if (summary.lowStockCount > 0) {
    const lowPct = ((summary.lowStockCount / summary.totalProducts) * 100).toFixed(0);
    inferences.push(`${summary.lowStockCount} product(s) (${lowPct}%) are below reorder level — restock needed.`);
  } else {
    inferences.push("All products are above their reorder levels.");
  }

  const noReorderSet = items.filter(i => i.reorderLevel === 0).length;
  if (noReorderSet > 0) {
    inferences.push(`${noReorderSet} product(s) have no reorder level set — set these to enable low-stock alerts.`);
  }

  const zeroStock = items.filter(i => i.quantity === 0).length;
  if (zeroStock > 0) {
    inferences.push(`${zeroStock} product(s) are completely out of stock.`);
  }

  return inferences;
}

/**
 * Generate inferences from expiring products
 */
export function getExpiringInferences(data: {
  expired: { productName: string; quantityRemaining: number }[];
  expiringSoon: { productName: string; quantityRemaining: number }[];
  summary: { expiredCount: number; expiringSoonCount: number };
}): string[] {
  const inferences: string[] = [];
  const { summary, expired, expiringSoon } = data;

  if (summary.expiredCount === 0 && summary.expiringSoonCount === 0) {
    inferences.push("No expired or expiring products. Inventory is in good condition.");
    return inferences;
  }

  if (summary.expiredCount > 0) {
    const totalExpiredUnits = expired.reduce((s, b) => s + b.quantityRemaining, 0);
    inferences.push(`${summary.expiredCount} batch(es) have expired with ${totalExpiredUnits} total units — remove from shelves and record as stock adjustment (Expired).`);
  }

  if (summary.expiringSoonCount > 0) {
    const totalExpiringUnits = expiringSoon.reduce((s, b) => s + b.quantityRemaining, 0);
    inferences.push(`${summary.expiringSoonCount} batch(es) with ${totalExpiringUnits} units expire within 60 days — prioritize selling these first (FIFO is automatic).`);
  }

  return inferences;
}
