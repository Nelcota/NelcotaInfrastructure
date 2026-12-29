import { createRouter } from "@tanstack/react-router";
import { getGlobalStartContext } from "@tanstack/react-start";

import { routeTree } from "../../.tanstack/routeTree.gen";

export function getRouter() {
  const context = getGlobalStartContext();

  return createRouter({ routeTree, ssr: context === undefined ? {} : { nonce: context.nonce } });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
    server: {
      requestContext: {
        nonce: string;
        authenticate: (request: Request) => Promise<Response>;
      };
    };
  }
}
