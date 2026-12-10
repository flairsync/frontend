import { redirect } from "vike/abort";
import { PageContext } from "vike/types";
import { FEATURE_FLAGS } from "@/lib/featureFlags";

// Marketplace is disabled for launch — code stays, route is blocked. Flip
// VITE_FEATURE_MARKETPLACE to bring it back.
//
// KAN-136: see jobs/+guard.ts for why this now carries ?unavailable=marketplace
// instead of bouncing silently.
export const guard = (pageContext: PageContext) => {
  if (!FEATURE_FLAGS.marketplace) {
    const { id } = pageContext.routeParams as { id: string };
    throw redirect(`/manage/${id}/owner/dashboard?unavailable=marketplace`);
  }
};
