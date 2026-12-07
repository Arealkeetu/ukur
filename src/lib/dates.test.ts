import { describe, expect, it } from "vitest";
import { fmtDate, daysLeft, daysLeftLabel } from "@/lib/dates";

describe("fmtDate", () => {
  it("formats a date as d/m/y", () => {
    expect(fmtDate("2026-12-07")).toBe("7/12/2026");
  });

  it("keeps single digits single (no zero padding)", () => {
    expect(fmtDate("2026-03-01")).toBe("1/3/2026");
  });

  it("em dash for null, undefined or empty", () => {
    expect(fmtDate(null)).toBe("—");
    expect(fmtDate(undefined)).toBe("—");
    expect(fmtDate("")).toBe("—");
  });
});

describe("daysLeft", () => {
  it("zero when due today", () => {
    expect(daysLeft("2026-12-07", "2026-12-07")).toBe(0);
  });

  it("positive whole days ahead", () => {
    expect(daysLeft("2026-12-10", "2026-12-07")).toBe(3);
  });

  it("negative when late", () => {
    expect(daysLeft("2026-12-04", "2026-12-07")).toBe(-3);
  });

  it("counts whole days across a month boundary", () => {
    expect(daysLeft("2026-12-01", "2026-11-28")).toBe(3);
  });

  it("counts whole days across a year boundary", () => {
    expect(daysLeft("2027-01-02", "2026-12-31")).toBe(2);
  });
});

describe("daysLeftLabel", () => {
  it("1 day late", () => {
    expect(daysLeftLabel("2026-12-06", "2026-12-07")).toEqual({
      text: "1 day late",
      tone: "late",
    });
  });

  it("3 days late", () => {
    expect(daysLeftLabel("2026-12-04", "2026-12-07")).toEqual({
      text: "3 days late",
      tone: "late",
    });
  });

  it("due today is soon", () => {
    expect(daysLeftLabel("2026-12-07", "2026-12-07")).toEqual({
      text: "Due today",
      tone: "soon",
    });
  });

  it("1 day left is soon", () => {
    expect(daysLeftLabel("2026-12-08", "2026-12-07")).toEqual({
      text: "1 day left",
      tone: "soon",
    });
  });

  it("2 days left is soon", () => {
    expect(daysLeftLabel("2026-12-09", "2026-12-07")).toEqual({
      text: "2 days left",
      tone: "soon",
    });
  });

  it("3 days left is ok", () => {
    expect(daysLeftLabel("2026-12-10", "2026-12-07")).toEqual({
      text: "3 days left",
      tone: "ok",
    });
  });

  it("many days left is ok", () => {
    expect(daysLeftLabel("2026-12-20", "2026-12-07")).toEqual({
      text: "13 days left",
      tone: "ok",
    });
  });
});
