import { redirect } from "vike/abort";
import { PageContext } from "vike/types";
import { FEATURE_FLAGS } from "@/lib/featureFlags";

// Hiring is disabled for launch — code stays, route is blocked. Flip
// VITE_FEATURE_HIRING to bring it back.
//
// KAN-136: this used to redirect to Dashboard with no explanation at all — the only
// way in here is a stale bookmark/link now that the tile itself is hidden from the
// launcher/sidebar/search (see taskRegistry.ts AppTile.featureFlag), so whoever lands
// here followed an old link and deserves to know why they didn't get where they were
// going, not a silent bounce. `?unavailable=hiring` lets Dashboard show that as a toast.
export const guard = (pageContext: PageContext) => {
  if (!FEATURE_FLAGS.hiring) {
    const { id } = pageContext.routeParams as { id: string };
    throw redirect(`/manage/${id}/owner/dashboard?unavailable=hiring`);
  }
};
