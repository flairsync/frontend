// KAN-142: this route never overrode the root default ("FlairSync", set in
// pages/+config.ts), so every browser tab on the Notifications Hub was indistinguishable
// from any other. Mirrors pages/manage/(global)/billing/+title.js.
export function title() {
  return "Notifications – FlairSync";
}
