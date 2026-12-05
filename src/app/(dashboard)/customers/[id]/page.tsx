"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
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
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, Phone, MapPin, Cake, ShoppingCart, PhilippinePeso } from "lucide-react";
import { format } from "date-fns";

type TransactionItem = {
  id: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  product: { name: string };
  productUnit: { unitName: string };
};

type Transaction = {
  id: string;
  transactionNumber: string;
  total: number;
  paymentMethod: string;
  status: string;
  createdAt: string;
  cashier: { firstName: string; lastName: string };
  items: TransactionItem[];
};

type CustomerDetail = {
  id: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  address: string | null;
  birthday: string | null;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
  transactions: Transaction[];
  stats: {
    totalTransactions: number;
    totalSpent: number;
  };
};

const statusColors: Record<string, string> = {
  COMPLETED: "bg-brand/15 text-brand",
  VOIDED: "bg-status-error-bg text-status-error-text",
  REFUNDED: "bg-status-warning-bg text-status-warning-text",
};

export default function CustomerDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [customer, setCustomer] = useState<CustomerDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedTxn, setExpandedTxn] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/customers/${params.id}`)
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setCustomer(json.data);
        setLoading(false);
      });
  }, [params.id]);

  if (loading) {
    return <p className="text-muted-foreground py-8 text-center">Loading...</p>;
  }

  if (!customer) {
    return <p className="text-muted-foreground py-8 text-center">Customer not found.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" aria-label="Back to customers" title="Back to customers" onClick={() => router.push("/customers")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            {customer.firstName} {customer.lastName}
          </h1>
          <p className="text-muted-foreground">
            Customer since {format(new Date(customer.createdAt), "MMMM yyyy")}
          </p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Customer Info */}
        <Card>
          <CardHeader>
            <CardTitle>Contact Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {customer.phone && (
              <div className="flex items-center gap-3">
                <Phone className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">{customer.phone}</span>
              </div>
            )}
            {customer.address && (
              <div className="flex items-center gap-3">
                <MapPin className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">{customer.address}</span>
              </div>
            )}
            {customer.birthday && (
              <div className="flex items-center gap-3">
                <Cake className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">
                  {format(new Date(customer.birthday), "MMMM dd, yyyy")}
                </span>
              </div>
            )}
            {!customer.phone && !customer.address && !customer.birthday && (
              <p className="text-sm text-muted-foreground">No contact info recorded</p>
            )}
            {customer.notes && (
              <>
                <Separator />
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Notes</p>
                  <p className="text-sm">{customer.notes}</p>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Stats */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Purchases
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5 text-brand" />
              <span className="text-3xl font-bold">
                {customer.stats.totalTransactions}
              </span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Spent
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <PhilippinePeso className="h-5 w-5 text-brand" />
              <span className="text-3xl font-bold text-brand">
                ₱{customer.stats.totalSpent.toFixed(2)}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Purchase History */}
      <Card>
        <CardHeader>
          <CardTitle>Purchase History</CardTitle>
          <CardDescription>
            {customer.stats.totalTransactions} transaction
            {customer.stats.totalTransactions !== 1 && "s"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {customer.transactions.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              No purchase history yet.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>TXN #</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customer.transactions.map((txn) => (
                  <>
                    <TableRow
                      key={txn.id}
                      className="cursor-pointer"
                      onClick={() =>
                        setExpandedTxn(expandedTxn === txn.id ? null : txn.id)
                      }
                    >
                      <TableCell className="text-sm">
                        {format(new Date(txn.createdAt), "MMM dd, yyyy")}
                        <br />
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(txn.createdAt), "hh:mm a")}
                        </span>
                      </TableCell>
                      <TableCell className="font-mono text-sm">
                        {txn.transactionNumber}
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
                    </TableRow>
                    {expandedTxn === txn.id && (
                      <TableRow key={`${txn.id}-detail`}>
                        <TableCell colSpan={6} className="bg-surface-bg p-4">
                          <div className="space-y-2">
                            <p className="text-xs text-muted-foreground font-medium">
                              Items purchased:
                            </p>
                            {txn.items.map((item) => (
                              <div
                                key={item.id}
                                className="flex justify-between text-sm"
                              >
                                <span>
                                  {item.product.name} — {item.quantity}{" "}
                                  {item.productUnit.unitName}
                                  {item.quantity > 1 ? "s" : ""} @ ₱
                                  {item.unitPrice.toFixed(2)}
                                </span>
                                <span className="font-medium">
                                  ₱{item.subtotal.toFixed(2)}
                                </span>
                              </div>
                            ))}
                            <p className="text-xs text-muted-foreground mt-2">
                              Cashier: {txn.cashier.firstName}{" "}
                              {txn.cashier.lastName}
                            </p>
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
