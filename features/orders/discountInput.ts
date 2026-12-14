// KAN discount bug: typing "-2" into the order-details discount field used
// to be silently dropped by the input's onChange filter, leaving the field's
// state at its empty initial value. Save then fell back to
// `parseFloat("") || 0`, i.e. 0 — so an invalid negative entry silently
// removed the discount instead of being rejected with an inline error.
//
// This parses the raw text box value without ever silently discarding what
// the user typed: empty or exactly "0" is the explicit "remove the
// discount" value, a negative or non-numeric value is `invalid` (and should
// block Save with a visible error), and anything else is a valid amount.
//
// Plain function so it can be unit-tested directly, mirroring
// businessesScalingNote.ts / billingDiscount.ts.
export function parseDiscountInput(raw: string): { amount: number; invalid: boolean } {
    const trimmed = raw.trim();
    if (trimmed === '') return { amount: 0, invalid: false };
    const parsed = parseFloat(trimmed);
    if (Number.isNaN(parsed) || parsed < 0) return { amount: 0, invalid: true };
    return { amount: parsed, invalid: false };
}
