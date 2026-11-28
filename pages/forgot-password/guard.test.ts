import { test } from "node:test";
import assert from "node:assert/strict";
import { guard } from "./+guard.ts";

// KAN-81: an unverified, signed-in user opening /forgot-password used to be sent to /feed
// instead of /verify, same bug as /signup and /login.
function redirectTargetOf(fn: () => void): string {
    try {
        fn();
    } catch (e: any) {
        const target = e?._pageContextAbort?._urlRedirect?.url;
        assert.ok(target, `expected a vike redirect, got: ${JSON.stringify(e)}`);
        return target;
    }
    throw new Error("expected guard() to throw a redirect");
}

function pageContext(user: any) {
    return { user } as any;
}

test("sends an unverified signed-in user to /verify, not the feed", () => {
    const target = redirectTargetOf(() => guard(pageContext({ id: "u1", verified: false })));
    assert.equal(target, "/verify");
});

test("sends a verified signed-in user to the feed", () => {
    const target = redirectTargetOf(() => guard(pageContext({ id: "u1", verified: true })));
    assert.equal(target, "/feed");
});

test("does nothing for a signed-out visitor (lets them see the forgot-password page)", () => {
    assert.doesNotThrow(() => guard(pageContext(null)));
});
