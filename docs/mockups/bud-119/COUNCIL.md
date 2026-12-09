# BUD-119 council: "free" to "Available", plus where the rest is

Ticket: a bank account (CIB 1000) shows "500 free"; the owner wants "Available 500" and where the rest is, e.g. "500 set aside in the CIB pocket".

## Round 1 (four voices)
- UX: "free" reads as a leftover adjective, not a figure. "Available 500" leads with the word the owner uses, and the AR dictionary already says متاح. On the row keep one line (72px rows). Put the "where" in the account sheet legend, which already splits free vs set aside and has room for pocket names.
- Finance accuracy: the figure is `balance.free` = balance - set aside - card hold-back, so "Available" is accurate. The legend's second figure is `balance.held` only; with a card hold-back the two do not sum to the balance (existing behaviour, unchanged). The "where" must come from pockets actually held in this account with a positive balance, never invented.
- i18n/RTL: Arabic order "متاح 500" (word first, matches EN). "set aside in N pockets" needs a real Arabic plural (جيب / جيبين / جيوب / جيبًا) via arPlural. Legend uses dir="auto" and end alignment so Latin pocket names do not flip.
- Scope: copy plus one derived line. No new money logic or component: reuse the legend, `pocketDisplayName`, `useAccountsLtCopy`. Row, provider card, picker get the word change only. One small pure helper (`pocketsHeldIn`) with a unit test. No pocket line on the row (crowds the amount column, duplicates the sheet).

Verdict R1: row/provider card/picker "Available X"; sheet legend "X available" + "Y set aside in <pocket>" (one pocket: its name; several: "in N pockets").

## Round 2 (validating council, tries to reject)
- "Available could be misread as the balance." Rejected: the balance is the larger figure directly above it.
- "Owner said 'the CIB pocket'." Accepted as nuance, not a blocker: the pocket's own name is exact for any pocket and for goal savings; a literal "pocket" word would be wrong for goals.
- "Goals held in the account count as pockets." Accepted: they are savings accounts held there and sum into `held`; the multi case says "N pockets", close to the Set aside list vocabulary.
- "Card hold-back reduces Available with no explanation." Accepted: never explained before; figure is correct. No change.
- "Long pocket name overflows." Mitigated: min-w-0, dir=auto, end aligned, may wrap.
- "Masked mode leaks." Amount is masked via `fmt`; pocket names are not money and already show in the Set aside list.

Final verdict: ship as in R1. UI approved by council per owner rule 2026-12-09; owner device check pending.
