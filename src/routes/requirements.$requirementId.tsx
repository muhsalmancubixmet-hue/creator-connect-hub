import { useState } from "react";
import { createFileRoute, Link, notFound, useNavigate, useRouter } from "@tanstack/react-router";
import { CalendarDays, Lock, MapPin, Pencil, Trash2, Unlock, Users } from "lucide-react";
import { toast } from "sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { AppShell, PageHeader } from "@/components/business/AppShell";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatFollowers, formatMoney, useDisplayCurrency } from "@/data/mock";
import type { CurrencyCode } from "@/lib/currency";
import { useAuth } from "@/lib/auth-context";
import {
  deleteBusinessRequirement,
  getBusinessRequirementDetail,
  updateBusinessRequirement,
  type RequirementData,
} from "@/lib/business-api";

export const Route = createFileRoute("/requirements/$requirementId")({
  loader: async ({ params }) => {
    try {
      const data = await getBusinessRequirementDetail(params.requirementId);
      if (data && data.id) {
        return { requirement: data };
      }
    } catch {
      // Not found or unauthorized
    }
    throw notFound();
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return {
        meta: [{ title: "Requirement not found" }, { name: "robots", content: "noindex" }],
      };
    }
    const r = loaderData.requirement;
    return {
      meta: [
        { title: `${r.title} — Requirement` },
        { name: "description", content: r.description },
        { property: "og:title", content: `${r.title} — Requirement` },
        { property: "og:description", content: r.description },
      ],
    };
  },
  component: RequirementDetail,
});

function RequirementDetail() {
  useDisplayCurrency();
  const { requirement: initialRequirement } = Route.useLoaderData();
  const { business } = useAuth();
  const navigate = useNavigate();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [r, setR] = useState<RequirementData>(initialRequirement);
  const [editOpen, setEditOpen] = useState(false);

  const minBudgetVal =
    r.min_budget_cents !== undefined ? r.min_budget_cents / 100 : r.min_budget || 0;
  const maxBudgetVal =
    r.max_budget_cents !== undefined ? r.max_budget_cents / 100 : r.max_budget || minBudgetVal;
  const currency = (r.currency as CurrencyCode) || "INR";

  const [editTitle, setEditTitle] = useState(r.title);
  const [editDescription, setEditDescription] = useState(r.description || "");
  const [editLocation, setEditLocation] = useState(r.location_text || "");
  const [editCreatorsNeeded, setEditCreatorsNeeded] = useState(r.creators_needed || 1);
  const [editMinBudget, setEditMinBudget] = useState(minBudgetVal);
  const [editMaxBudget, setEditMaxBudget] = useState(maxBudgetVal);
  const [editDeadline, setEditDeadline] = useState(r.deadline ? r.deadline.split("T")[0] : "");
  const [editInstructions, setEditInstructions] = useState(r.instructions || "");

  const openEdit = () => {
    const curMin = r.min_budget_cents !== undefined ? r.min_budget_cents / 100 : r.min_budget || 0;
    const curMax =
      r.max_budget_cents !== undefined ? r.max_budget_cents / 100 : r.max_budget || curMin;
    setEditTitle(r.title);
    setEditDescription(r.description || "");
    setEditLocation(r.location_text || "");
    setEditCreatorsNeeded(r.creators_needed || 1);
    setEditMinBudget(curMin);
    setEditMaxBudget(curMax);
    setEditDeadline(r.deadline ? r.deadline.split("T")[0] : "");
    setEditInstructions(r.instructions || "");
    setEditOpen(true);
  };

  const updateMutation = useMutation({
    mutationFn: (payload: Record<string, any>) => updateBusinessRequirement(r.id, payload),
    onSuccess: (updated) => {
      setR(updated);
      queryClient.invalidateQueries({ queryKey: ["business-requirements"] });
      void router.invalidate();
      setEditOpen(false);
      toast.success("Requirement updated!");
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || "Failed to update requirement.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteBusinessRequirement(r.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["business-requirements"] });
      toast.success("Requirement deleted.");
      void navigate({ to: "/requirements" });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || "Failed to delete requirement.");
    },
  });

  const isClosed = ["CLOSED", "CANCELLED", "ARCHIVED"].includes((r.status || "").toUpperCase());

  const handleToggleClose = () => {
    const nextStatus = isClosed ? "OPEN" : "CLOSED";
    updateMutation.mutate({ status: nextStatus });
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTitle.trim()) {
      toast.error("Title is required.");
      return;
    }
    const minB = Math.max(0, Number(editMinBudget) || 0);
    const maxB = Math.max(minB, Number(editMaxBudget) || minB);
    updateMutation.mutate({
      title: editTitle.trim(),
      description: editDescription.trim(),
      location_text: editLocation.trim(),
      creators_needed: Math.max(1, Number(editCreatorsNeeded) || 1),
      min_budget: minB,
      max_budget: maxB,
      deadline: editDeadline || null,
      instructions: editInstructions.trim(),
    });
  };

  const brandName = business?.company_name || "Your Brand";
  const brandType = business?.business_type || "Brand Workspace";
  const brandLogo = business?.logo_url || "";
  const brandInitials = brandName.slice(0, 2).toUpperCase();

  return (
    <AppShell>
      <PageHeader
        title={r.title}
        subtitle={`${r.applications_count || 0} creators have applied so far.`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" className="rounded-xl">
              <Link to="/requirements">All requirements</Link>
            </Button>
            <Button
              variant="outline"
              className="rounded-xl"
              onClick={openEdit}
              disabled={updateMutation.isPending}
            >
              <Pencil className="size-4" /> Edit
            </Button>
            <Button
              variant="outline"
              className="rounded-xl"
              onClick={handleToggleClose}
              disabled={updateMutation.isPending}
            >
              {isClosed ? (
                <>
                  <Unlock className="size-4" /> Reopen
                </>
              ) : (
                <>
                  <Lock className="size-4" /> Close
                </>
              )}
            </Button>
            <Button
              variant="destructive"
              className="rounded-xl"
              onClick={() => deleteMutation.mutate()}
              disabled={deleteMutation.isPending}
            >
              <Trash2 className="size-4" /> {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </Button>
          </div>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="card-elevated p-6">
          <div className="flex items-center gap-3">
            <Avatar className="size-12 rounded-xl">
              <AvatarImage src={brandLogo} alt={brandName} className="object-cover" />
              <AvatarFallback className="rounded-xl font-semibold">{brandInitials}</AvatarFallback>
            </Avatar>
            <div>
              <p className="font-medium">{brandName}</p>
              <p className="text-xs text-muted-foreground">
                {brandType}
                {r.location_text ? ` · ${r.location_text}` : ""}
              </p>
            </div>
            <Badge
              className={
                isClosed
                  ? "ml-auto rounded-full bg-secondary text-secondary-foreground"
                  : "ml-auto rounded-full bg-success/15 text-success"
              }
            >
              {r.status}
            </Badge>
          </div>

          <p className="mt-5 text-sm leading-relaxed text-muted-foreground whitespace-pre-wrap">
            {r.description || "No description provided."}
          </p>

          <div className="mt-5 flex flex-wrap gap-1.5">
            {(r.category_name || r.category) && (
              <Badge className="rounded-full bg-primary/10 text-primary">
                {r.category_name || r.category}
              </Badge>
            )}
            {r.language && (
              <Badge variant="secondary" className="rounded-full">
                {r.language}
              </Badge>
            )}
            {(r.platforms || []).map((p) => (
              <Badge key={p} variant="secondary" className="rounded-full">
                {p}
              </Badge>
            ))}
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-border p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                Budget ({currency})
              </p>
              <p className="font-display text-xl font-semibold">
                {formatMoney(minBudgetVal, currency)}
                {maxBudgetVal > minBudgetVal ? ` – ${formatMoney(maxBudgetVal, currency)}` : ""}
              </p>
            </div>
            <div className="rounded-2xl border border-border p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                Creators required
              </p>
              <p className="font-display text-xl font-semibold">{r.creators_needed || 1}</p>
            </div>
          </div>

          <dl className="mt-5 space-y-2.5 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <MapPin className="size-4" /> {r.location_text || "Worldwide"}
            </div>
            {(r.min_followers != null || r.min_engagement != null) && (
              <div className="flex items-center gap-2">
                <Users className="size-4" />
                {r.min_followers != null
                  ? `${formatFollowers(r.min_followers)}+ followers`
                  : "Any followers"}
                {r.min_engagement != null ? ` · ${r.min_engagement}%+ engagement` : ""}
              </div>
            )}
            <div className="flex items-center gap-2">
              <CalendarDays className="size-4" />{" "}
              {r.start_date || (r.created_at ? r.created_at.split("T")[0] : "Immediate")} →{" "}
              {r.deadline ? r.deadline.split("T")[0] : "Open"}
            </div>
          </dl>

          {r.deliverables && r.deliverables.length > 0 && (
            <>
              <h3 className="mt-6 font-display text-sm font-semibold">Deliverables</h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {r.deliverables.map((d) => (
                  <Badge key={d} variant="secondary" className="rounded-full font-normal">
                    {d}
                  </Badge>
                ))}
              </div>
            </>
          )}

          {r.instructions && (
            <>
              <h3 className="mt-6 font-display text-sm font-semibold">Additional instructions</h3>
              <p className="mt-2 rounded-2xl bg-secondary/60 p-4 text-sm text-muted-foreground whitespace-pre-wrap">
                {r.instructions}
              </p>
            </>
          )}
        </div>

        <div className="card-elevated p-5 space-y-4">
          <h2 className="font-display text-base font-semibold">Requirement Summary</h2>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between border-b border-border pb-2">
              <dt className="text-muted-foreground">Applications</dt>
              <dd className="font-semibold">{r.applications_count || 0}</dd>
            </div>
            <div className="flex justify-between border-b border-border pb-2">
              <dt className="text-muted-foreground">Status</dt>
              <dd className="font-semibold">{r.status}</dd>
            </div>
            <div className="flex justify-between border-b border-border pb-2">
              <dt className="text-muted-foreground">Currency</dt>
              <dd className="font-semibold">{currency}</dd>
            </div>
            <div className="flex justify-between pb-1">
              <dt className="text-muted-foreground">Created</dt>
              <dd className="font-medium">
                {r.created_at ? r.created_at.split("T")[0] : "Recently"}
              </dd>
            </div>
          </dl>
          <Button asChild className="w-full rounded-xl">
            <Link to="/discover">Invite Matching Creators</Link>
          </Button>
        </div>
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-lg rounded-2xl max-h-[90vh] overflow-y-auto">
          <form onSubmit={handleSaveEdit}>
            <DialogHeader>
              <DialogTitle>Edit Requirement</DialogTitle>
              <DialogDescription>
                Update requirement brief, budget range, location, or deadline.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div>
                <Label htmlFor="req-title">Title</Label>
                <Input
                  id="req-title"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="mt-1 rounded-xl"
                />
              </div>
              <div>
                <Label htmlFor="req-desc">Description</Label>
                <Textarea
                  id="req-desc"
                  rows={4}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="mt-1 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="req-min">Min Budget ({currency})</Label>
                  <Input
                    id="req-min"
                    type="number"
                    min={0}
                    value={editMinBudget}
                    onChange={(e) => setEditMinBudget(Number(e.target.value))}
                    className="mt-1 rounded-xl"
                  />
                </div>
                <div>
                  <Label htmlFor="req-max">Max Budget ({currency})</Label>
                  <Input
                    id="req-max"
                    type="number"
                    min={0}
                    value={editMaxBudget}
                    onChange={(e) => setEditMaxBudget(Number(e.target.value))}
                    className="mt-1 rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="req-loc">Location</Label>
                  <Input
                    id="req-loc"
                    value={editLocation}
                    onChange={(e) => setEditLocation(e.target.value)}
                    className="mt-1 rounded-xl"
                  />
                </div>
                <div>
                  <Label htmlFor="req-creators">Creators Needed</Label>
                  <Input
                    id="req-creators"
                    type="number"
                    min={1}
                    value={editCreatorsNeeded}
                    onChange={(e) => setEditCreatorsNeeded(Number(e.target.value))}
                    className="mt-1 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="req-deadline">Deadline</Label>
                <Input
                  id="req-deadline"
                  type="date"
                  value={editDeadline}
                  onChange={(e) => setEditDeadline(e.target.value)}
                  className="mt-1 rounded-xl"
                />
              </div>
              <div>
                <Label htmlFor="req-inst">Additional Instructions</Label>
                <Textarea
                  id="req-inst"
                  rows={2}
                  value={editInstructions}
                  onChange={(e) => setEditInstructions(e.target.value)}
                  className="mt-1 rounded-xl"
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => setEditOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" className="rounded-xl" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
