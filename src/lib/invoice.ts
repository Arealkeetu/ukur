import type { GarmentType } from "@/lib/pricing";
import { GARMENT_LABELS, rm } from "@/lib/pricing";

export type Invoice = {
  id: string;
  owner_id: string;
  order_id: string;
  number: string;
  issued_at: string;
  total: number;
  deposit_due: number;
};

export type PaymentMethod = "qr" | "transfer" | "cash";

export type Payment = {
  id: string;
  owner_id: string;
  invoice_id: string;
  kind: "deposit" | "balance";
  amount: number;
  method: PaymentMethod;
  paid_at: string;
};

export function paidTotal(payments: Payment[]): number {
  return payments.reduce((s, p) => s + Number(p.amount), 0);
}

export function balance(invoice: Invoice, payments: Payment[]): number {
  return Number(invoice.total) - paidTotal(payments);
}

// WhatsApp message the owner sends to the customer — simple Malay.
export function invoiceMessage(
  invoice: Invoice,
  payments: Payment[],
  customerName: string,
  opts?: { garmentType?: GarmentType | null; dueDate?: string | null }
): string {
  const bal = balance(invoice, payments);
  const lines = [
    `Salam ${customerName},`,
    ``,
    `Invois ${invoice.number}`,
  ];
  if (opts?.garmentType) {
    lines.push(GARMENT_LABELS[opts.garmentType]);
  }
  lines.push(`Jumlah: ${rm(invoice.total)}`);
  if (payments.length > 0) {
    lines.push(`Telah bayar: ${rm(paidTotal(payments))}`);
  } else {
    lines.push(`Deposit (50%): ${rm(invoice.deposit_due)}`);
  }
  if (bal > 0) {
    lines.push(`Baki: ${rm(bal)}`);
    if (opts?.dueDate) lines.push(`Tarikh ambil: ${opts.dueDate}`);
    lines.push(`Baki bayar masa ambil, ya.`);
  } else {
    lines.push(`Sudah bayar penuh. Terima kasih!`);
  }
  return lines.join("\n");
}

export function waHref(phone: string | null | undefined, message: string): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
