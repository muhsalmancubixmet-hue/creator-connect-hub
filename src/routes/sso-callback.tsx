import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlertCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { apiClient } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/sso-callback")({
  head: () => ({
    meta: [
      { title: "Signing In — Influencers.com Business" },
      {
        name: "description",
        content: "Completing single sign-on into the Influencers.com Business Suite.",
      },
    ],
  }),
  validateSearch: (search: Record<string, unknown>): { code?: string | undefined } => ({
    code: typeof search["code"] === "string" ? search["code"] : undefined,
  }),
  component: BusinessSSOCallbackPage,
});

function BusinessSSOCallbackPage() {
  const { code } = Route.useSearch();
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const exchange = async () => {
      if (!code) {
        if (active) setError("Missing single-use sign-in code.");
        return;
      }
      setError(null);
      try {
        const { data } = await apiClient.post<{
          access: string;
          refresh: string;
          next_path: string;
          user: {
            id: string;
            email: string;
            role: string;
            display_name: string;
          };
        }>("/auth/sso/exchange/", {
          code,
          target_portal: "business",
        });
        if (!active) return;
        localStorage.setItem("business_access_token", data.access);
        localStorage.setItem("business_refresh_token", data.refresh);
        await refreshProfile();
        toast.success(`Signed in as ${data.user.display_name || data.user.email}`);
        const rawNext = data.next_path || "/";
        const safeNext =
          rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.startsWith("/\\")
            ? rawNext
            : "/";
        void navigate({ to: safeNext as any, replace: true });
      } catch (err: any) {
        if (!active) return;
        const msg =
          err?.response?.data?.detail ||
          "This single-use SSO link has expired or belongs to another portal.";
        setError(msg);
      }
    };
    void exchange();
    return () => {
      active = false;
    };
  }, [code, navigate, refreshProfile, attempt]);

  return (
    <div className="grid min-h-screen place-items-center bg-background px-4">
      <div className="card-elevated w-full max-w-md p-8 text-center">
        {error ? (
          <div className="space-y-4">
            <AlertCircle className="mx-auto size-10 text-destructive" />
            <h1 className="font-display text-2xl font-bold">
              {!code ? "Invalid Sign-In Link" : "SSO Sign-In Expired"}
            </h1>
            <p className="text-sm text-muted-foreground">{error}</p>
            <div className="flex flex-col gap-2">
              {code && (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full rounded-xl"
                  onClick={() => setAttempt((a) => a + 1)}
                >
                  Retry Sign-In
                </Button>
              )}
              <Button asChild className="w-full rounded-xl">
                <Link to="/login">Sign in Manually</Link>
              </Button>
            </div>
          </div>
        ) : (
          <div role="status" aria-live="polite" className="space-y-3">
            <Loader2 className="mx-auto size-8 animate-spin text-primary" />
            <h1 className="font-display text-2xl font-bold">Opening Business Suite…</h1>
            <p className="text-sm text-muted-foreground">
              Verifying your marketplace session securely.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
