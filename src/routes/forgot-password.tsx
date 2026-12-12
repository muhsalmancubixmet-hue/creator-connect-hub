import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle2, Mail, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestPasswordReset } from "@/lib/business-api";

const CREATOR_HUB_URL = (
  ((import.meta as any).env?.VITE_CREATOR_HUB_URL as string | undefined) || "http://localhost:8080"
).replace(/\/+$/, "");

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "Reset Password — Influencers.com Business" },
      {
        name: "description",
        content: "Request a password reset link for your Influencers.com Business Suite account.",
      },
    ],
  }),
  component: BusinessForgotPasswordPage,
});

function BusinessForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      const msg = "Please enter a valid business email address.";
      setEmailError(msg);
      toast.error(msg);
      return;
    }
    setEmailError(null);

    setLoading(true);
    try {
      const res = await requestPasswordReset(clean);
      setSubmitted(true);
      toast.success(res.detail || "Check your email for a password reset link.");
    } catch (err: any) {
      const statusCode = err?.response?.status;
      const rawDetail = err?.response?.data?.detail;
      const detailText = Array.isArray(rawDetail)
        ? String(rawDetail[0] || "")
        : typeof rawDetail === "string"
          ? rawDetail
          : "";
      const msg =
        detailText ||
        (statusCode === 429
          ? "Too many requests. Please wait a minute and try again."
          : !err?.response
            ? "Unable to reach the authentication server. Please retry."
            : "Unable to send reset link right now. Please try again.");
      toast.error(msg);
    } finally {
      setLoading(false);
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
            Reset Business Password
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {submitted
              ? "If an active account matches that email, a single-use reset link is on the way."
              : "Enter your workspace email and we will send a 15-minute reset link."}
          </p>
        </div>

        <div className="card-elevated mt-6 p-6 sm:p-8">
          {submitted ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
                <CheckCircle2 className="size-6" />
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Please check <strong className="break-all">{email}</strong> (and spam folder) for a single-use password
                reset link valid for 15 minutes.
              </p>
              <div className="flex flex-col gap-2 pt-2">
                <Button variant="outline" className="rounded-xl" onClick={() => setSubmitted(false)}>
                  Try another email
                </Button>
                <Button asChild className="rounded-xl">
                  <Link to="/login">Back to Sign In</Link>
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <Label htmlFor="reset-email" className="text-xs font-medium">
                  Official Business Email
                </Label>
                <div className="relative mt-1">
                  <Mail className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="reset-email"
                    type="email"
                    autoComplete="email"
                    required
                    aria-invalid={Boolean(emailError)}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (emailError) setEmailError(null);
                    }}
                    placeholder="name@company.com"
                    className="rounded-xl pl-9"
                  />
                </div>
                {emailError && (
                  <p role="alert" className="mt-1.5 text-xs text-destructive">
                    {emailError}
                  </p>
                )}
              </div>

              <Button type="submit" disabled={loading} className="w-full rounded-xl" size="lg">
                {loading ? "Sending link..." : "Send Reset Link"}
              </Button>

              <div className="pt-2 text-center space-y-2">
                <div>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    <ArrowLeft className="size-3.5" /> Back to Sign In
                  </Link>
                </div>
                <p className="text-xs text-muted-foreground">
                  Creator account instead?{" "}
                  <a
                    href={`${CREATOR_HUB_URL}/forgot-password`}
                    className="font-semibold text-primary hover:underline"
                  >
                    Reset in Creator Hub
                  </a>
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
