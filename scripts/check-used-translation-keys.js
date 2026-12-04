// KAN-76: scripts/check-i18n-coverage.js only ever diffed en/*.json against the other
// locales — it never checked that a t() call in the actual component code resolves to a
// real key at all. That's exactly how the "raw keys are back" regression kept recurring: a
// key got added at the wrong nesting level (e.g. duplicated under landing_page.footer AND
// top-level footer, or a component kept calling the old path after a refactor moved it) and
// nothing failed, because every locale was equally "complete" relative to en — just at a
// path nothing calls. This walks every t() call in the app's source and checks that each
// one resolves in every locale's locale JSON.
//
// KAN-128 (QA round 17): originally scoped to just the landing page (check-landing-
// translation-keys.js) — that's how a missing aria-label key on the public cart page
// (business_page.order_modal.decrease_quantity_aria etc, outside any of the landing dirs)
// went unnoticed: the one static check that would have caught it didn't cover that
// directory, and the *other* check (e2e/no-raw-i18n-keys.spec.ts) only scans visible
// innerText, which an aria-label attribute never appears in. Widened to the whole app so a
// missing key in an aria-label, a toast, or anywhere else gets caught the same way.
//
// Static calls (t("a.b.c")) are checked exactly. Template-literal calls with interpolation
// (t(`a.b.${item.nameKey}`)) can't be checked leaf-by-leaf without evaluating the component,
// so the static prefix up to the first interpolation is checked instead — still catches the
// bug class this ticket is about (an entire branch nested one level too deep or missing)
// without having to simulate the component's runtime data.
//
// Run: node scripts/check-used-translation-keys.js
// Exits non-zero on failure, so it can gate CI.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const localesDir = path.join(root, "public", "locales");

const LOCALES = ["en", "es-ES", "ca", "fr-FR", "it"];
// i18next's own defaultNS/fallbackNS (see translations/i18n.ts) — used when a file has no
// useTranslation() call of its own (e.g. a child component receiving `t` as a prop).
const DEFAULT_NS = "common";
// Mirrors translations/i18n.ts's `ns` list — kept separate rather than imported since that
// file pulls in i18next/react-i18next init side effects this script shouldn't run.
const ALL_NAMESPACES = [
    "common", "landing", "auth", "feed", "management", "tutorials", "pos",
    "station", "diner", "profile", "jobs", "marketplace", "business", "menu_board",
];

const SOURCE_DIRS = ["components", "pages", "features", "hooks", "lib", "utils"];
const IGNORED_DIR_NAMES = new Set(["node_modules", ".git", "worktrees", "dist", "build"]);

function walk(dir, files = []) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (IGNORED_DIR_NAMES.has(entry.name)) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            walk(full, files);
        } else if (entry.name.endsWith(".tsx") || entry.name.endsWith(".ts")) {
            files.push(full);
        }
    }
    return files;
}

function listSourceFiles() {
    return SOURCE_DIRS
        .map((d) => path.join(root, d))
        .filter((d) => fs.existsSync(d))
        .flatMap((d) => walk(d));
}

const nsCache = {};
function loadNamespace(locale, ns) {
    const cacheKey = `${locale}/${ns}`;
    if (!(cacheKey in nsCache)) {
        const p = path.join(localesDir, locale, `${ns}.json`);
        nsCache[cacheKey] = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf-8")) : null;
    }
    return nsCache[cacheKey];
}

// For a dynamic call like t(`view_${status}`), the static prefix is only part of the final
// dotted segment, not a full path of its own ("view_week"/"view_day" are real keys; "view_"
// is not a path that nested traversal would ever find). Flattens every leaf into a dotted
// string and checks by startsWith instead of walking the object.
const flatCache = {};
function flattenToStrings(obj, prefix = "") {
    const out = [];
    for (const [k, v] of Object.entries(obj ?? {})) {
        const full = prefix ? `${prefix}.${k}` : k;
        if (v !== null && typeof v === "object" && !Array.isArray(v)) {
            out.push(...flattenToStrings(v, full));
        } else {
            out.push(full);
        }
    }
    return out;
}
function hasKeyWithPrefix(locale, ns, prefix) {
    const cacheKey = `${locale}/${ns}`;
    if (!(cacheKey in flatCache)) {
        const data = loadNamespace(locale, ns);
        flatCache[cacheKey] = data ? flattenToStrings(data) : null;
    }
    const flat = flatCache[cacheKey];
    return flat !== null && flat.some((k) => k.startsWith(prefix));
}

function getByPath(obj, keyPath) {
    if (!keyPath) return obj;
    let cur = obj;
    const segments = keyPath.split(".");
    for (let i = 0; i < segments.length; i++) {
        if (cur == null || typeof cur !== "object") return undefined;
        const seg = segments[i];
        const isLast = i === segments.length - 1;
        if (seg in cur) {
            cur = cur[seg];
            continue;
        }
        // Array-style literal keys, e.g. "solutions[0]" stored as its own flat key rather
        // than nested under "solutions" — matches when the template's static prefix ends
        // right before the index interpolation (the "[" never got closed).
        if (isLast || !isLast) {
            const bracketKey = Object.keys(cur).find((k) => k.startsWith(`${seg}[`));
            if (bracketKey) {
                cur = cur[bracketKey];
                continue;
            }
        }
        // i18next pluralization: a key requested as "foo" is actually stored as
        // "foo_one"/"foo_other" (and possibly "foo_zero"/etc.) and resolved at runtime by
        // passing a `count` option — the bare key is never a real key in the JSON.
        if (isLast) {
            const pluralKey = Object.keys(cur).find((k) => k === `${seg}_one` || k === `${seg}_other`);
            if (pluralKey) return cur[pluralKey];
        }
        return undefined;
    }
    return cur;
}

// Pulls the namespace(s) a file's useTranslation() call binds, so "t(...)" calls without an
// explicit "ns:" prefix resolve against the right file(s) — useTranslation(["ns1", "ns2"])
// is valid and i18next tries each in order. A file with no useTranslation() call of its own
// (e.g. `t` passed down as a prop, type TFn, into a child component — components/learn/* do
// this) falls back to every namespace rather than just DEFAULT_NS: this script can't trace
// that call chain statically, so being permissive here avoids false positives at the cost
// of not catching a key used in the wrong namespace specifically (still catches it being
// missing from every namespace, which is the bug this check exists for).
function getDefaultNamespaces(source) {
    const match = source.match(/useTranslation\(\s*(\[[^\]]*\]|["'][^"']*["'])?/);
    if (!match || !match[1]) return null; // null = no local hook call, try every namespace
    const found = [...match[1].matchAll(/["']([^"']+)["']/g)].map((m) => m[1]);
    return found.length > 0 ? found : null;
}

function extractTCalls(source) {
    const calls = [];
    // t("...") / t('...') — fully static key.
    const staticRe = /\bt\(\s*["']([^"']+)["']/g;
    let m;
    while ((m = staticRe.exec(source))) calls.push({ raw: m[1], dynamic: false });

    // t(`...${...}`...) — template literal with interpolation; keep the static prefix only.
    const templateRe = /\bt\(\s*`([^`]*)`/g;
    while ((m = templateRe.exec(source))) {
        const literal = m[1];
        if (!literal.includes("${")) continue; // handled by nothing special; cmdk etc. not our concern
        const prefix = literal.split("${")[0].replace(/\[$/, "").replace(/\.$/, "");
        if (prefix) calls.push({ raw: prefix, dynamic: true });
    }
    return calls;
}

function resolveNsAndKey(raw, defaultNamespaces) {
    const colonIndex = raw.indexOf(":");
    if (colonIndex > 0 && !raw.slice(0, colonIndex).includes(".")) {
        return { namespaces: [raw.slice(0, colonIndex)], key: raw.slice(colonIndex + 1) };
    }
    return { namespaces: defaultNamespaces, key: raw };
}

const files = listSourceFiles();
const failures = [];

for (const file of files) {
    const source = fs.readFileSync(file, "utf-8");
    // Only files that actually use react-i18next's `t` somehow — either their own
    // useTranslation() call, or receiving `t` as a prop typed TFn (components/learn/* does
    // this). Everything else is skipped so an unrelated same-named `t(...)` call elsewhere
    // in the app (there is no such usage checked at the time of writing, but nothing rules
    // one out in future code) can't produce a false failure here.
    if (!source.includes("useTranslation") && !source.includes("TFn")) continue;
    const fileNamespaces = getDefaultNamespaces(source);
    const calls = extractTCalls(source);
    const relFile = path.relative(root, file);

    for (const { raw, dynamic } of calls) {
        const { namespaces, key } = resolveNsAndKey(raw, fileNamespaces);
        // namespaces is null when the file has no useTranslation() of its own (t came in as
        // a prop) — try every namespace rather than guessing wrong. Otherwise try the
        // file's own namespace(s) plus DEFAULT_NS, same order i18next itself resolves in.
        const candidateNamespaces = namespaces
            ? [...new Set([...namespaces, DEFAULT_NS])]
            : ALL_NAMESPACES;

        for (const locale of LOCALES) {
            const resolved = candidateNamespaces.some((ns) => {
                if (dynamic && hasKeyWithPrefix(locale, ns, key)) return true;
                const nsData = loadNamespace(locale, ns);
                return nsData !== null && getByPath(nsData, key) !== undefined;
            });
            if (!resolved) {
                failures.push(
                    `${relFile}: t("${raw}")${dynamic ? " [checked static prefix only]" : ""} does not resolve in ${locale}/{${candidateNamespaces.join(",")}}.json`,
                );
            }
        }
    }
}

if (failures.length > 0) {
    console.error(`Used-translation-key check failed: ${failures.length} unresolved key(s)\n`);
    console.error(failures.join("\n"));
    process.exit(1);
} else {
    console.log(`Used-translation-key check passed: every t() call resolved in ${LOCALES.join(", ")}`);
}
