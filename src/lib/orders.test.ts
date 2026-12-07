import { describe, expect, it } from "vitest";
import { ORDER_STATUSES, prevStatus, isActive, todayISO, type Order } from "@/lib/orders";

describe("prevStatus", () => {
  it("null for the first stage", () => {
    expect(prevStatus("consult")).toBeNull();
  });

  it("the stage just before, for every later stage", () => {
    for (let i = 1; i < ORDER_STATUSES.length; i++) {
      expect(prevStatus(ORDER_STATUSES[i])).toBe(ORDER_STATUSES[i - 1]);
    }
  });

  it("measured follows consult", () => {
    expect(prevStatus("measured")).toBe("consult");
  });

  it("collected rolls back to ready", () => {
    expect(prevStatus("collected")).toBe("ready");
  });
});

describe("todayISO", () => {
  it("uses the local date in the small hours (2:30 am)", () => {
    expect(todayISO(new Date(2026, 11, 8, 2, 30))).toBe("2026-12-08");
  });

  it("uses the local date at the end of the day (11:59 pm)", () => {
    expect(todayISO(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});

describe("isActive", () => {
  const order = (status: Order["status"]): Order =>
    ({
      id: "o1",
      customer_id: "c1",
      owner_id: "u1",
      order_no: null,
      garment_type: "kurung_moden",
      status,
      due_date: null,
      fitting_date: null,
      rush: false,
      lining: false,
      add_ons: null,
      price: null,
      notes: null,
      measurement_set_id: null,
      created_at: "2026-12-01T00:00:00Z",
    }) as Order;

  it("true while sewing", () => {
    expect(isActive(order("sewing"))).toBe(true);
  });

  it("true even when ready", () => {
    expect(isActive(order("ready"))).toBe(true);
  });

  it("false once collected", () => {
    expect(isActive(order("collected"))).toBe(false);
  });
});
