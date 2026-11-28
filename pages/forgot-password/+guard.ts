import { redirect } from "vike/abort";
import type { PageContext } from "vike/types";

export const guard = (pageContext: PageContext) => {
  const { user } = pageContext;
  if (user) {
    if (!user.verified) {
      throw redirect("/verify");
    }
    throw redirect("/feed");
  }
};
