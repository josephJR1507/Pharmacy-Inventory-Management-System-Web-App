import { format } from "date-fns";

export type ReceiptData = {
  transactionNumber: string;
  date: string;
  branch: { name: string; address?: string | null; phone?: string | null };
  cashier: { firstName: string; lastName: string };
  customer?: { firstName: string; lastName: string } | null;
  items: {
    name: string;
    unitName: string;
    quantity: number;
    unitPrice: number;
    discountAmount: number;
    subtotal: number;
  }[];
  subtotal: number;
  discountAmount: number;
  discountType?: string | null;
  total: number;
  paymentMethod: string;
  amountPaid: number;
  change: number;
};

export function generateReceiptHTML(data: ReceiptData): string {
  const dateStr = format(new Date(data.date), "MMM dd, yyyy hh:mm a");

  const itemRows = data.items
    .map(
      (item) => `
    <tr>
      <td style="text-align:left;padding:2px 0;">
        ${item.name}<br/>
        <small>${item.quantity} x ${item.unitName} @ ₱${item.unitPrice.toFixed(2)}</small>
        ${item.discountAmount > 0 ? `<br/><small style="color:#666;">Disc: -₱${item.discountAmount.toFixed(2)}</small>` : ""}
      </td>
      <td style="text-align:right;padding:2px 0;vertical-align:top;">₱${item.subtotal.toFixed(2)}</td>
    </tr>`
    )
    .join("");

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Receipt - ${data.transactionNumber}</title>
  <style>
    @media print {
      body { margin: 0; }
      .no-print { display: none !important; }
    }
    body {
      font-family: 'Courier New', monospace;
      font-size: 12px;
      width: 280px;
      margin: 0 auto;
      padding: 10px;
      color: #000;
    }
    .center { text-align: center; }
    .divider { border-top: 1px dashed #000; margin: 6px 0; }
    table { width: 100%; border-collapse: collapse; }
    .total-row td { font-weight: bold; font-size: 14px; padding-top: 4px; }
    .btn-print {
      display: block; width: 100%; padding: 10px; margin-top: 20px;
      background: #059669; color: white; border: none; border-radius: 6px;
      font-size: 14px; cursor: pointer;
    }
  </style>
</head>
<body>
  <div class="center">
    <strong style="font-size:14px;">WOODWARDS PHARMACY</strong><br/>
    ${data.branch.address || ""}<br/>
    ${data.branch.phone || ""}
  </div>
  <div class="divider"></div>
  <div>
    <strong>TXN:</strong> ${data.transactionNumber}<br/>
    <strong>Date:</strong> ${dateStr}<br/>
    <strong>Cashier:</strong> ${data.cashier.firstName} ${data.cashier.lastName}<br/>
    ${data.customer ? `<strong>Customer:</strong> ${data.customer.firstName} ${data.customer.lastName}<br/>` : ""}
  </div>
  <div class="divider"></div>
  <table>
    ${itemRows}
  </table>
  <div class="divider"></div>
  <table>
    <tr>
      <td>Subtotal</td>
      <td style="text-align:right;">₱${data.subtotal.toFixed(2)}</td>
    </tr>
    ${
      data.discountAmount > 0
        ? `<tr>
      <td>Discount${data.discountType ? ` (${data.discountType})` : ""}</td>
      <td style="text-align:right;">-₱${data.discountAmount.toFixed(2)}</td>
    </tr>`
        : ""
    }
    <tr class="total-row">
      <td>TOTAL</td>
      <td style="text-align:right;">₱${data.total.toFixed(2)}</td>
    </tr>
    <tr>
      <td>${data.paymentMethod}</td>
      <td style="text-align:right;">₱${data.amountPaid.toFixed(2)}</td>
    </tr>
    <tr>
      <td>Change</td>
      <td style="text-align:right;">₱${data.change.toFixed(2)}</td>
    </tr>
  </table>
  <div class="divider"></div>
  <div class="center">
    <p>Thank you for your purchase!</p>
    <p style="font-size:10px;">This serves as your official receipt.</p>
  </div>
  <button class="btn-print no-print" onclick="window.print()">Print Receipt</button>
</body>
</html>`;
}
