// Price maths for one garment (one order = one garment).
export type GarmentType = "kurung_moden" | "kurung_pahang" | "other";

export const GARMENT_LABELS: Record<GarmentType, string> = {
  kurung_moden: "Kurung Moden",
  kurung_pahang: "Kurung Pahang",
  other: "Other",
};

export const BASE_PRICES: Record<Exclude<GarmentType, "other">, number> = {
  kurung_moden: 80,
  kurung_pahang: 70,
};

export const LINING_MULTIPLIER = 2;
export const RUSH_FEE = 50;
export const DEPOSIT_RATE = 0.5;

// Add-ons: price is typed per order, except these defaults.
export type AddOn = {
  kind: AddOnKind;
  details?: string;
  price: number;
};

export type AddOnKind =
  | "padding"
  | "zip_tgn"
  | "cuff"
  | "patch_lace"
  | "butang_balut"
  | "beadings"
  | "sulam";

export const ADD_ONS: { kind: AddOnKind; label: string }[] = [
  { kind: "padding", label: "Padding" },
  { kind: "zip_tgn", label: "Zip Tgn" },
  { kind: "cuff", label: "Cuff" },
  { kind: "patch_lace", label: "Patch Lace" },
  { kind: "butang_balut", label: "Butang Balut" },
  { kind: "beadings", label: "Beadings" },
  { kind: "sulam", label: "Sulam" },
];

export const ADD_ON_LABELS: Record<AddOnKind, string> = Object.fromEntries(
  ADD_ONS.map((a) => [a.kind, a.label])
) as Record<AddOnKind, string>;

export type PaymentMethod = "qr" | "transfer" | "cash";

export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "qr", label: "QR" },
  { value: "transfer", label: "Transfer" },
  { value: "cash", label: "Cash" },
];

export type PriceInput = {
  garmentType: GarmentType;
  lining: boolean;
  rush: boolean;
  // Typed-in price for garmentType "other", or a custom base price.
  basePrice?: number | null;
  addOns: { price: number }[];
};

export type PriceBreakdown = {
  base: number;
  lining: boolean;
  rush: boolean;
  addOnsTotal: number;
  total: number;
  deposit: number;
  balance: number;
};

// Base garment price; "other" uses the typed-in price.
export function basePrice(input: PriceInput): number {
  if (input.garmentType === "other") return Number(input.basePrice ?? 0);
  return BASE_PRICES[input.garmentType];
}

export function priceOf(input: PriceInput): PriceBreakdown {
  const base = basePrice(input);
  const garment = input.lining ? base * LINING_MULTIPLIER : base;
  const addOnsTotal = input.addOns.reduce((s, a) => s + Number(a.price ?? 0), 0);
  const total = garment + (input.rush ? RUSH_FEE : 0) + addOnsTotal;
  const deposit = total * DEPOSIT_RATE;
  return {
    base,
    lining: input.lining,
    rush: input.rush,
    addOnsTotal,
    total,
    deposit,
    balance: total - deposit,
  };
}

export function rm(n: number): string {
  return `RM ${Number(n).toFixed(2)}`;
}
