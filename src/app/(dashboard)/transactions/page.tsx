"use client";

import { useEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Eye, Ban, RotateCcw } from "lucide-react";
import { format } from "date-fns";
import { generateReceiptHTML } from "@/lib/receipt";
import toast from "react-hot-toast";

type TransactionItem = {
  id: string;
  quantity: number;
  unitPrice: number;
  unitName: string;
  discountAmount: number;
  subtotal: number;
  product: { name: string };
  productUnit: { unitName: string };
};

type Transaction = {
  id: string;
  transactionNumber: string;
  subtotal: number;
  discountAmount: number;
  discountType: string | null;
  total: number;
  paymentMethod: string;
  amountPaid: number;
  change: number;
  status: string;
  notes: string | null;
  createdAt: string;
  customer: { firstName: string; lastName: string } | null;
  cashier: { firstName: string; lastName: string };
  items: TransactionItem[];
};

const statusColors: Record<string, string> = {
  COMPLETED: "bg-brand/15 text-brand",
  VOIDED: "bg-status-error-bg text-status-error-text",
  REFUNDED: "bg-status-warning-bg text-status-warning-text",
};

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [selectedTxn, setSelectedTxn] = useState<Transaction | null>(null);
  const [refundDialog, setRefundDialog] = useState<Transaction | null>(null);
  const [refundAmount, setRefundAmount] = useState(0);
  const [refundReason, setRefundReason] = useState("");
  const [total, setTotal] = useState(0);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (date) params.set("date", date);
    params.set("limit", "100");

    const res = await fetch(`/api/sales?${params}`);
    const json = await res.json();
    if (json.success) {
      setTransactions(json.data);
      setTotal(json.pagination.total);
    }
    setLoading(false);
  }, [date]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const handleVoid = async (txn: Transaction) => {
    if (!confirm(`Void transaction ${txn.transactionNumber}? Stock will NOT be returned.`))
      return;

    const res = await fetch(`/api/sales/${txn.id}/void`, { method: "POST" });
    const json = await res.json();
    if (json.success) {
      toast.success("Transaction voided");
      fetchTransactions();
      setSelectedTxn(null);
    } else {
      toast.error(json.error || "Failed to void");
    }
  };

  const handleRefund = async () => {
    if (!refundDialog) return;

    const res = await fetch(`/api/sales/${refundDialog.id}/refund`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: refundAmount, reason: refundReason }),
    });
    const json = await res.json();
    if (json.success) {
      toast.success("Refund processed");
      setRefundDialog(null);
      setSelectedTxn(null);
      fetchTransactions();
    } else {
      toast.error(json.error || "Failed to refund");
    }
  };

  const viewReceipt = async (txn: Transaction) => {
    const res = await fetch(`/api/sales/${txn.id}`);
    const json = await res.json();
    if (!json.success) return;

    const data = json.data;
    const receiptHTML = generateReceiptHTML({
      transactionNumber: data.transactionNumber,
      date: data.createdAt,
      branch: data.branch,
      cashier: data.cashier,
      customer: data.customer,
      items: data.items.map((i: TransactionItem) => ({
        name: i.product.name,
        unitName: i.productUnit.unitName,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        discountAmount: i.discountAmount,
        subtotal: i.subtotal,
      })),
      subtotal: data.subtotal,
      discountAmount: data.discountAmount,
      discountType: data.discountType,
      total: data.total,
      paymentMethod: data.paymentMethod,
      amountPaid: data.amountPaid,
      change: data.change,
    });

    const w = window.open("", "_blank", "width=350,height=600");
    if (w) {
      w.document.write(receiptHTML);
      w.document.close();
    }
  };

  const dayTotal = transactions
    .filter((t) => t.status === "COMPLETED")
    .reduce((sum, t) => sum + t.total, 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Sales history</h1>
          <p className="text-muted-foreground">Find a past sale to view, reprint, void or refund it</p>
        </div>
        <div className="flex items-center gap-3">
          <Label className="text-sm">Date:</Label>
          <Input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-44"
          />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Transactions Today
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Sales
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-brand">
              ₱{dayTotal.toFixed(2)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Completed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">
              {transactions.filter((t) => t.status === "COMPLETED").length}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Transaction History</CardTitle>
          <CardDescription>
            {format(new Date(date), "MMMM dd, yyyy")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground py-8 text-center">Loading...</p>
          ) : transactions.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              No transactions for this date.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>TXN #</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.map((txn) => (
                  <TableRow key={txn.id}>
                    <TableCell className="font-mono text-sm">
                      {txn.transactionNumber.split("-").pop()}
                    </TableCell>
                    <TableCell className="text-sm">
                      {format(new Date(txn.createdAt), "hh:mm a")}
                    </TableCell>
                    <TableCell className="text-sm">
                      {txn.customer
                        ? `${txn.customer.firstName} ${txn.customer.lastName}`
                        : "Walk-in"}
                    </TableCell>
                    <TableCell>{txn.items.length}</TableCell>
                    <TableCell className="font-medium">
                      ₱{txn.total.toFixed(2)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{txn.paymentMethod}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={statusColors[txn.status] || "bg-surface-bg"}
                        variant="secondary"
                      >
                        {txn.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setSelectedTxn(txn)}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Transaction Detail Dialog */}
      <Dialog open={!!selectedTxn} onOpenChange={() => setSelectedTxn(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{selectedTxn?.transactionNumber}</DialogTitle>
            <DialogDescription>
              {selectedTxn && format(new Date(selectedTxn.createdAt), "MMM dd, yyyy hh:mm a")}
              {" · "}Cashier: {selectedTxn?.cashier.firstName} {selectedTxn?.cashier.lastName}
            </DialogDescription>
          </DialogHeader>
          {selectedTxn && (
            <div className="space-y-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead>Qty</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selectedTxn.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="text-sm">
                        {item.product.name}
                        <br />
                        <span className="text-xs text-muted-foreground">
                          ₱{item.unitPrice.toFixed(2)} / {item.productUnit.unitName}
                        </span>
                      </TableCell>
                      <TableCell>{item.quantity}</TableCell>
                      <TableCell className="text-right">
                        ₱{item.subtotal.toFixed(2)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <div className="text-sm space-y-1 border-t pt-3">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>₱{selectedTxn.subtotal.toFixed(2)}</span>
                </div>
                {selectedTxn.discountAmount > 0 && (
                  <div className="flex justify-between text-brand">
                    <span>Discount</span>
                    <span>-₱{selectedTxn.discountAmount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-base">
                  <span>Total</span>
                  <span>₱{selectedTxn.total.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>{selectedTxn.paymentMethod}</span>
                  <span>₱{selectedTxn.amountPaid.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Change</span>
                  <span>₱{selectedTxn.change.toFixed(2)}</span>
                </div>
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => viewReceipt(selectedTxn)}
                >
                  View Receipt
                </Button>
                {selectedTxn.status === "COMPLETED" && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-status-warning-text"
                      onClick={() => {
                        setRefundDialog(selectedTxn);
                        setRefundAmount(selectedTxn.total);
                        setRefundReason("");
                      }}
                    >
                      <RotateCcw className="h-4 w-4 mr-1" />
                      Refund
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-status-error-text"
                      onClick={() => handleVoid(selectedTxn)}
                    >
                      <Ban className="h-4 w-4 mr-1" />
                      Void
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Refund Dialog */}
      <Dialog open={!!refundDialog} onOpenChange={() => setRefundDialog(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Process Refund</DialogTitle>
            <DialogDescription>
              {refundDialog?.transactionNumber} — Stock will NOT be returned to inventory.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Refund Amount</Label>
              <Input
                type="number"
                min={0}
                max={refundDialog?.total || 0}
                step="0.01"
                value={refundAmount}
                onChange={(e) => setRefundAmount(parseFloat(e.target.value) || 0)}
              />
            </div>
            <div className="space-y-2">
              <Label>Reason *</Label>
              <Textarea
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                required
                rows={2}
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setRefundDialog(null)}>
                Cancel
              </Button>
              <Button
                className="bg-status-warning-text text-white hover:brightness-95"
                disabled={!refundReason || refundAmount <= 0}
                onClick={handleRefund}
              >
                Process Refund
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
