# Ukur design rules: the Atelier look

Read this before building or changing any page. Ukur is used by one tailor, on her
phone, often with one hand and fabric in the other. The look is a tailor's bench:
linen-white ground, deep plum for the one thing to tap, tape-measure yellow for
what matters today. Preview: the "Ukur new look" design canvas (ask Zapan for the link). To restyle the existing pages, use the UI pass prompt Zapan has.

## Tokens (in `src/app/globals.css`; the redesign branch adds them)

```css
@theme inline {
  --color-linen: #FBFAF8;      /* page ground */
  --color-card: #FFFFFF;       /* cards, header, bottom nav */
  --color-line: #E9E4EE;       /* borders, dividers */
  --color-line-strong: #D9D0E0;/* outline buttons */
  --color-ink: #241A2E;        /* all text */
  --color-muted: #6B6275;      /* secondary text, labels */
  --color-plum: #6B2D5C;       /* main button, active tab, links */
  --color-plum-dark: #56224A;  /* hover/pressed */
  --color-plum-soft: #F4E8F0;  /* selected chip, active tab ground */
  --color-tape: #F5C842;       /* tape strip only, never text */
  --color-tape-soft: #FFF6D6;  /* today highlight */
  --color-rush: #B42318;    --color-rush-soft: #FDECEA;
  --color-late: #B54708;    --color-late-soft: #FEF3E2;
  --color-ok: #1F7A4D;      --color-ok-soft: #E7F5EE;
  --color-whatsapp: #16A34A;   /* WhatsApp buttons only */
  --font-sans: var(--font-jakarta);
}
```

Font: **Plus Jakarta Sans** (400, 500, 600, 700, 800) via `next/font/google` in
`src/app/layout.tsx`, exposed as `--font-jakarta`. No other fonts or colours.

## Components (copy these classes)

| Thing | Classes |
|---|---|
| Page | `bg-linen text-ink min-h-dvh`; container `mx-auto max-w-3xl px-4 py-5` |
| Page title | `text-[28px] leading-tight font-extrabold tracking-tight`, a `tape` strip under it (`w-40`) |
| Section title | `text-lg font-bold` |
| Label / secondary | `text-[13px] font-medium text-muted` |
| Card / list | `bg-card border border-line rounded-2xl`, rows `px-4 py-3.5`, `divide-y divide-line` |
| Main button (one per screen, bottom, full width) | `h-[52px] w-full rounded-[14px] bg-plum text-white text-base font-semibold hover:bg-plum-dark disabled:opacity-50` |
| Outline pill | `h-11 px-4 rounded-full border border-line-strong bg-card text-ink text-sm font-semibold` |
| Choice chip (selected) | `h-11 px-4 rounded-full bg-plum-soft text-plum text-sm font-semibold` |
| WhatsApp | `h-11 px-4 rounded-full bg-whatsapp text-white text-sm font-semibold` |
| Badge | `px-2 py-0.5 rounded-full text-xs font-semibold` + `bg-rush-soft text-rush` (Rush) · `bg-late-soft text-late` (Overdue) · `bg-ok-soft text-ok` (Ready, Paid) · `bg-plum-soft text-muted` (stage) |
| Input | `h-[52px] w-full rounded-xl border-[1.5px] border-line px-4 text-lg font-medium focus:border-plum outline-none focus-visible:ring-2 focus-visible:ring-plum/30`; error: `border-rush` + `text-[13px] text-rush` under it |
| Stat tile | `rounded-2xl p-3` with `bg-tape-soft` (today's number) or `bg-card border border-line`; number `text-[22px] font-extrabold tabular-nums` |
| Header | `h-14 bg-card border-b border-line`, "Ukur" in `font-extrabold text-plum` |
| Bottom nav | `bg-card border-t border-line shadow-[0_-4px_16px_rgba(36,26,46,0.06)]`; active tab `bg-plum-soft text-plum font-bold rounded-xl`, others `text-muted` |

The tape strip (the only decoration; under page titles and on the measurement form):

```css
.tape{height:12px;border-radius:3px;background:#F5C842;
  background-image:repeating-linear-gradient(90deg,#241A2E 0 1px,transparent 1px 8px),
    repeating-linear-gradient(90deg,#241A2E 0 1px,transparent 1px 40px);
  background-size:100% 4px,100% 8px;background-repeat:no-repeat}
```

Shape: cards 16 px corners, inputs 12, main button 14, pills full. No shadows except
the bottom nav. Always light: no `dark:` classes.

## Phone rules (must)

- Tap targets at least 44 px tall; main button 52 px.
- Inputs `text-base` or bigger, or the iPhone zooms in.
- Measurements: `type="text" inputMode="decimal"`, show `in` after the field, accept what she types, check after, error under the field.
- Check every page at 375 px wide. No sideways scrolling. Long names `truncate` with `min-w-0` on the flex child.
- Leave room for the bottom nav (`pb-24`) and the iPhone home bar (`pb-[env(safe-area-inset-bottom)]` on the nav).
- Never disable zoom.

## Behaviour (must)

- One main action per screen, full width at the bottom.
- Empty states say what to do next ("No orders yet. Tap New order.").
- Buttons keep their label and show "Saving…" while saving.
- Deleting asks first or offers Undo.
- Navigation uses `<Link>`, never `<div onClick>`.
- Status is never colour only: badges always have words.
- Dates d/m/y via `fmtDate()` from `src/lib/dates.ts` (e.g. 7/12/2026); days left via `daysLeftLabel()` with words, not colour only; money `RM 80.00`; numbers `tabular-nums`; inches with quarters (`36.75`).
- Icon-only buttons get an `aria-label`.

## Words

- Short, simple English or Malay. Her words: kain, ukuran, fitting, deposit, siap.
- Say what happened and what's next: "Saved. Send the invoice on WhatsApp?"
- Only made-up customers in demo data and screenshots.

## Checking a page

Before you post your branch, ask ILMUcode: *"Check `src/app/<your-page>` against
DESIGN.md and list anything that breaks it as file:line."* Then open it on your own
phone.

Rules adapted from Vercel's
[Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines) (MIT).
