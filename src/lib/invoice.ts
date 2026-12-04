export type Invoice = {
  id: string;
  order_id: string;
  number: string;
  issued_at: string;
  total: number;
  deposit_due: number;
};

export type Payment = {
  id: string;
  invoice_id: string;
  kind: "deposit" | "balance";
  amount: number;
  method: "cash" | "transfer" | "DuitNow";
  paid_at: string;
};

export function rm(n: number): string {
  return `RM ${Number(n).toFixed(2)}`;
}

export function paidTotal(payments: Payment[]): number {
  return payments.reduce((s, p) => s + Number(p.amount), 0);
}

export function balance(invoice: Invoice, payments: Payment[]): number {
  return Number(invoice.total) - paidTotal(payments);
}

// WhatsApp message the owner sends to the customer.
export function invoiceMessage(
  invoice: Invoice,
  payments: Payment[],
  customerName: string
): string {
  const bal = balance(invoice, payments);
  const lines = [
    `Hi ${customerName}!`,
    ``,
    `Invoice ${invoice.number}`,
    `Total: ${rm(invoice.total)}`,
    payments.length > 0
      ? `Paid: ${rm(paidTotal(payments))}`
      : `Deposit due: ${rm(invoice.deposit_due)}`,
    `Balance: ${rm(bal)}`,
    ``,
    `Terima kasih! 🧵`,
  ];
  return lines.join("\n");
}

export function waHref(phone: string | null | undefined, message: string): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
