// KAN-122: see ../+title.js — same group-default-title bug. Kept generic (rather than the
// org's own name) since the page's data isn't available synchronously here; see
// pages/manage/@id/owner/+title.js for why that's intentionally avoided.
export function title() {
  return "Organization";
}
