import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlertCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { apiClient } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/sso-callback")({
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

  useEffect(() => {
    let active = true;
    const exchange = async () => {
      if (!code) {
        if (active) setError("Missing single-use sign-in code.");
        return;
      }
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
  }, [code, navigate, refreshProfile]);

  return (
    <div className="grid min-h-screen place-items-center bg-background px-4">
      <div className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-sm">
        {error ? (
          <div className="space-y-4">
            <AlertCircle className="mx-auto size-10 text-destructive" />
            <h1 className="font-display text-2xl font-bold">SSO Sign-In Expired</h1>
            <p className="text-sm text-muted-foreground">{error}</p>
            <Button asChild className="w-full">
              <Link to="/login">Sign in Manually</Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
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
