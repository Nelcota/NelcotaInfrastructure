import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/$")({
  server: {
    handlers: {
      GET: ({ request, context }) => context.authenticate(request),
      POST: ({ request, context }) => context.authenticate(request),
    },
  },
});
