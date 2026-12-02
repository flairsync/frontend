// KAN-122: this group's default title ("Manage your businesses", set in
// pages/manage/(global)/+config.js) was never overridden here, so this page's tab was
// indistinguishable from every other page in the group, including Plans.
export function title() {
  return "Billing";
}
