"use client";

import type { OrderStatus } from "@prisma/client";
import { MessageSquareText, Printer, ReceiptText, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { bulkUpdateOrderStatus } from "../actions";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TONE,
  orderStatusLabel,
  statusChangeConsequence,
} from "../lib/status-labels";
import { BULK_ORDER_STATUSES } from "../schema";

export type OrderRow = {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  shippingMethod: string;
  shippingLabel: string;
  shippingDetail: string | null;
  paymentLabel: string;
  isPaid: boolean;
  totalPln: number;
  customerName: string;
  customerEmail: string;
  dateLabel: string;
  itemCount: number;
  wantsFaktura: boolean;
  hasCustomerNote: boolean;
  /** Open delivery problem, already in words */
  shipmentAlert: string | null;
};

type BulkStatus = (typeof BULK_ORDER_STATUSES)[number];

export function OrdersTable({ orders }: { orders: OrderRow[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const allSelected = orders.length > 0 && selected.size === orders.length;
  const [bulkStatus, setBulkStatus] = useState<BulkStatus | "">("");
  const [confirming, setConfirming] = useState(false);

  const { execute, isPending } = useAction(bulkUpdateOrderStatus, {
    onSuccess: ({ data }) => {
      if (!data) return;
      if (data.updated) toast.success(`Zaktualizowano zamówienia: ${data.updated}`);
      for (const f of data.failed) {
        const num = orders.find((o) => o.id === f.orderId)?.orderNumber ?? f.orderId;
        toast.error(`${num}: ${f.error}`);
      }
      setSelected(new Set());
      setBulkStatus("");
      router.refresh();
    },
    onError: ({ error }) => toast.error(error?.serverError ?? "Błąd aktualizacji"),
    onSettled: () => setConfirming(false),
  });

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const ids = [...selected];

  return (
    <div className="relative">
      <div className="relative overflow-x-auto rounded-2xl bg-card shadow-card">
        <table className="w-full text-sm">
          <thead className="border-b border-border text-left text-xs text-muted-foreground">
            <tr>
              <th className="h-10 w-10 pl-4">
                <input
                  type="checkbox"
                  checked={allSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = selected.size > 0 && !allSelected;
                  }}
                  onChange={() =>
                    setSelected(allSelected ? new Set() : new Set(orders.map((o) => o.id)))
                  }
                  aria-label="Zaznacz wszystkie"
                  className="accent-primary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:size-5"
                />
              </th>
              <th className="h-10 px-3 font-medium">Zamówienie</th>
              <th className="h-10 px-3 font-medium">Klient</th>
              <th className="h-10 px-3 font-medium">Dostawa</th>
              <th className="h-10 px-3 font-medium">Płatność</th>
              <th className="h-10 px-3 font-medium">Status</th>
              <th className="h-10 px-4 text-right font-medium">Kwota</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => {
              const isSelected = selected.has(o.id);
              return (
                <tr
                  key={o.id}
                  onClick={(e) => {
                    // Row click opens the order, except on the checkbox / links
                    if ((e.target as HTMLElement).closest("input,a,button")) return;
                    router.push(`/admin/zamowienia/${o.id}`);
                  }}
                  className={cn(
                    "cursor-pointer border-b border-border/70 transition-colors last:border-0 hover:bg-muted/40 motion-reduce:transition-none",
                    isSelected && "bg-secondary/50 hover:bg-secondary/60",
                  )}
                >
                  <td className="w-10 py-3 pl-4">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggle(o.id)}
                      aria-label={`Zaznacz ${o.orderNumber}`}
                      className="accent-primary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:size-5"
                    />
                  </td>
                  <td className="px-3 py-3">
                    <Link
                      href={`/admin/zamowienia/${o.id}`}
                      className="font-medium whitespace-nowrap tabular-nums hover:text-primary"
                    >
                      {o.orderNumber}
                    </Link>
                    <p className="text-xs whitespace-nowrap text-muted-foreground">
                      {o.dateLabel} · {o.itemCount} szt.
                    </p>
                  </td>
                  <td className="max-w-56 px-3 py-3">
                    <p className="flex items-center gap-1.5 truncate">
                      <span className="truncate">{o.customerName}</span>
                      {o.wantsFaktura && (
                        <ReceiptText
                          className="size-3.5 shrink-0 text-muted-foreground"
                          aria-label="Faktura VAT"
                        />
                      )}
                      {o.hasCustomerNote && (
                        <MessageSquareText
                          className="size-3.5 shrink-0 text-info"
                          aria-label="Uwagi klienta"
                        />
                      )}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{o.customerEmail}</p>
                  </td>
                  <td className="max-w-52 px-3 py-3">
                    <p className="truncate">{o.shippingLabel}</p>
                    {o.shippingDetail && (
                      <p className="truncate text-xs text-muted-foreground">{o.shippingDetail}</p>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <Badge tone={o.isPaid ? "success" : "warning"}>
                      {o.isPaid ? "Opłacone" : "Nieopłacone"}
                    </Badge>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {o.paymentLabel}
                    </p>
                  </td>
                  <td className="px-3 py-3">
                    <Badge tone={ORDER_STATUS_TONE[o.status]} dot>
                      {orderStatusLabel(o.status, o.shippingMethod)}
                    </Badge>
                    {o.shipmentAlert && (
                      <p className="mt-0.5 text-xs font-medium text-destructive">
                        {o.shipmentAlert}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums">
                    {formatPrice(o.totalPln)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {selected.size > 0 && (
        <div className="sticky bottom-4 z-20 mx-auto mt-4 flex w-fit max-w-full flex-wrap items-center gap-2 rounded-xl bg-foreground px-3 py-2 text-sm text-background shadow-float">
          <span className="px-1 font-medium tabular-nums">Zaznaczono: {selected.size}</span>
          <span className="h-5 w-px bg-background/20" />
          <Link
            href={`/admin/zamowienia/druk?ids=${ids.join(",")}`}
            target="_blank"
            className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 font-medium hover:bg-background/10 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-background/60"
          >
            <Printer className="size-4" aria-hidden />
            Drukuj listy pakowania
          </Link>
          {/* Applied with a button, not on change — arrow keys would fire one change per option */}
          <select
            aria-label="Nowy status zaznaczonych"
            disabled={isPending}
            value={bulkStatus}
            onChange={(e) => setBulkStatus(e.target.value as BulkStatus | "")}
            className="h-8 rounded-lg bg-background/10 px-2 font-medium text-background focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-background/60 [&>option]:text-foreground"
          >
            <option value="">Zmień status…</option>
            {BULK_ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {ORDER_STATUS_LABELS[s]}
                {s === "SHIPPED" ? " (tylko odbiór osobisty / z nr przesyłki)" : ""}
              </option>
            ))}
          </select>
          <Button
            variant="secondary"
            disabled={!bulkStatus || isPending}
            onClick={() => setConfirming(true)}
          >
            {isPending ? "Zapisywanie…" : "Zastosuj"}
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setSelected(new Set())}
            aria-label="Odznacz"
            className="text-background hover:bg-background/10 hover:text-background"
          >
            <X />
          </Button>
        </div>
      )}
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Zmienić status zamówień (${selected.size}) na „${bulkStatus ? ORDER_STATUS_LABELS[bulkStatus] : ""}”?`}
        description={
          (bulkStatus && statusChangeConsequence(bulkStatus, null)) ||
          "Zmiana obejmie wszystkie zaznaczone zamówienia."
        }
        confirmLabel="Zmień status"
        tone="default"
        pendingLabel="Zapisywanie…"
        pending={isPending}
        onConfirm={() => bulkStatus && execute({ orderIds: ids, status: bulkStatus })}
      />
    </div>
  );
}
