import { describe, expect, it } from "vitest";
import { fabricNeeded } from "@/lib/fabric";

describe("fabricNeeded", () => {
  it('45" fabric is 4 m', () => {
    const f = fabricNeeded("45", false);
    expect(f.metres).toBe(4);
    expect(f.reason).toBe("Mum's rule: 45\" fabric = 4 m");
  });

  it('60" fabric is 3.5 m', () => {
    const f = fabricNeeded("60", false);
    expect(f.metres).toBe(3.5);
    expect(f.reason).toBe("Mum's rule: 60\" fabric = 3.5 m");
  });

  it('45" fabric with motif adds 1 m', () => {
    const f = fabricNeeded("45", true);
    expect(f.metres).toBe(5);
    expect(f.reason).toBe("Mum's rule: 45\" fabric = 4 m, + 1 m for motif");
  });

  it('60" fabric with motif adds 1 m', () => {
    const f = fabricNeeded("60", true);
    expect(f.metres).toBe(4.5);
    expect(f.reason).toBe("Mum's rule: 60\" fabric = 3.5 m, + 1 m for motif");
  });

  it("other width: no number, ask Mum", () => {
    const f = fabricNeeded("other", false);
    expect(f.metres).toBeNull();
    expect(f.reason).toBe("Ask Mum");
  });
});
