import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/$")({
  server: {
    handlers: {
      GET: ({ request, context }) => context.identity.handle(request, context.address),
      POST: ({ request, context }) => context.identity.handle(request, context.address),
    },
  },
});
