import type { GarmentType } from "@/lib/pricing";

export const ORDER_STATUSES = [
  "consult",
  "measured",
  "invoiced",
  "deposit_paid",
  "cutting",
  "sewing",
  "fitting",
  "ready",
  "collected",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const STATUS_LABELS: Record<OrderStatus, string> = {
  consult: "Consult",
  measured: "Measured",
  invoiced: "Invoiced",
  deposit_paid: "Deposit Paid",
  cutting: "Cutting",
  sewing: "Sewing",
  fitting: "Fitting",
  ready: "Ready",
  collected: "Collected",
};

export const GARMENT_TYPE_OPTIONS: GarmentType[] = ["kurung_moden", "kurung_pahang", "other"];

// Statuses that still need work, ordered by how far along they are.
export const ACTIVE_STATUSES: OrderStatus[] = ORDER_STATUSES.filter(
  (s) => s !== "collected"
);

export type OrderAddOn = {
  kind: string;
  details?: string | null;
  price: number;
};

export type Order = {
  id: string;
  customer_id: string;
  owner_id: string;
  order_no: string | null;
  garment_type: GarmentType;
  status: OrderStatus;
  due_date: string | null;
  fitting_date: string | null;
  rush: boolean;
  lining: boolean;
  add_ons: OrderAddOn[] | null;
  price: number | null;
  notes: string | null;
  measurement_set_id: string | null;
  created_at: string;
  // Joined customer name (from select with customers(...)).
  customers?: { name: string } | { name: string }[] | null;
};

export function customerName(order: Order): string {
  const c = order.customers;
  if (!c) return "?";
  return Array.isArray(c) ? (c[0]?.name ?? "?") : c.name;
}

export function todayISO(now: Date = new Date()): string {
  const y = String(now.getFullYear()).padStart(4, "0");
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// Priority: rush first, then earliest due date; overdue is implicit via due date sort.
export function prioritySort(a: Order, b: Order): number {
  if (a.rush !== b.rush) return a.rush ? -1 : 1;
  const ad = a.due_date ?? "9999-12-31";
  const bd = b.due_date ?? "9999-12-31";
  if (ad !== bd) return ad < bd ? -1 : 1;
  return a.created_at < b.created_at ? -1 : 1;
}

// The stage before `s` in ORDER_STATUSES, or null for the first ("consult").
export function prevStatus(s: OrderStatus): OrderStatus | null {
  const i = ORDER_STATUSES.indexOf(s);
  return i <= 0 ? null : ORDER_STATUSES[i - 1];
}

// Orders that still need work — anything not yet collected.
export function isActive(o: Order): boolean {
  return o.status !== "collected";
}

export function dueLabel(due: string | null): string {
  if (!due) return "";
  const today = todayISO();
  if (due < today) return `Overdue ${due}`;
  if (due === today) return "Due today";
  return `Due ${due}`;
}
