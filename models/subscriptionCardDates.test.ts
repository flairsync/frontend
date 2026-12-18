import { test } from "node:test";
import assert from "node:assert/strict";
import { getCustomerSinceLabel, getRenewsLabel, getCurrentPeriodLabel, getEffectiveEndDateLabel } from "./subscriptionCardDates.ts";

// KAN-125: regression for a yearly subscription whose true original start (e.g. moved by
// a trial or a plan change) differs from the current billing cycle's start. "Customer
// since" must reflect startedAt as-is, and "Renews" must reflect renewsAt as-is — neither
// may be derived from the other, which is exactly the bug that made "Started" jump to
// track the latest renewal on every plan switch.
test("formats customer-since and renews independently for a yearly plan with a mismatched start", () => {
    const startedAt = new Date("2026-06-28T00:00:00Z");
    const renewsAt = new Date("2027-07-12T00:00:00Z");

    const customerSince = getCustomerSinceLabel(startedAt, "en-US");
    const renews = getRenewsLabel(renewsAt, "en-US");

    assert.equal(customerSince, "Jun 28, 2026");
    assert.equal(renews, "Jul 12, 2027");
    assert.notEqual(customerSince, renews);
});

test("getCustomerSinceLabel is unaffected by renewsAt", () => {
    const startedAt = new Date("2026-06-28T00:00:00Z");
    assert.equal(getCustomerSinceLabel(startedAt, "en-US"), "Jun 28, 2026");
});

test("returns null when the date is missing", () => {
    assert.equal(getCustomerSinceLabel(null, "en-US"), null);
    assert.equal(getRenewsLabel(undefined, "en-US"), null);
});

// KAN-125: "Current period" must only show the payment provider's own cycle bounds,
// never a value computed from renewsAt — null unless both bounds are present.
test("getCurrentPeriodLabel formats both bounds when both are present", () => {
    const start = new Date("2026-06-28T00:00:00Z");
    const end = new Date("2027-06-28T00:00:00Z");
    assert.deepEqual(getCurrentPeriodLabel(start, end, "en-US"), {
        start: "Jun 28, 2026",
        end: "Jun 28, 2027",
    });
});

test("getCurrentPeriodLabel returns null when either bound is missing", () => {
    const start = new Date("2026-06-28T00:00:00Z");
    assert.equal(getCurrentPeriodLabel(start, null, "en-US"), null);
    assert.equal(getCurrentPeriodLabel(null, start, "en-US"), null);
    assert.equal(getCurrentPeriodLabel(null, null, "en-US"), null);
});

// KAN-125 (QA round 35): Billing/Current Plan/Overview said "Renews on {date}" even when
// isAutoRenew was false, because every "will this renew" check branched on status
// (=== CANCELED) — a cancel-at-period-end subscription stays ACTIVE right up until the
// period ends, so it fell through. Callers must show this once isAutoRenew is false.
test("getEffectiveEndDateLabel falls back to renewsAt when no cancellation is scheduled (real QA round-35 data: active, isAutoRenew false, endsAt null)", () => {
    const renewsAt = new Date("2027-07-12T09:11:27Z");
    assert.equal(getEffectiveEndDateLabel(null, renewsAt, "en-US"), "Jul 12, 2027");
});

test("getEffectiveEndDateLabel prefers endsAt once a cancellation is actually scheduled", () => {
    const endsAt = new Date("2027-01-01T00:00:00Z");
    const renewsAt = new Date("2027-07-12T00:00:00Z");
    assert.equal(getEffectiveEndDateLabel(endsAt, renewsAt, "en-US"), "Jan 1, 2027");
});

test("getEffectiveEndDateLabel returns null with nothing to derive it from", () => {
    assert.equal(getEffectiveEndDateLabel(null, null, "en-US"), null);
});
