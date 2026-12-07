export type FabricWidth = "45" | "60" | "other";

export type FabricResult = { metres: number | null; reason: string };

const WIDTH_BASE: Record<"45" | "60", number> = { "45": 4, "60": 3.5 };

export function fabricNeeded(width: FabricWidth, motif: boolean): FabricResult {
  if (width === "other") {
    return { metres: null, reason: "Ask Mum" };
  }
  const base = WIDTH_BASE[width];
  const metres = motif ? base + 1 : base;
  const reason = `Mum's rule: ${width}" fabric = ${base} m${motif ? ", + 1 m for motif" : ""}`;
  return { metres, reason };
}
