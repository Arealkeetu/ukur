# Ukur design rules

Read this before building or changing any page. Ukur is used by one tailor, on her
phone, often with one hand and fabric in the other. Every page should look like
`/today` and `/customers`: white, plain, big text, one main action.

## The look (copy what's already there)

| Thing | Classes to use |
|---|---|
| Page container | `mx-auto max-w-3xl px-4 py-6` |
| Page title | `text-2xl font-semibold mb-4` |
| List / card | `divide-y divide-neutral-200 rounded-lg border border-neutral-200 bg-white`, rows `px-4 py-3` |
| Main button (one per screen) | `w-full rounded-md bg-neutral-900 text-white py-3 text-base font-medium disabled:opacity-50` |
| Small button | `rounded-full bg-neutral-900 text-white px-4 py-2 text-sm font-medium hover:bg-neutral-700` |
| Outline button | `rounded-full border border-neutral-300 px-3 py-1.5 text-sm font-medium hover:bg-neutral-100` |
| WhatsApp button | `rounded-full bg-green-600 text-white px-4 py-2 text-sm font-medium` (green is only for WhatsApp) |
| Secondary text | `text-sm text-neutral-500` |
| Warning box | `text-sm text-amber-900 bg-amber-50 border border-amber-300 rounded-lg p-4` |
| Error text | `text-sm text-red-600` |
| Badge (rush, overdue) | `rounded-full bg-red-100 text-red-700 text-xs px-2 py-0.5` |

- Always light. Don't add `dark:` classes (dark mode made text unreadable on phones).
- Neutral greys plus the colours above. Don't bring in a new colour, font or UI library.

## Phone rules (must)

- **Tap targets at least 44 px tall.** If something looks tappable, it is tappable.
- **Inputs use `text-base` (16 px) or bigger**, or the iPhone zooms in when she taps them.
- **Measurements:** `type="text" inputMode="decimal"` so she gets the number pad and can type `36.75`. Accept what she types, check it after, show the error next to the field.
- **Check every page at 375 px wide** before you push. No sideways scrolling.
- The bottom nav is sticky: leave room so it never covers the last row or a button (`pb-24` on long pages).
- Long names wrap or truncate: `min-w-0` on flex children, `truncate` on the text.
- Never disable zoom.

## Behaviour (must)

- **One main action per screen**, at the bottom, full width.
- **Empty states:** a page with no data says what to do next ("No orders yet. Tap New order.").
- **Loading:** button keeps its label, shows "Saving…", and is disabled only once the request starts.
- **Deleting anything asks first** ("Delete this order?") or offers Undo.
- **Navigation uses `<Link>`**, never `<div onClick>`.
- **Status is never colour only:** a red badge also says "Rush" or "Overdue".
- **Dates and money:** `Intl.DateTimeFormat("en-MY", …)` and `RM 80.00`; numbers in tables use `tabular-nums`.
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
