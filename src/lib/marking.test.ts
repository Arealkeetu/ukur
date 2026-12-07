import { describe, expect, it } from "vitest";
import { markingSheet, quarter, fmtIn, tooWide, type Garment } from "@/lib/marking";
import type { MeasurementValues } from "@/lib/measurements";

// One made-up customer, fully measured (no real customer data).
const customer: MeasurementValues = {
  dada: 36,
  pinggang: 30,
  punggung: 40,
  ping_kain: 31,
  bahu: 15,
  leher: 14,
  bp_dpn: 15,
  bp_blkg: 16,
  pi_pu: 8,
  bahu_mercu: 10,
  m_m: 7,
  lb_baju: 38,
  lb_kain: 39,
  lb_tgn: 22,
  per_tgn: 9,
  siku: 11,
  lengan: 12,
  bukaan_depan: 9,
  bukaan_blkg: 20,
};

const mark = (sheet: ReturnType<typeof markingSheet>, key: string, name: string) => {
  const piece = sheet.pieces.find((p) => p.key === key);
  if (!piece) throw new Error(`no piece ${key}`);
  const mk = piece.marks.find((m) => m.name === name);
  if (!mk) throw new Error(`no mark ${name}`);
  return mk;
};

describe("quarter", () => {
  it("rounds to the nearest 0.25", () => {
    expect(quarter(12.1)).toBe(12);
    expect(quarter(12.34)).toBe(12.25);
    expect(quarter(12.6)).toBe(12.5);
    expect(quarter(12.9)).toBe(13);
  });
});

describe("fmtIn", () => {
  it("shows quarters as fractions", () => {
    expect(fmtIn(10)).toBe("10");
    expect(fmtIn(10.25)).toBe("10¼");
    expect(fmtIn(12.5)).toBe("12½");
    expect(fmtIn(10.75)).toBe("10¾");
    expect(fmtIn(0.75)).toBe("¾");
    expect(fmtIn(1.5)).toBe("1½");
  });

  it("null is a dash", () => {
    expect(fmtIn(null)).toBe("—");
  });
});

describe("markingSheet — kurung moden", () => {
  const sheet = markingSheet(customer, "kurung_moden");

  it("front hem: length plus seam and hem, quarter hip plus ease, seam and flare", () => {
    // 38 + 0.75 + 1; 40 ÷ 4 + 2 ÷ 4 + 0.75 + 1
    const hem = mark(sheet, "front", "Hem (labuh)");
    expect(hem.down).toBe(39.75);
    expect(hem.across).toBe(12.25);
    expect(hem.assumed).toBe(true); // ease and flare are defaults
    expect(hem.downHow).toBe("Lb Baju 38 + ¾ seam + 1 hem");
  });

  it("front waist: down from the top, quarter waist plus ease and seam", () => {
    // 15 + 0.75; 30 ÷ 4 + 1 ÷ 4 + 0.75
    const waist = mark(sheet, "front", "Waist");
    expect(waist.down).toBe(15.75);
    expect(waist.across).toBe(8.5);
  });

  it("back waist adds the zip seam; back neck is shallow", () => {
    // 30 ÷ 4 + 1 ÷ 4 + 0.75 + 0.75; 1 + 0.25
    const waist = mark(sheet, "back", "Waist");
    expect(waist.across).toBe(9.25);
    const neck = mark(sheet, "back", "Neck");
    expect(neck.down).toBe(1.25);
  });

  it("front notes carry the bust point and the neck facing", () => {
    const front = sheet.pieces.find((p) => p.key === "front")!;
    expect(front.notes).toContain("Bust point: 3½ from the fold");
    expect(front.notes).toContain("Neck facing: 2½ wide (default), following the neckline");
  });

  it("back notes carry the zip length", () => {
    const back = sheet.pieces.find((p) => p.key === "back")!;
    expect(back.notes).toContain("Zip length: 20 (Bukaan blkg)");
  });
});

describe("markingSheet — kurung pahang", () => {
  const sheet = markingSheet(customer, "kurung_pahang");

  it("front bust: quarter bust plus pahang ease, seam and button stand", () => {
    // 36 ÷ 4 + 4 ÷ 4 + 0.75 + 1.25
    const bust = mark(sheet, "front", "Bust");
    expect(bust.across).toBe(12);
  });

  it("every front across includes the button stand", () => {
    // 30 ÷ 4 + 4 ÷ 4 + 0.75 + 1.25 = 10.5
    const waist = mark(sheet, "front", "Waist");
    expect(waist.across).toBe(10.5);
  });

  it("front notes count the buttons and say no bust dart", () => {
    const front = sheet.pieces.find((p) => p.key === "front")!;
    expect(front.notes).toContain("About 6 buttons (Bukaan depan ÷ 1½)");
    expect(front.notes).toContain("No bust dart");
  });

  it("kain back notes the side zip", () => {
    const kainBack = sheet.pieces.find((p) => p.key === "kain_back")!;
    expect(kainBack.notes).toContain("Zip in the side seam");
  });
});

describe("markingSheet — sleeve and kain", () => {
  const sheet = markingSheet(customer, "kurung_moden");

  it("sleeve hem: length plus join and hem; half cuff plus ease and join", () => {
    // 22 + 0.5 + 1; 9 ÷ 2 + 0.5 + 0.5
    const hem = mark(sheet, "sleeve", "Hem");
    expect(hem.down).toBe(23.5);
    expect(hem.across).toBe(5.5);
  });

  it("sleeve elbow sits at 55% of the sleeve length, rounded to a quarter", () => {
    // 22 × 0.55 = 12.1 → 12
    const elbow = mark(sheet, "sleeve", "Elbow");
    expect(elbow.down).toBe(12);
  });

  it("kain front hem: kain length plus seam and hem", () => {
    // 39 + 0.75 + 1
    const hem = mark(sheet, "kain_front", "Hem");
    expect(hem.down).toBe(40.75);
  });

  it("kain waist is at the top: quarter kain waist plus ease and seam", () => {
    // 31 ÷ 4 + 1 ÷ 4 + 0.75 = 8.75
    const waist = mark(sheet, "kain_front", "Waist");
    expect(waist.down).toBe(0);
    expect(waist.downHow).toBe("top line");
    expect(waist.across).toBe(8.75);
  });
});

describe("markingSheet — missing measurements", () => {
  const sheet = markingSheet({ ...customer, punggung: null }, "kurung_moden");

  it("lists Punggung once", () => {
    expect(sheet.missing.filter((l) => l === "Punggung")).toHaveLength(1);
  });

  it("hem marks that need the hip are null, waist marks are still numbers", () => {
    const hem = mark(sheet, "front", "Hem (labuh)");
    expect(hem.down).toBeNull();
    expect(hem.across).toBeNull();
    expect(mark(sheet, "kain_front", "Hem").down).toBeNull();
    expect(mark(sheet, "front", "Waist").across).toBe(8.5);
    expect(mark(sheet, "front", "Waist").down).toBe(15.75);
  });
});

describe("tooWide", () => {
  const sheet = markingSheet(customer, "kurung_moden");

  it("45in fabric: everything fits on the fold", () => {
    expect(tooWide(sheet, 45)).toEqual([]);
  });

  it("20in fabric: the front does not fit", () => {
    const msgs = tooWide(sheet, 20);
    expect(msgs.some((s) => s.startsWith("Baju front needs 12¼"))).toBe(true);
  });

  it("messages spell out the widths", () => {
    const msgs = tooWide(sheet, 20);
    expect(msgs[0]).toBe(
      `Baju front needs 12¼ but the folded fabric is 9½: open the fabric or use 60".`
    );
  });

  it("a sleeve centre line sits on a fold, so it fits like any other piece", () => {
    // Largest sleeve across 7.5; a 30in fold leaves 14.5, so no message
    const msgs = tooWide(markingSheet(customer, "kurung_moden"), 30);
    expect(msgs.some((s) => s.includes("Sleeve"))).toBe(false);

    // A 15in fold leaves 7: now the sleeve's 7.5 is too wide
    const narrow = tooWide(markingSheet(customer, "kurung_moden"), 15);
    expect(narrow.some((s) => s.startsWith("Sleeve (×2) needs 7½"))).toBe(true);
  });
});
