import { describe, expect, it } from "vitest";
import { priceOf, basePrice, type PriceInput } from "@/lib/pricing";

const noAddOns: PriceInput = { garmentType: "kurung_moden", lining: false, rush: false, addOns: [] };

describe("basePrice", () => {
  it("kurung moden is RM80", () => {
    expect(basePrice({ ...noAddOns, garmentType: "kurung_moden" })).toBe(80);
  });

  it("kurung pahang is RM70", () => {
    expect(basePrice({ ...noAddOns, garmentType: "kurung_pahang" })).toBe(70);
  });

  it("other uses the typed-in price", () => {
    expect(
      basePrice({ ...noAddOns, garmentType: "other", basePrice: 120 })
    ).toBe(120);
  });
});

describe("priceOf", () => {
  it("plain kurung moden: RM80, deposit RM40", () => {
    const p = priceOf(noAddOns);
    expect(p.total).toBe(80);
    expect(p.deposit).toBe(40);
    expect(p.balance).toBe(40);
  });

  it("plain kurung pahang: RM70, deposit RM35", () => {
    const p = priceOf({ ...noAddOns, garmentType: "kurung_pahang" });
    expect(p.total).toBe(70);
    expect(p.deposit).toBe(35);
    expect(p.balance).toBe(35);
  });

  it("lining doubles the base price", () => {
    const p = priceOf({ ...noAddOns, lining: true });
    expect(p.total).toBe(160);
    expect(p.deposit).toBe(80);
  });

  it("lining doubles for pahang too, rush adds RM50", () => {
    const p = priceOf({
      garmentType: "kurung_pahang",
      lining: true,
      rush: true,
      addOns: [],
    });
    // 70 x 2 + 50
    expect(p.total).toBe(190);
  });

  it("rush adds RM50", () => {
    const p = priceOf({ ...noAddOns, rush: true });
    expect(p.total).toBe(130);
  });

  it("add-ons are added, not doubled", () => {
    const p = priceOf({
      ...noAddOns,
      lining: true,
      addOns: [
        { price: 30 }, // beadings
        { price: 10 },
      ],
    });
    // 80 x 2 + 40
    expect(p.addOnsTotal).toBe(40);
    expect(p.total).toBe(200);
  });

  it("other garment: typed price + rush + add-ons", () => {
    const p = priceOf({
      garmentType: "other",
      lining: false,
      rush: true,
      basePrice: 100,
      addOns: [{ price: 25 }],
    });
    expect(p.total).toBe(175);
    expect(p.deposit).toBe(87.5);
  });

  it("deposit is half, balance is the other half", () => {
    const p = priceOf({ ...noAddOns, rush: true });
    expect(p.deposit).toBe(p.total / 2);
    expect(p.balance).toBe(p.total / 2);
  });
});
