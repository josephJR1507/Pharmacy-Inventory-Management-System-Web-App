"use client";

import { useEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Search, Eye, ChevronLeft, ChevronRight } from "lucide-react";
import { format } from "date-fns";

type AuditLog = {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  oldValues: string | null;
  newValues: string | null;
  createdAt: string;
  user: { firstName: string; lastName: string; email: string } | null;
  branch: { name: string } | null;
};

const ENTITY_TYPES = [
  "User",
  "Product",
  "Supplier",
  "Transaction",
  "StockReceiving",
  "StockAdjustment",
  "InventoryTransfer",
  "Branch",
  "System",
];

const actionColors: Record<string, string> = {
  CREATE: "bg-brand/15 text-brand",
  UPDATE: "bg-brand/20 text-brand",
  DELETE: "bg-status-error-bg text-status-error-text",
  DEACTIVATE: "bg-status-warning-bg text-status-warning-text",
  VOID_TRANSACTION: "bg-status-error-bg text-status-error-text",
  REFUND_TRANSACTION: "bg-status-warning-bg text-status-warning-text",
  CREATE_SALE: "bg-brand/15 text-brand",
  RECEIVE_STOCK: "bg-brand/15 text-brand",
  STOCK_ADJUSTMENT: "bg-status-warning-bg text-status-warning-text",
  TRANSFER_STOCK: "bg-brand/20 text-brand",
  BACKUP: "bg-brand/20 text-brand",
};

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [entityFilter, setEntityFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [detailLog, setDetailLog] = useState<AuditLog | null>(null);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: page.toString(), limit: "30" });
    if (entityFilter) params.set("entityType", entityFilter);
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);

    const res = await fetch(`/api/audit-logs?${params}`);
    const json = await res.json();
    if (json.success) {
      setLogs(json.data);
      setTotalPages(json.pagination.pages);
    }
    setLoading(false);
  }, [page, entityFilter, dateFrom, dateTo]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const formatJson = (str: string | null) => {
    if (!str) return null;
    try {
      return JSON.stringify(JSON.parse(str), null, 2);
    } catch {
      return str;
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Activity log</h1>
        <p className="text-muted-foreground">Who changed what, and when</p>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-4">
            <div className="space-y-1">
              <Label className="text-xs">Entity Type</Label>
              <Select
                items={[{ value: "all", label: "All types" }, ...ENTITY_TYPES.map((t) => ({ value: t, label: t }))]}
                value={entityFilter || "all"}
                onValueChange={(v) => {
                  setEntityFilter(v === "all" ? "" : (v ?? ""));
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-44">
                  <SelectValue placeholder="All types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  {ENTITY_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">From</Label>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
                className="w-40"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">To</Label>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
                className="w-40"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Logs table */}
      <Card>
        <CardHeader>
          <CardTitle>Activity Log</CardTitle>
          <CardDescription>Page {page} of {totalPages}</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-muted-foreground py-8 text-center">Loading...</p>
          ) : logs.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              <Search className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>No audit logs found</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Timestamp</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Entity</TableHead>
                    <TableHead>Branch</TableHead>
                    <TableHead className="text-right">Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="text-sm">
                        {format(new Date(log.createdAt), "MMM dd, yyyy")}
                        <br />
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(log.createdAt), "hh:mm:ss a")}
                        </span>
                      </TableCell>
                      <TableCell>
                        {log.user ? (
                          <div>
                            <p className="font-medium text-sm">
                              {log.user.firstName} {log.user.lastName}
                            </p>
                            <p className="text-xs text-muted-foreground">{log.user.email}</p>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">System</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={actionColors[log.action] || "bg-surface-bg text-muted-foreground"}
                          variant="secondary"
                        >
                          {log.action.replace(/_/g, " ")}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm">{log.entityType}</span>
                        {log.entityId && (
                          <p className="text-xs text-muted-foreground font-mono">
                            {log.entityId.slice(0, 8)}...
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">
                        {log.branch?.name || "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        {(log.oldValues || log.newValues) && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setDetailLog(log)}
                          >
                            <Eye className="h-4 w-4" />
                            View details
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* Pagination */}
              <div className="flex items-center justify-between mt-4">
                <p className="text-sm text-muted-foreground">
                  Page {page} of {totalPages}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                  >
                    <ChevronLeft className="h-4 w-4 mr-1" />
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage(page + 1)}
                  >
                    Next
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Detail Dialog */}
      <Dialog open={!!detailLog} onOpenChange={() => setDetailLog(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Audit Log Details</DialogTitle>
          </DialogHeader>
          {detailLog && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-muted-foreground">Action</span>
                  <p className="font-medium">{detailLog.action}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Entity</span>
                  <p className="font-medium">{detailLog.entityType}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">User</span>
                  <p className="font-medium">
                    {detailLog.user
                      ? `${detailLog.user.firstName} ${detailLog.user.lastName}`
                      : "System"}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Time</span>
                  <p className="font-medium">
                    {format(new Date(detailLog.createdAt), "MMM dd, yyyy hh:mm:ss a")}
                  </p>
                </div>
              </div>

              {detailLog.oldValues && (
                <div>
                  <p className="text-sm font-medium text-muted-foreground mb-1">
                    Previous Values
                  </p>
                  <pre className="bg-surface-bg rounded-input p-3 text-xs overflow-x-auto max-h-40">
                    {formatJson(detailLog.oldValues)}
                  </pre>
                </div>
              )}
              {detailLog.newValues && (
                <div>
                  <p className="text-sm font-medium text-muted-foreground mb-1">
                    New Values
                  </p>
                  <pre className="bg-surface-bg rounded-input p-3 text-xs overflow-x-auto max-h-40">
                    {formatJson(detailLog.newValues)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
