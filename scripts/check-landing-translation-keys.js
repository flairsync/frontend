// KAN-76: scripts/check-i18n-coverage.js only ever diffed en/*.json against the other
// locales — it never checked that a t() call in the actual component code resolves to a
// real key at all. That's exactly how the "raw keys are back" regression kept recurring: a
// key got added at the wrong nesting level (e.g. duplicated under landing_page.footer AND
// top-level footer, or a component kept calling the old path after a refactor moved it) and
// nothing failed, because every locale was equally "complete" relative to en — just at a
// path nothing calls. This walks the landing page's own source files, extracts every t()
// call, and checks that each one resolves in every locale's locale JSON.
//
// Static calls (t("a.b.c")) are checked exactly. Template-literal calls with interpolation
// (t(`a.b.${item.nameKey}`)) can't be checked leaf-by-leaf without evaluating the component,
// so the static prefix up to the first interpolation is checked instead — still catches the
// bug class this ticket is about (an entire branch nested one level too deep or missing)
// without having to simulate the component's runtime data.
//
// Run: node scripts/check-landing-translation-keys.js
// Exits non-zero on failure, so it can gate CI.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const localesDir = path.join(root, "public", "locales");

const LOCALES = ["en", "es-ES", "ca", "fr-FR", "it"];
const DEFAULT_NS = "landing";

const SOURCE_DIRS = [
    "components/landing",
    "pages/about",
    "pages/support",
    "pages/terms",
    "pages/privacy",
    "pages/gdpr",
    "pages/index",
];

function listSourceFiles() {
    const files = [];
    for (const dir of SOURCE_DIRS) {
        const abs = path.join(root, dir);
        if (!fs.existsSync(abs)) continue;
        for (const entry of fs.readdirSync(abs)) {
            if (entry.endsWith(".tsx") || entry.endsWith(".ts")) {
                files.push(path.join(abs, entry));
            }
        }
    }
    return files;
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
// explicit "ns:" prefix resolve against the right file. Defaults to "landing" — every file
// under the dirs above uses it (checked 2026-11-30), but falls back gracefully if that
// changes rather than silently checking the wrong namespace.
function getDefaultNamespace(source) {
    const match = source.match(/useTranslation\(\s*(\[[^\]]*\]|["'][^"']*["'])?/);
    if (!match || !match[1]) return DEFAULT_NS;
    const first = match[1].match(/["']([^"']+)["']/);
    return first ? first[1] : DEFAULT_NS;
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

function resolveNsAndKey(raw, defaultNs) {
    const colonIndex = raw.indexOf(":");
    if (colonIndex > 0 && !raw.slice(0, colonIndex).includes(".")) {
        return { ns: raw.slice(0, colonIndex), key: raw.slice(colonIndex + 1) };
    }
    return { ns: defaultNs, key: raw };
}

const files = listSourceFiles();
const failures = [];

for (const file of files) {
    const source = fs.readFileSync(file, "utf-8");
    if (!source.includes("useTranslation")) continue;
    const defaultNs = getDefaultNamespace(source);
    const calls = extractTCalls(source);
    const relFile = path.relative(root, file);

    for (const { raw, dynamic } of calls) {
        const { ns, key } = resolveNsAndKey(raw, defaultNs);
        for (const locale of LOCALES) {
            const nsData = loadNamespace(locale, ns);
            if (nsData === null) {
                failures.push(`${relFile}: t("${raw}") — namespace '${ns}' has no ${locale}/${ns}.json`);
                continue;
            }
            const value = getByPath(nsData, key);
            if (value === undefined) {
                failures.push(
                    `${relFile}: t("${raw}")${dynamic ? " [checked static prefix only]" : ""} does not resolve in ${locale}/${ns}.json`,
                );
            }
        }
    }
}

if (failures.length > 0) {
    console.error(`Landing-page translation key check failed: ${failures.length} unresolved key(s)\n`);
    console.error(failures.join("\n"));
    process.exit(1);
} else {
    console.log(`Landing-page translation key check passed: every t() call resolved in ${LOCALES.join(", ")}`);
}
