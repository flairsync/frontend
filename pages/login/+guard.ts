import { render, redirect } from "vike/abort";
import type { PageContext } from "vike/types";

export const guard = (pageContext: PageContext) => {
  const { user, urlParsed } = pageContext;


  if (user) {
    if (!user.verified) {
      throw redirect("/verify");
    } else if (urlParsed.search["origin"]) {
      throw redirect(urlParsed.search["origin"]);
    } else {
      // Render the error page and show message to the user
      throw redirect("/feed");
    }
  }
};
