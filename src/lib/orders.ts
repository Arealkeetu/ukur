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

// Statuses that still need work, ordered by how far along they are.
export const ACTIVE_STATUSES: OrderStatus[] = ORDER_STATUSES.filter(
  (s) => s !== "collected"
);

export type Order = {
  id: string;
  customer_id: string;
  status: OrderStatus;
  due_date: string | null;
  fitting_date: string | null;
  rush: boolean;
  notes: string | null;
  created_at: string;
  // Joined customer name (from select with customers(...)).
  customers?: { name: string } | { name: string }[] | null;
};

export function customerName(order: Order): string {
  const c = order.customers;
  if (!c) return "?";
  return Array.isArray(c) ? (c[0]?.name ?? "?") : c.name;
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

// Priority: rush first, then earliest due date; overdue is implicit via due date sort.
export function prioritySort(a: Order, b: Order): number {
  if (a.rush !== b.rush) return a.rush ? -1 : 1;
  const ad = a.due_date ?? "9999-12-31";
  const bd = b.due_date ?? "9999-12-31";
  if (ad !== bd) return ad < bd ? -1 : 1;
  return a.created_at < b.created_at ? -1 : 1;
}

export function dueLabel(due: string | null): string {
  if (!due) return "";
  const today = todayISO();
  if (due < today) return `Overdue ${due}`;
  if (due === today) return "Due today";
  return `Due ${due}`;
}
