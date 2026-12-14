// KAN dashboard-search bug: the launcher's placeholder suggests multi-word
// queries ("add staff", "prices"), but the search did a single
// contiguous-substring match of the *whole* query against the tile's
// joined label/description/synonyms text. "staff" matched (it's a literal
// synonym), but "add staff" never would, since no tile's text contains that
// exact phrase. This splits the query into words and requires each one to
// appear somewhere in the tile's text (logical AND), case- and
// accent-insensitive, so word order and extra words no longer matter.
//
// Plain functions (not inlined in AppLauncher.tsx) so they can be unit-tested
// directly without rendering the component.
export function normalizeSearchText(text: string): string {
    return text
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase();
}

export function tileMatchesQuery(haystack: string, query: string): boolean {
    const words = normalizeSearchText(query).trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return true;
    const normalizedHaystack = normalizeSearchText(haystack);
    return words.every((word) => normalizedHaystack.includes(word));
}
