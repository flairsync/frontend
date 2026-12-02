export default {
  // KAN-122: was just "FlairSync" — identical to the global fallback title (and to
  // og:site_name), so this landing page's tab couldn't be told apart from any page that
  // never set its own title.
  title: "FlairSync | Restaurant & Café Management",
  // Static marketing page — no user-specific data, so build it once instead
  // of paying SSR cost on every request. https://vike.dev/prerender
  prerender: true,
};
