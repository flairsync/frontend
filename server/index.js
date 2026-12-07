// server/index.js

import { Hono } from "hono";
import { apply } from "vike-server/hono";
import { serve } from "vike-server/hono/serve";
import { getCookie, getSignedCookie } from "hono/cookie"; // 👈 You need this to read cookies
function startServer() {
  const app = new Hono();

  app.use("*", async (c, next) => {
    const userCookie = getCookie(c, "user"); // 👈 Your HttpOnly cookie name
    const tfaCookie = getCookie(c, "tfa");
    const sessionId = getCookie(c, "sid");
    // Which management shell to render (Easy View vs Full View). Read here so
    // the very first SSR paint already has it — reading it client-side instead
    // would flash the wrong shell on every manage page load.
    const uiModeCookie = getCookie(c, "fs_ui_mode");
    // P1-6 (QA, 2026-11-18): <html lang> was always "en" on first paint since the i18n
    // instance (translations/i18n.ts) defaults to "en" on the server — read here so
    // vike-react's `lang` config (pages/+config.ts) can set the real attribute from the
    // very first SSR response instead of only correcting it after client hydration.
    const langCookie = getCookie(c, "fs_lang");

    let user = null;
    let tfa = null;

    let session = {
      id: sessionId,
    };
    if (userCookie) {
      const clean = userCookie.replace(/^j:/, ""); // remove the leading 'J:'

      // A stale/oversized/malformed cookie (e.g. left over across a deploy that
      // changed the cookie's shape) must never crash this middleware — it runs on
      // every request, so an uncaught throw here previously meant every request
      // failed until the user manually cleared cookies. Treat it as signed-out
      // instead; the next successful login overwrites the cookie with a fresh one.
      try {
        user = JSON.parse(clean);
      } catch {
        user = null;
      }
    }
    if (tfaCookie) {
      tfa = tfaCookie;
    }

    c.set("user", user);
    c.set("tfa", tfa);
    c.set("session", session);
    c.set(
      "uiMode",
      uiModeCookie === "simple" || uiModeCookie === "advanced" ? uiModeCookie : null
    );
    c.set("langCookie", langCookie ?? null);
    await next();

    // SSR HTML embeds the requesting user's pageContext — never let the browser
    // or Cloudflare cache it. Static assets (hashed filenames) are left alone.
    if (c.res.headers.get("content-type")?.includes("text/html")) {
      c.res.headers.set("Cache-Control", "private, no-store");
    } else if (c.req.path.startsWith("/locales/")) {
      // KAN-135: /locales/<lng>/<ns>.json isn't a hashed filename, so unlike the
      // rest of /public it can't be cached long-term — a deploy overwrites the
      // same URL with different content. It was being served with no
      // Cache-Control at all, so browsers applied heuristic caching and kept
      // reusing an old copy indefinitely. no-cache forces revalidation on every
      // request (a 304 when unchanged, a fresh body when the deploy changed
      // it) instead of trusting a locally-guessed freshness lifetime.
      c.res.headers.set("Cache-Control", "no-cache");
    }
  });

  app.get("/health", (c) => c.json({ status: "ok" }));

  apply(app);

  return serve(app, {});
}

export default startServer();
