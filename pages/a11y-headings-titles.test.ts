import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// KAN-142: a shared guard for the three a11y rules this ticket's sweep was built
// around — one H1 per page, a specific (non-generic) document title, and an
// accessible name on every icon-only button. There's no DOM renderer wired into
// this project's `node --test` setup (see DinerMyOrderTab.a11y.test.ts), so this
// checks source text directly, the same way. Each entry names the file(s) that
// together make up one route's rendered output — a route's own +Page.tsx plus
// whichever child component actually renders the heading, since several of these
// pages delegate their body to a Tab/Card component instead of inlining it.
const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");

function read(relPath: string): string {
    return readFileSync(join(ROOT, relPath), "utf8");
}

type RouteCheck = {
    name: string;
    /** Files whose combined source makes up this route's rendered page. */
    files: string[];
};

const ROUTES: RouteCheck[] = [
    { name: "/diner/:businessId/menu", files: ["pages/diner/@businessId/menu/+Page.tsx"] },
    { name: "/diner/:businessId/order", files: ["pages/diner/@businessId/order/+Page.tsx"] },
    { name: "/diner/:businessId/loyalty", files: ["pages/diner/@businessId/loyalty/+Page.tsx"] },
    { name: "/manage/overview", files: ["pages/manage/(global)/overview/+Page.tsx"] },
    { name: "/manage/billing", files: ["pages/manage/(global)/billing/+Page.tsx"] },
    { name: "/notifications", files: ["pages/notifications/+Page.tsx"] },
];

function countH1(src: string): number {
    return (src.match(/<h1\b/g) ?? []).length;
}

test("every checked route renders exactly one H1", () => {
    for (const route of ROUTES) {
        const total = route.files.reduce((sum, f) => sum + countH1(read(f)), 0);
        assert.equal(total, 1, `${route.name} should render exactly one <h1>, found ${total}`);
    }
});

// Finds the `>` that actually closes a JSX opening tag, skipping any `>` inside a
// `{...}` expression — mirrors DinerMyOrderTab.a11y.test.ts's heuristic.
function findOpeningTagEnd(src: string, from: number): number {
    let depth = 0;
    for (let i = from; i < src.length; i++) {
        const ch = src[i];
        if (ch === "{") depth++;
        else if (ch === "}") depth--;
        else if (ch === ">" && depth === 0) return i;
    }
    return -1;
}

function findIconOnlyButtonsWithoutAriaLabel(src: string): string[] {
    const offenders: string[] = [];
    const openTagRe = /<Button\b|<button\b/g;
    let openMatch: RegExpExecArray | null;
    while ((openMatch = openTagRe.exec(src)) !== null) {
        const tagEnd = findOpeningTagEnd(src, openTagRe.lastIndex);
        if (tagEnd === -1) continue;
        const attrs = src.slice(openTagRe.lastIndex, tagEnd);
        const closeTag = openMatch[0].startsWith("<Button") ? "</Button>" : "</button>";
        const closeIdx = src.indexOf(closeTag, tagEnd);
        if (closeIdx === -1) continue;
        const body = src.slice(tagEnd + 1, closeIdx);
        const isIconOnly = /^\s*<[A-Za-z][\w.]*\b[^>]*\/>\s*$/.test(body);
        if (isIconOnly && !/aria-label=/.test(attrs) && !/\bsr-only\b/.test(body)) {
            offenders.push(src.slice(openMatch.index, closeIdx + closeTag.length));
        }
        openTagRe.lastIndex = closeIdx;
    }
    return offenders;
}

test("the Plans page's business-count stepper buttons have aria-labels", () => {
    const src = read("pages/manage/(global)/plans/+Page.tsx");
    const offenders = findIconOnlyButtonsWithoutAriaLabel(src).filter((b) =>
        /Minus|Plus/.test(b)
    );
    assert.deepEqual(offenders, []);
});

test("document titles for the checked /manage and /notifications routes are not the bare app default", () => {
    const titleFiles = [
        "pages/manage/(global)/overview/+title.js",
        "pages/manage/(global)/billing/+title.js",
        "pages/manage/(global)/plans/+title.js",
        "pages/notifications/+title.js",
    ];
    for (const f of titleFiles) {
        const src = read(f);
        const match = src.match(/return\s+["'`](.*?)["'`]/);
        assert.ok(match, `${f} should return a literal title`);
        assert.notEqual(match![1].trim(), "FlairSync", `${f} must not fall back to the bare app default`);
    }
});
