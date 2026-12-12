import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlertCircle, Eye, EyeOff, Loader2, Lock, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { confirmPasswordReset, verifyPasswordResetToken } from "@/lib/business-api";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Create New Password — Influencers.com Business" },
      {
        name: "description",
        content: "Set a new password for your Influencers.com Business Suite account.",
      },
    ],
  }),
  component: BusinessResetPasswordPage,
});

function BusinessResetPasswordPage() {
  const navigate = useNavigate();
  const [token, setToken] = useState("");
  const [checking, setChecking] = useState(true);
  const [tokenError, setTokenError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const raw =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("token") || ""
        : "";
    setToken(raw);
    if (!raw || raw.length < 16) {
      setTokenError("Invalid or incomplete password reset link.");
      setChecking(false);
      return;
    }

    let active = true;
    setChecking(true);
    setTokenError("");
    void verifyPasswordResetToken(raw)
      .then(() => {
        if (active) setChecking(false);
      })
      .catch((err: any) => {
        if (active) {
          setTokenError(
            err.response?.data?.detail || "This password reset link is invalid or has expired.",
          );
          setChecking(false);
        }
      });
    return () => {
      active = false;
    };
  }, [retryCount]);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await confirmPasswordReset(token, newPassword, confirmPassword);
      if (typeof window !== "undefined") {
        localStorage.removeItem("business_access_token");
        localStorage.removeItem("business_refresh_token");
      }
      toast.success(res.detail || "Password updated! Please sign in.");
      void navigate({ to: "/login" });
    } catch (err: any) {
      const data = err.response?.data;
      const msg =
        data?.detail ||
        data?.new_password?.[0] ||
        data?.confirm_password?.[0] ||
        "Could not reset password. Please try another strong password.";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center">
          <div className="inline-flex size-12 items-center justify-center rounded-2xl gradient-primary text-primary-foreground shadow-soft">
            <Sparkles className="size-6" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-foreground">
            Create New Password
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose a strong password to protect your Brand Workspace.
          </p>
        </div>

        <div className="card-elevated mt-6 p-6 sm:p-8">
          {checking ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <Loader2 className="size-7 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Verifying reset link...</p>
            </div>
          ) : tokenError ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto grid size-12 place-items-center rounded-full bg-destructive/10 text-destructive">
                <AlertCircle className="size-6" />
              </div>
              <p className="text-sm font-medium text-foreground">{tokenError}</p>
              <div className="flex flex-col gap-2 pt-2">
                {token.length >= 16 && (
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-xl"
                    onClick={() => setRetryCount((c) => c + 1)}
                  >
                    Retry verification
                  </Button>
                )}
                <Button asChild className="rounded-xl">
                  <Link to="/forgot-password">Request a new reset link</Link>
                </Button>
                <Button variant="ghost" asChild className="rounded-xl">
                  <Link to="/login">Back to Sign In</Link>
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleReset} className="space-y-4">
              <div>
                <Label htmlFor="new-password" className="text-xs font-medium">
                  New Password
                </Label>
                <div className="relative mt-1">
                  <Lock className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="new-password"
                    type={showPass ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    aria-invalid={newPassword.length > 0 && newPassword.length < 8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="rounded-xl pl-9 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    aria-label={showPass ? "Hide password" : "Show password"}
                  >
                    {showPass ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
                {newPassword.length > 0 && newPassword.length < 8 && (
                  <p role="alert" className="mt-1 text-xs text-destructive">
                    Password must be at least 8 characters.
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="confirm-password" className="text-xs font-medium">
                  Confirm New Password
                </Label>
                <div className="relative mt-1">
                  <Lock className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="confirm-password"
                    type={showPass ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    aria-invalid={confirmPassword.length > 0 && confirmPassword !== newPassword}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="rounded-xl pl-9"
                  />
                </div>
                {confirmPassword.length > 0 && confirmPassword !== newPassword && (
                  <p role="alert" className="mt-1 text-xs text-destructive">
                    Passwords do not match.
                  </p>
                )}
              </div>

              <Button type="submit" disabled={submitting} className="w-full rounded-xl" size="lg">
                {submitting ? "Updating password..." : "Update Password"}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
