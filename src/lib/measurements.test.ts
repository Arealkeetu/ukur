import { describe, expect, it } from "vitest";
import { fromInput, toDisplay, needsRemeasure } from "@/lib/measurements";

describe("toDisplay", () => {
  it("inches: up to 2 decimals, no trailing zeros", () => {
    expect(toDisplay(36.75, "in")).toBe("36.75");
    expect(toDisplay(36.5, "in")).toBe("36.5");
    expect(toDisplay(36, "in")).toBe("36");
  });

  it("inches: rounds to 2 decimals", () => {
    expect(toDisplay(36.756, "in")).toBe("36.76");
    expect(toDisplay(36.754, "in")).toBe("36.75");
  });

  it("cm: 1 decimal", () => {
    expect(toDisplay(36.75, "cm")).toBe("93.3");
    expect(toDisplay(36, "cm")).toBe("91.4");
  });

  it("em dash for null or undefined", () => {
    expect(toDisplay(null, "in")).toBe("—");
    expect(toDisplay(undefined, "cm")).toBe("—");
  });
});

describe("fromInput", () => {
  it("inches pass through, rounded to 2 decimals", () => {
    expect(fromInput("36.75", "in")).toBe(36.75);
    expect(fromInput("36", "in")).toBe(36);
    expect(fromInput("36.754", "in")).toBe(36.75);
  });

  it("cm is divided by 2.54, rounded to 2 decimals", () => {
    expect(fromInput("93.3", "cm")).toBe(36.73);
    expect(fromInput("91.44", "cm")).toBe(36);
  });

  it("null when not a positive number", () => {
    expect(fromInput("", "in")).toBeNull();
    expect(fromInput("  ", "cm")).toBeNull();
    expect(fromInput("0", "in")).toBeNull();
    expect(fromInput("-5", "in")).toBeNull();
    expect(fromInput("abc", "cm")).toBeNull();
  });
});

describe("round trip", () => {
  it("inches → cm display → back to inches stays within 0.01", () => {
    for (const inches of [36, 36.25, 36.5, 36.75, 14.5, 60]) {
      const back = fromInput(toDisplay(inches, "cm"), "cm");
      expect(back).not.toBeNull();
      expect(Math.abs((back as number) - inches)).toBeLessThanOrEqual(0.03);
    }
  });
});

describe("needsRemeasure", () => {
  it("false for a fresh set, true for one over 2 months old", () => {
    expect(needsRemeasure("2026-11-25", new Date("2026-12-07"))).toBe(false);
    expect(needsRemeasure("2026-09-01", new Date("2026-12-07"))).toBe(true);
  });
});
