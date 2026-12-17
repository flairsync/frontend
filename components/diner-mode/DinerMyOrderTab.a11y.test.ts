import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// KAN-141: the decrease/increase/remove buttons in "Items to add" were plain <button>s
// whose only child was a lucide icon — no visible text, no aria-label, so a screen
// reader had nothing to announce. There's no DOM renderer wired into this project's
// `node --test` setup, so this guards the source directly: every <button> whose body is
// a single self-closing element (i.e. icon-only, no text/`t()` children) must carry an
// aria-label. A button with any other visible content is left alone — it already has an
// accessible name from its text.
const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(__dirname, "DinerMyOrderTab.tsx"), "utf8");

// Finds the `>` that actually closes a JSX opening tag, skipping any `>` that appears
// inside a `{...}` expression (e.g. an inline arrow function's `() => {}`) or a string.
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
    const openTagRe = /<button\b/g;
    let openMatch: RegExpExecArray | null;
    while ((openMatch = openTagRe.exec(src)) !== null) {
        const tagEnd = findOpeningTagEnd(src, openTagRe.lastIndex);
        if (tagEnd === -1) continue;
        const attrs = src.slice(openTagRe.lastIndex, tagEnd);
        const closeIdx = src.indexOf("</button>", tagEnd);
        if (closeIdx === -1) continue;
        const body = src.slice(tagEnd + 1, closeIdx);
        const isIconOnly = /^\s*<[A-Za-z][\w.]*\b[^>]*\/>\s*$/.test(body);
        if (isIconOnly && !/aria-label=/.test(attrs)) {
            offenders.push(src.slice(openMatch.index, closeIdx + "</button>".length));
        }
        openTagRe.lastIndex = closeIdx;
    }
    return offenders;
}

test("every icon-only button has an aria-label", () => {
    const offenders = findIconOnlyButtonsWithoutAriaLabel(source);
    assert.deepEqual(offenders, []);
});

test("the quantity/remove buttons are still recognized as icon-only (sanity check for the heuristic)", () => {
    const sample = `
        <button onClick={() => {}} aria-label="Decrease quantity of Fries">
            <Minus className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => {}}>
            <Plus className="w-3.5 h-3.5" />
        </button>
    `;
    const offenders = findIconOnlyButtonsWithoutAriaLabel(sample);
    assert.equal(offenders.length, 1);
    assert.match(offenders[0], /Plus/);
});
