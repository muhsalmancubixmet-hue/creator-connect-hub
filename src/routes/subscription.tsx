import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertCircle, Check, Sparkles, Loader2, ShieldCheck, Mail, PhoneCall, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { AppShell, PageHeader } from "@/components/business/AppShell";
import { EmptyState, LoadingSkeleton } from "@/components/business/common";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { formatMoney, useDisplayCurrency } from "@/data/mock";
import type { CurrencyCode } from "@/lib/currency";
import { billingApi, type PlanItem, type UserSubscriptionResponse } from "@/lib/billing-api";
import { loadRazorpayScript } from "@/lib/razorpay";
import { useAuth } from "@/lib/auth-context";

export const Route = createFileRoute("/subscription")({
  head: () => ({
    meta: [
      { title: "Subscription — Influencers.com Business" },
      {
        name: "description",
        content: "Compare Business plans for influencer discovery and campaign management.",
      },
      { property: "og:title", content: "Subscription — Influencers.com Business" },
      { property: "og:description", content: "Plans for brands and agencies." },
    ],
  }),
  component: Subscription,
});

function formatPeriodDate(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
}

function Subscription() {
  useDisplayCurrency();
  const { business, refreshProfile } = useAuth();
  const [subscription, setSubscription] = useState<UserSubscriptionResponse | null>(null);
  const [backendPlans, setBackendPlans] = useState<PlanItem[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [sendingReceipt, setSendingReceipt] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [salesOpen, setSalesOpen] = useState(false);

  const loadBillingData = useCallback(async () => {
    setLoadingData(true);
    setLoadError(false);
    try {
      const [plansRes, subRes] = await Promise.allSettled([
        billingApi.getPlans("BUSINESS"),
        billingApi.getCurrentSubscription(),
      ]);

      if (plansRes.status === "fulfilled" && Array.isArray(plansRes.value)) {
        setBackendPlans(plansRes.value);
      } else {
        setLoadError(true);
      }

      if (subRes.status === "fulfilled" && subRes.value) {
        setSubscription(subRes.value);
      }
    } catch (err) {
      console.warn("Could not load billing data:", err);
      setLoadError(true);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    void loadBillingData();
  }, [loadBillingData]);

  const activePlan =
    subscription?.plan?.name || subscription?.plan_name || business?.subscription_plan || "Free";
  const subStatus = subscription?.status || (activePlan === "Free" ? "FREE" : "ACTIVE");
  const isPaidActive =
    Boolean(subscription?.id) &&
    ["ACTIVE", "TRIALING"].includes(subStatus.toUpperCase()) &&
    activePlan.toLowerCase() !== "free";
  const formattedEndDate = formatPeriodDate(subscription?.current_period_end);
  const renewalText = formattedEndDate
    ? subscription?.cancel_at_period_end
      ? `ends ${formattedEndDate}`
      : `renews ${formattedEndDate}`
    : isPaidActive
      ? "Active subscription"
      : "No active paid renewal";

  const handleUpgrade = async (plan: PlanItem) => {
    if (plan.name.toLowerCase() === activePlan.toLowerCase()) return;

    if (plan.price_cents <= 0) {
      toast.info("This plan does not require checkout.");
      return;
    }

    try {
      setLoadingPlan(plan.id);
      const sdkReady = await loadRazorpayScript();
      if (!sdkReady) {
        toast.error("Failed to load Razorpay payment gateway SDK.");
        return;
      }

      const order = await billingApi.createCheckoutOrder(plan.id);

      const options = {
        key: order.key_id,
        amount: order.amount_cents,
        currency: order.currency,
        name: "Influencers.com",
        description: `${plan.name} Subscription`,
        order_id: order.order_id,
        handler: async function (response: any) {
          try {
            await billingApi.verifyPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              plan_id: plan.id,
            });

            await Promise.all([loadBillingData(), refreshProfile()]);
            toast.success("Payment Successful!", {
              description: `You are now subscribed to ${plan.name}.`,
            });
          } catch (err: any) {
            const msg = err?.response?.data?.detail || "Payment verification failed on server.";
            toast.error("Verification Error", { description: msg });
          }
        },
        prefill: {
          name: business?.contact_name || business?.company_name || "",
          email: business?.contact_email || "",
          contact: business?.contact_phone || "",
        },
        theme: {
          color: "#0d9488",
        },
        modal: {
          ondismiss: function () {
            toast.info("Payment cancelled.");
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err: any) {
      const msg = err?.response?.data?.detail || err.message || "Could not initiate checkout.";
      toast.error("Checkout Failed", { description: msg });
    } finally {
      setLoadingPlan(null);
    }
  };

  const handleCancelSubscription = async () => {
    setCancelling(true);
    try {
      const res = await billingApi.cancelSubscription();
      await Promise.all([loadBillingData(), refreshProfile()]);
      toast.success(res?.detail || "Subscription cancelled.");
    } catch (err: any) {
      const msg = err?.response?.data?.detail || "Failed to cancel subscription.";
      toast.error("Cancellation Error", { description: msg });
    } finally {
      setCancelling(false);
    }
  };

  const handleSendReceipt = async () => {
    setSendingReceipt(true);
    try {
      const res = await billingApi.sendReceipt();
      toast.success("Tax Invoice Dispatched", {
        description: res.detail || `Official receipt emailed to ${res.email}`,
      });
    } catch (err: any) {
      const msg = err?.response?.data?.detail || "Could not dispatch invoice receipt.";
      toast.error("Billing Notice", { description: msg });
    } finally {
      setSendingReceipt(false);
    }
  };

  const inquiriesUsed = subscription?.inquiries_used;
  const inquiriesLimit = subscription?.inquiries_limit;
  const usagePct =
    inquiriesUsed != null && inquiriesLimit && inquiriesLimit > 0
      ? Math.min(100, Math.round((inquiriesUsed / inquiriesLimit) * 100))
      : null;

  return (
    <AppShell>
      <PageHeader
        title="Subscription"
        subtitle={`You're on ${activePlan}. Upgrade or manage your plan any time.`}
        actions={
          <Button variant="outline" className="rounded-xl" onClick={() => setSalesOpen(true)}>
            <PhoneCall className="size-4" /> Talk to sales
          </Button>
        }
      />

      <div className="card-elevated mb-8 flex flex-col gap-4 p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="inline-flex items-center gap-2 font-display text-base font-semibold">
              <Sparkles className="size-4 text-primary" /> {activePlan} · {renewalText}
            </p>
            <Badge variant="secondary" className="rounded-full text-[11px] uppercase">
              {subStatus}
            </Badge>
          </div>
          {inquiriesLimit != null && inquiriesUsed != null ? (
            <>
              <p className="mt-1 text-sm text-muted-foreground">
                {inquiriesUsed} of {inquiriesLimit} inquiries used this month
              </p>
              {usagePct != null && <Progress value={usagePct} className="mt-3 h-1.5 max-w-md" />}
            </>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">
              {subscription?.cancel_at_period_end
                ? "Auto-renewal is turned off; access continues until the end of the current billing period."
                : isPaidActive
                  ? "Your paid workspace subscription is active."
                  : "Standard workspace access. Upgrade below for expanded limits and analytics."}
            </p>
          )}
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              className="rounded-xl"
              disabled={sendingReceipt || !isPaidActive}
              title={!isPaidActive ? "Available on active paid subscriptions" : undefined}
              onClick={handleSendReceipt}
            >
              {sendingReceipt ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin" /> Emailing Invoice...
                </span>
              ) : (
                "Email billing receipt"
              )}
            </Button>
            {isPaidActive && !subscription?.cancel_at_period_end && (
              <Button
                variant="ghost"
                className="rounded-xl text-destructive hover:text-destructive"
                disabled={cancelling}
                onClick={() => setCancelConfirmOpen(true)}
              >
                {cancelling ? "Cancelling..." : "Cancel subscription"}
              </Button>
            )}
          </div>
          {!isPaidActive && (
            <p className="text-[11px] text-muted-foreground">
              Billing receipts are available for active paid subscriptions.
            </p>
          )}
        </div>
      </div>

      {loadingData ? (
        <LoadingSkeleton rows={3} />
      ) : loadError ? (
        <EmptyState
          icon={<AlertCircle className="size-5 text-destructive" />}
          title="Could not load subscription plans"
          description="There was a problem loading billing plans. Please try again."
          action={
            <Button className="rounded-xl" onClick={() => void loadBillingData()}>
              <RefreshCw className="size-4" /> Retry
            </Button>
          }
        />
      ) : backendPlans.length === 0 ? (
        <div className="card-elevated p-8 text-center text-sm text-muted-foreground">
          No subscription plans are currently published. Contact{" "}
          <button
            type="button"
            className="text-primary underline"
            onClick={() => setSalesOpen(true)}
          >
            support
          </button>{" "}
          for assistance.
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {backendPlans.map((p) => {
            const isCurrent = p.name.toLowerCase() === activePlan.toLowerCase();
            const isLoading = loadingPlan === p.id;
            const displayPrice = (p.price_cents || 0) / 100;
            const displayCurrency = (p.currency as CurrencyCode) || "INR";
            const isEnterprise = p.name.toLowerCase().includes("enterprise");
            const highlighted = p.name.toLowerCase().includes("pro");

            return (
              <div
                key={p.id}
                className={cn(
                  "card-elevated relative flex flex-col p-6",
                  highlighted && "border-primary shadow-lift",
                )}
              >
                {highlighted && (
                  <Badge className="absolute -top-3 left-6 rounded-full gradient-primary text-primary-foreground">
                    Most popular
                  </Badge>
                )}
                <h3 className="font-display text-lg font-semibold">{p.name}</h3>
                <p className="mt-5 font-display text-3xl font-semibold">
                  {displayPrice === 0 ? "Free" : formatMoney(displayPrice, displayCurrency)}
                  {displayPrice > 0 && (
                    <span className="ml-1.5 text-sm font-normal text-muted-foreground">
                      / {p.interval?.toLowerCase() || "month"}
                    </span>
                  )}
                </p>
                <ul className="mt-6 flex-1 space-y-3 text-sm">
                  {(p.features_list || []).map((f) => (
                    <li key={f} className="flex gap-2.5">
                      <Check className="mt-0.5 size-4 shrink-0 text-success" />
                      <span className="text-muted-foreground">{f}</span>
                    </li>
                  ))}
                </ul>
                {isEnterprise && displayPrice <= 0 ? (
                  <Button
                    className="mt-6 w-full rounded-xl"
                    variant="outline"
                    onClick={() => setSalesOpen(true)}
                  >
                    Talk to sales
                  </Button>
                ) : (
                  <Button
                    className="mt-6 w-full rounded-xl"
                    variant={highlighted ? "default" : "outline"}
                    disabled={isCurrent || isLoading || displayPrice <= 0}
                    onClick={() => void handleUpgrade(p)}
                  >
                    {isLoading ? (
                      <span className="inline-flex items-center gap-2">
                        <Loader2 className="size-4 animate-spin" /> Processing...
                      </span>
                    ) : isCurrent ? (
                      "Current plan"
                    ) : displayPrice <= 0 ? (
                      "Included"
                    ) : (
                      "Upgrade"
                    )}
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <p className="mt-6 inline-flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground w-full">
        <ShieldCheck className="size-4 shrink-0 text-primary" /> Secured by Razorpay.
      </p>

      <Dialog open={salesOpen} onOpenChange={setSalesOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Contact Sales &amp; Support</DialogTitle>
            <DialogDescription>
              Need custom agency seats, multi-brand billing, or enterprise invoicing? Reach out to
              our team directly.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2 text-sm">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-border p-3">
              <div className="min-w-0">
                <p className="font-medium">Enterprise Sales</p>
                <p className="text-xs text-muted-foreground">sales@influencers.com</p>
              </div>
              <Button asChild size="sm" variant="outline" className="shrink-0 rounded-xl">
                <a href="mailto:sales@influencers.com?subject=Business%20Suite%20Enterprise%20Plan">
                  <Mail className="size-3.5" /> Email
                </a>
              </Button>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-xl border border-border p-3">
              <div className="min-w-0">
                <p className="font-medium">Billing Support</p>
                <p className="text-xs text-muted-foreground">support@influencers.com</p>
              </div>
              <Button asChild size="sm" variant="outline" className="shrink-0 rounded-xl">
                <a href="mailto:support@influencers.com?subject=Billing%20Support">
                  <Mail className="size-3.5" /> Email
                </a>
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={() => setSalesOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={cancelConfirmOpen} onOpenChange={setCancelConfirmOpen}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel your {activePlan} subscription?</AlertDialogTitle>
            <AlertDialogDescription>
              Auto-renewal will be turned off. Your paid access will continue until the end of the
              current billing period.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Keep plan</AlertDialogCancel>
            <AlertDialogAction
              className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => void handleCancelSubscription()}
            >
              Cancel subscription
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
