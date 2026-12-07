"use client";

import { useState } from "react";
import { fabricNeeded, type FabricWidth } from "@/lib/fabric";

const WIDTH_OPTIONS: { value: FabricWidth; label: string }[] = [
  { value: "45", label: '45"' },
  { value: "60", label: '60"' },
  { value: "other", label: "Other" },
];

const GARMENTS = [
  { value: "kurung_moden", label: "Kurung moden" },
  { value: "kurung_pahang", label: "Kurung Pahang" },
];

export default function CuttingPage() {
  const [garment, setGarment] = useState("kurung_moden");
  const [width, setWidth] = useState<FabricWidth>("45");
  const [motif, setMotif] = useState(false);

  const result = fabricNeeded(width, motif);

  return (
    <div className="mx-auto max-w-3xl px-4 py-5">
      <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">
        Fabric needed
      </h1>
      <div className="tape w-40 mt-2" aria-hidden="true" />
      <p className="text-[13px] font-medium text-muted mt-2">
        How much fabric the customer should bring.
      </p>

      <div className="mt-5">
        <label
          htmlFor="garment"
          className="block text-[13px] font-medium text-muted mb-1.5"
        >
          Garment
        </label>
        <select
          id="garment"
          value={garment}
          onChange={(e) => setGarment(e.target.value)}
          className="h-[52px] w-full rounded-xl border-[1.5px] border-line bg-card px-4 text-base font-medium focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30"
        >
          {GARMENTS.map((g) => (
            <option key={g.value} value={g.value}>
              {g.label}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-5">
        <p className="text-[13px] font-medium text-muted mb-1.5">
          Fabric width
        </p>
        <div className="grid grid-cols-3 gap-3">
          {WIDTH_OPTIONS.map((option) => {
            const selected = width === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setWidth(option.value)}
                aria-pressed={selected}
                className={`h-[52px] rounded-[14px] text-base font-semibold ${
                  selected
                    ? "bg-plum-soft text-plum"
                    : "border border-line-strong bg-card text-ink"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      <label className="mt-5 flex min-h-[52px] items-center gap-3 bg-card border border-line rounded-2xl px-4 py-3">
        <input
          type="checkbox"
          checked={motif}
          onChange={(e) => setMotif(e.target.checked)}
          className="h-6 w-6 accent-[#6B2D5C]"
        />
        <span className="text-base font-medium">Motif to follow</span>
      </label>

      <div className="bg-card border border-line rounded-2xl p-4 mt-5">
        <p className="text-[28px] leading-tight font-extrabold tabular-nums">
          {result.metres === null ? "Ask Mum" : `${result.metres} m`}
        </p>
        <p className="text-[13px] font-medium text-muted mt-1">
          {result.reason}
        </p>
      </div>
    </div>
  );
}
