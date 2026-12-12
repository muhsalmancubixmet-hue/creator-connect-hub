import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Create Account — Influencers.com Business" },
      {
        name: "description",
        content: "Create your brand account in the Influencers.com Business Suite.",
      },
    ],
  }),
  component: () => <Navigate to="/login" search={{ mode: "signup" }} replace />,
});
