import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Sparkles,
  User,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth-context";

const CREATOR_HUB_URL = (
  ((import.meta as any).env?.VITE_CREATOR_HUB_URL as string | undefined) || "http://localhost:8080"
).replace(/\/+$/, "");

function getSafeRedirect(raw?: unknown): string {
  if (typeof raw !== "string") return "/";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return "/";
  }
  try {
    const parsed = new URL(trimmed, "http://localhost");
    if (parsed.origin !== "http://localhost") return "/";
    return `${parsed.pathname}${parsed.search}${parsed.hash}` || "/";
  } catch {
    return "/";
  }
}

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign In — Influencers.com Business" },
      {
        name: "description",
        content: "Sign in or register your brand account in the Influencers.com Business Suite.",
      },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { redirect?: string; mode?: string };
  const { login, verifyMfa, register } = useAuth();

  const [mode, setMode] = useState<"login" | "signup">(
    search?.mode === "signup" ? "signup" : "login",
  );
  const [loading, setLoading] = useState(false);
  const [portalMismatch, setPortalMismatch] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // MFA OTP challenge states
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [mfaDetail, setMfaDetail] = useState("");
  const [otpCode, setOtpCode] = useState("");

  // Form states
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [businessType, setBusinessType] = useState("Hospitality & Dining");

  const extractAuthError = (err: any) => {
    const data = err?.response?.data;
    const rawDetail = data?.detail || data?.message;
    let errorMsg = Array.isArray(rawDetail)
      ? String(rawDetail[0] || "")
      : typeof rawDetail === "string"
        ? rawDetail
        : "";
    const rawPortal = data?.account_portal;
    const accountPortal = Array.isArray(rawPortal)
      ? String(rawPortal[0] || "")
      : typeof rawPortal === "string"
        ? rawPortal
        : undefined;

    if (!errorMsg && data && typeof data === "object") {
      const fieldErrors = Object.entries(data)
        .filter(([field]) => field !== "code" && field !== "account_portal")
        .map(([field, msgs]) => {
          const fieldName = field.charAt(0).toUpperCase() + field.slice(1).replace(/_/g, " ");
          const msgText = Array.isArray(msgs) ? msgs.join(" ") : String(msgs);
          return `${fieldName}: ${msgText}`;
        });
      if (fieldErrors.length > 0) {
        errorMsg = fieldErrors.join(" | ");
      }
    }

    if (!errorMsg && err?.response?.status === 429) {
      errorMsg = "Too many attempts. Please wait a minute and try again.";
    }

    if (
      accountPortal === "creator" ||
      errorMsg.toLowerCase().includes("registered as a creator account")
    ) {
      setPortalMismatch(errorMsg);
    }

    return errorMsg;
  };

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaToken || !otpCode.trim()) return;
    setFormError(null);
    setLoading(true);
    try {
      await verifyMfa(mfaToken, otpCode.trim(), email);
      toast.success("Welcome back!");
      const destination = getSafeRedirect(search?.redirect);
      navigate({ to: destination as any });
    } catch (err: any) {
      const errorMsg = extractAuthError(err) || "Invalid verification code. Please try again.";
      setFormError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPortalMismatch(null);
    setFormError(null);
    setLoading(true);

    try {
      if (mode === "login") {
        const res = await login(email, password);
        if (res?.mfa_required && res.mfa_token) {
          setMfaToken(res.mfa_token);
          setMfaDetail(
            res.detail || "Enter the 6-digit verification code from your authenticator app.",
          );
          setOtpCode("");
          toast.info("Two-factor authentication required.");
          return;
        }
        toast.success("Welcome back!");
      } else {
        await register({
          email,
          password,
          company_name: companyName,
          contact_name: contactName,
          business_type: businessType,
        });
        toast.success("Business registered successfully!");
      }

      const destination = getSafeRedirect(search?.redirect);
      navigate({ to: destination as any });
    } catch (err: any) {
      const errorMsg =
        extractAuthError(err) || "Authentication failed. Please verify credentials.";
      setFormError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="text-center">
          <div className="inline-flex size-12 items-center justify-center rounded-2xl gradient-primary text-primary-foreground shadow-soft">
            <Sparkles className="size-6" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-foreground lg:text-3xl">
            Influencers<span className="text-primary">.com</span>
          </h1>
          <p className="mt-1 text-sm font-medium text-muted-foreground">
            Business Suite — Brand Management Workspace
          </p>
        </div>

        {/* Main Card */}
        <div className="card-elevated mt-6 p-6 sm:p-8">
          {mfaToken ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
                <h2 className="font-display text-lg font-semibold text-foreground">
                  Two-Factor Verification
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setMfaToken(null);
                    setOtpCode("");
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  <ArrowLeft className="size-3.5" /> Back
                </button>
              </div>
              <form onSubmit={handleMfaSubmit} className="mt-5 space-y-4">
                {formError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
                  >
                    <AlertCircle className="mt-0.5 size-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}
                <p className="text-xs text-muted-foreground leading-relaxed">{mfaDetail}</p>
                <div>
                  <Label htmlFor="otpCode" className="text-xs font-medium">
                    Verification Code
                  </Label>
                  <div className="relative mt-1">
                    <KeyRound className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="otpCode"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                      maxLength={12}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="123456"
                      className="rounded-xl pl-9 tracking-widest"
                      autoFocus
                    />
                  </div>
                </div>
                <Button
                  type="submit"
                  disabled={loading || !otpCode.trim()}
                  className="w-full rounded-xl"
                  size="lg"
                >
                  {loading ? (
                    "Verifying..."
                  ) : (
                    <>
                      Verify &amp; Sign In <ArrowRight className="size-4" />
                    </>
                  )}
                </Button>
              </form>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
                <h2 className="font-display text-lg font-semibold text-foreground">
                  {mode === "login" ? "Sign In to Workspace" : "Register Brand Account"}
                </h2>
                <div className="flex rounded-lg bg-secondary/80 p-0.5">
                  <button
                    type="button"
                    aria-pressed={mode === "login"}
                    onClick={() => {
                      setMode("login");
                      setPortalMismatch(null);
                      setFormError(null);
                    }}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-all ${
                      mode === "login"
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    aria-pressed={mode === "signup"}
                    onClick={() => {
                      setMode("signup");
                      setPortalMismatch(null);
                      setFormError(null);
                    }}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-all ${
                      mode === "signup"
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Register
                  </button>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                {formError && !portalMismatch && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
                  >
                    <AlertCircle className="mt-0.5 size-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}
                {portalMismatch && (
                  <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs space-y-2.5">
                    <div className="flex items-start gap-2 text-foreground">
                      <AlertCircle className="size-4 shrink-0 text-amber-600 mt-0.5" />
                      <p className="leading-relaxed">{portalMismatch}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full rounded-xl font-semibold"
                      asChild
                    >
                      <a href={`${CREATOR_HUB_URL}/login`}>Open Creator Hub</a>
                    </Button>
                  </div>
                )}
                {mode === "signup" && (
                  <>
                    <div>
                      <Label htmlFor="companyName" className="text-xs font-medium">
                        Company Trade Name
                      </Label>
                      <div className="relative mt-1">
                        <Building2 className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="companyName"
                          autoComplete="organization"
                          required
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          placeholder="e.g. Malabar Spice Co."
                          className="rounded-xl pl-9"
                        />
                      </div>
                    </div>

                    <div>
                      <Label htmlFor="contactName" className="text-xs font-medium">
                        Contact Representative
                      </Label>
                      <div className="relative mt-1">
                        <User className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="contactName"
                          autoComplete="name"
                          required
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          placeholder="e.g. Rahul Varma"
                          className="rounded-xl pl-9"
                        />
                      </div>
                    </div>

                    <div>
                      <Label htmlFor="businessType" className="text-xs font-medium">
                        Industry Domain
                      </Label>
                      <Input
                        id="businessType"
                        value={businessType}
                        onChange={(e) => setBusinessType(e.target.value)}
                        placeholder="e.g. Food & Beverage, Fashion, Tech"
                        className="mt-1 rounded-xl"
                      />
                    </div>
                  </>
                )}

                <div>
                  <Label htmlFor="email" className="text-xs font-medium">
                    Official Business Email
                  </Label>
                  <div className="relative mt-1">
                    <Mail className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.com"
                      className="rounded-xl pl-9"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="password" className="text-xs font-medium">
                      Password
                    </Label>
                    {mode === "login" && (
                      <Link
                        to="/forgot-password"
                        className="text-xs font-semibold text-primary hover:underline"
                      >
                        Forgot password?
                      </Link>
                    )}
                  </div>
                  <div className="relative mt-1">
                    <Lock className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={mode === "login" ? "current-password" : "new-password"}
                      required
                      minLength={mode === "signup" ? 8 : 1}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="rounded-xl pl-9 pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                  {mode === "signup" && (
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Must be at least 8 characters (letters, numbers & symbols).
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="mt-2 w-full rounded-xl"
                  size="lg"
                >
                  {loading ? (
                    "Processing..."
                  ) : mode === "login" ? (
                    <>
                      Sign In to Workspace <ArrowRight className="size-4" />
                    </>
                  ) : (
                    <>
                      Create Business Workspace <ArrowRight className="size-4" />
                    </>
                  )}
                </Button>
              </form>
            </>
          )}
        </div>

        {/* Footer info */}
        <p className="mt-5 text-center text-xs text-muted-foreground">
          Looking for the Creator Hub?{" "}
          <a
            href={`${CREATOR_HUB_URL}/login`}
            className="font-semibold text-primary hover:underline"
          >
            Sign in as Creator
          </a>
        </p>
        <p className="mt-3 text-center text-xs text-muted-foreground">
          Protected by enterprise JWT authentication. Need assistance? Contact{" "}
          <a href="mailto:support@influencers.com" className="text-primary underline">
            support@influencers.com
          </a>
        </p>
      </div>
    </div>
  );
}
