import { createFileRoute, Link, notFound, useRouter } from "@tanstack/react-router";
import { CalendarDays, Check, ImagePlus, MessageSquare, Pencil, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";

import { AppShell, PageHeader } from "@/components/business/AppShell";
import { CampaignStatusBadge } from "@/components/business/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatMoney, useDisplayCurrency } from "@/data/mock";
import { useAuth } from "@/lib/auth-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getBusinessCampaignDetail,
  getBusinessCampaignApplications,
  updateBusinessCampaignApplication,
  updateBusinessCampaign,
  uploadBusinessMedia,
  type CampaignData,
} from "@/lib/business-api";

export const Route = createFileRoute("/campaigns/$campaignId")({
  loader: async ({ params }) => {
    try {
      const data = await getBusinessCampaignDetail(params.campaignId);
      if (data && data.id) {
        return { campaign: data };
      }
    } catch {
      // Not found or unauthorized
    }
    throw notFound();
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return { meta: [{ title: "Campaign not found" }, { name: "robots", content: "noindex" }] };
    }
    const c = loaderData.campaign;
    return {
      meta: [
        { title: `${c.title} — Campaign workspace` },
        { name: "description", content: c.brief || c.objective || "Campaign workspace" },
        { property: "og:title", content: `${c.title} — Campaign workspace` },
        { property: "og:description", content: c.brief || c.objective || "Campaign workspace" },
      ],
    };
  },
  component: CampaignDetail,
});

function CampaignDetail() {
  useDisplayCurrency();
  const { campaign: initialCampaign } = Route.useLoaderData();
  const { business } = useAuth();
  const [c, setC] = useState<CampaignData>(initialCampaign);
  const router = useRouter();
  const queryClient = useQueryClient();

  const budgetAmount = (c.total_budget_cents || 0) / 100 || c.budget || 0;
  const startDate = c.created_at ? c.created_at.split("T")[0] : "—";
  const endDate = c.deadline ? c.deadline.split("T")[0] : "Open";
  const locationText = c.location_text || c.location || "";
  const categoryLabel = c.category_name || c.category || "General";
  const briefText = c.brief || c.objective || "No campaign brief provided yet.";
  const deliverablesSpec = c.deliverables_spec || c.deliverables_summary || "";
  const creatorsNeeded = Math.max(1, c.creators_needed || c.creators || 1);

  // Edit campaign dialog state
  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState(c.title || "");
  const [editBrief, setEditBrief] = useState(briefText);
  const [editDeliverables, setEditDeliverables] = useState(deliverablesSpec);
  const [editBudget, setEditBudget] = useState(budgetAmount);
  const [editCreatorsNeeded, setEditCreatorsNeeded] = useState(creatorsNeeded);
  const [editLocation, setEditLocation] = useState(locationText);
  const [editDeadline, setEditDeadline] = useState(c.deadline ? c.deadline.split("T")[0] : "");
  const [editCoverImage, setEditCoverImage] = useState(c.cover_image_url || "");
  const [uploadingCover, setUploadingCover] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const openEditDialog = () => {
    setEditTitle(c.title || "");
    setEditBrief(c.brief || c.objective || "");
    setEditDeliverables(c.deliverables_spec || c.deliverables_summary || "");
    setEditBudget((c.total_budget_cents || 0) / 100 || c.budget || 0);
    setEditCreatorsNeeded(c.creators_needed || 1);
    setEditLocation(c.location_text || c.location || "");
    setEditDeadline(c.deadline ? c.deadline.split("T")[0] : "");
    setEditCoverImage(c.cover_image_url || "");
    setEditOpen(true);
  };

  const handleUploadEditCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    try {
      const res = await uploadBusinessMedia(file, "COVER");
      setEditCoverImage(res.url);
      toast.success("New cover banner uploaded!");
    } catch (err: any) {
      toast.error("Failed to upload image: " + (err.response?.data?.detail || err.message));
    } finally {
      setUploadingCover(false);
      if (coverInputRef.current) coverInputRef.current.value = "";
    }
  };

  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTitle.trim()) {
      toast.error("Campaign title is required.");
      return;
    }
    setSavingEdit(true);
    try {
      const updated = await updateBusinessCampaign(c.id, {
        title: editTitle.trim(),
        brief: editBrief.trim(),
        deliverables_spec: editDeliverables.trim(),
        budget: Number(editBudget) || 0,
        creators_needed: Number(editCreatorsNeeded) || 1,
        location_text: editLocation.trim(),
        deadline: editDeadline || null,
        cover_image_url: editCoverImage.trim(),
      });
      setC(updated);
      queryClient.invalidateQueries({ queryKey: ["business-campaigns"] });
      void router.invalidate();
      toast.success("Campaign updated successfully!");
      setEditOpen(false);
    } catch (err: any) {
      toast.error("Update failed: " + (err.response?.data?.detail || err.message));
    } finally {
      setSavingEdit(false);
    }
  };

  const { data: applications = [], isLoading: loadingApps } = useQuery({
    queryKey: ["campaign-applications", c.id],
    queryFn: () => getBusinessCampaignApplications(c.id),
    refetchInterval: 10000,
  });

  const updateBidMutation = useMutation({
    mutationFn: ({
      bidId,
      status,
    }: {
      bidId: string;
      status: "SHORTLISTED" | "ACCEPTED" | "REJECTED";
    }) => updateBusinessCampaignApplication(c.id, bidId, status),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ["campaign-applications", c.id] });
      queryClient.invalidateQueries({ queryKey: ["business-campaigns"] });
      queryClient.invalidateQueries({ queryKey: ["business-inquiries"] });
      if (vars.status === "ACCEPTED") {
        toast.success("Application accepted! Direct collaboration workspace initialized.");
      } else if (vars.status === "SHORTLISTED") {
        toast.info("Creator bid added to shortlist.");
      } else {
        toast.warning("Application declined.");
      }
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || "Failed to update application status.");
    },
  });

  const acceptedApps = applications.filter((a) => a.status === "ACCEPTED");
  const shortlistedApps = applications.filter((a) => a.status === "SHORTLISTED");
  const pendingApps = applications.filter((a) => a.status === "PENDING");
  const rejectedApps = applications.filter((a) => a.status === "REJECTED");

  const committedBudget = acceptedApps.reduce(
    (sum, a) => sum + ((a.proposed_fee_cents || 0) / 100 || a.fee || 0),
    0,
  );
  const progressPct =
    c.status === "COMPLETED"
      ? 100
      : Math.min(100, Math.round((acceptedApps.length / creatorsNeeded) * 100));

  const bidBreakdownData = [
    { status: "Pending", count: pendingApps.length },
    { status: "Shortlisted", count: shortlistedApps.length },
    { status: "Accepted", count: acceptedApps.length },
    { status: "Declined", count: rejectedApps.length },
  ];

  const brandName = business?.company_name || c.business || "Business Workspace";

  return (
    <AppShell>
      <PageHeader
        title={c.title}
        subtitle={`${brandName} · ${categoryLabel}`}
        actions={
          <>
            <Button asChild variant="outline" className="rounded-xl">
              <Link to="/campaigns">All campaigns</Link>
            </Button>
            <Button className="rounded-xl" onClick={openEditDialog}>
              <Pencil className="size-3.5 mr-1.5" /> Edit campaign
            </Button>
          </>
        }
      />

      {/* Campaign Cover Banner */}
      <div className="mb-6 relative overflow-hidden rounded-2xl border bg-muted h-44 sm:h-56">
        {c.cover_image_url ? (
          <img src={c.cover_image_url} alt={c.title} className="size-full object-cover" />
        ) : (
          <div className="grid size-full place-items-center bg-gradient-to-br from-primary/10 via-muted to-secondary/30 text-muted-foreground">
            <div className="text-center">
              <ImagePlus className="mx-auto size-8 opacity-40" />
              <p className="mt-2 text-xs font-medium">No campaign cover banner set</p>
            </div>
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/70 via-black/30 to-transparent p-4">
          <div className="text-white">
            <p className="text-xs font-medium opacity-90">
              {locationText || "Location not specified"}
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            className="rounded-xl h-8 text-xs font-medium"
            onClick={openEditDialog}
          >
            <Upload className="size-3.5 mr-1.5" /> Change cover image
          </Button>
        </div>
      </div>

      {/* Edit Campaign Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <form onSubmit={handleSaveCampaign}>
            <DialogHeader>
              <DialogTitle>Edit Campaign</DialogTitle>
              <DialogDescription>
                Update your campaign cover banner, budget, deliverables, or brief details.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4">
              <div>
                <Label className="text-xs font-medium">Campaign Title</Label>
                <Input
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="mt-1 rounded-xl"
                />
              </div>

              <div>
                <Label className="text-xs font-medium">Cover Banner Image</Label>
                <div className="mt-1 flex items-center gap-2">
                  <Input
                    value={editCoverImage}
                    onChange={(e) => setEditCoverImage(e.target.value)}
                    placeholder="https://... or upload image"
                    className="rounded-xl text-xs flex-1"
                  />
                  <input
                    ref={coverInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handleUploadEditCover}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={uploadingCover}
                    onClick={() => coverInputRef.current?.click()}
                    className="rounded-xl shrink-0"
                  >
                    <Upload className="size-3.5 mr-1.5" />
                    {uploadingCover ? "Uploading..." : "Upload Image"}
                  </Button>
                </div>
                {editCoverImage && (
                  <div className="mt-2 relative h-28 w-full overflow-hidden rounded-xl border bg-muted">
                    <img src={editCoverImage} alt="Preview" className="size-full object-cover" />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs font-medium">Budget ({c.currency || "INR"})</Label>
                  <Input
                    type="number"
                    min={0}
                    value={editBudget}
                    onChange={(e) => setEditBudget(Number(e.target.value))}
                    className="mt-1 rounded-xl"
                  />
                </div>
                <div>
                  <Label className="text-xs font-medium">Creator Slots</Label>
                  <Input
                    type="number"
                    min={1}
                    value={editCreatorsNeeded}
                    onChange={(e) => setEditCreatorsNeeded(Number(e.target.value))}
                    className="mt-1 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs font-medium">Location</Label>
                  <Input
                    value={editLocation}
                    onChange={(e) => setEditLocation(e.target.value)}
                    placeholder="City, Region or Remote"
                    className="mt-1 rounded-xl"
                  />
                </div>
                <div>
                  <Label className="text-xs font-medium">Deadline</Label>
                  <Input
                    type="date"
                    value={editDeadline}
                    onChange={(e) => setEditDeadline(e.target.value)}
                    className="mt-1 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <Label className="text-xs font-medium">Deliverables</Label>
                <Input
                  value={editDeliverables}
                  onChange={(e) => setEditDeliverables(e.target.value)}
                  placeholder="e.g. 2 Reels + 3 Stories"
                  className="mt-1 rounded-xl"
                />
              </div>

              <div>
                <Label className="text-xs font-medium">Creative Brief &amp; Objective</Label>
                <Textarea
                  rows={3}
                  value={editBrief}
                  onChange={(e) => setEditBrief(e.target.value)}
                  className="mt-1 rounded-xl"
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditOpen(false)}
                className="rounded-xl"
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingEdit} className="rounded-xl">
                {savingEdit ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <div className="card-elevated grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Status</p>
          <div className="mt-1.5">
            <CampaignStatusBadge status={c.status as any} />
          </div>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Budget</p>
          <p className="mt-1 font-display text-lg font-semibold">
            {formatMoney(budgetAmount, (c.currency as any) || "INR")}
          </p>
          <p className="text-xs text-muted-foreground">
            {formatMoney(committedBudget, (c.currency as any) || "INR")} committed
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Dates</p>
          <p className="mt-1 inline-flex items-center gap-1.5 text-sm">
            <CalendarDays className="size-4 text-muted-foreground" /> {startDate} → {endDate}
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Slots Filled</p>
          <Progress value={progressPct} className="mt-3 h-1.5" />
          <p className="mt-1 text-xs text-muted-foreground">
            {acceptedApps.length} / {creatorsNeeded} creators accepted ({progressPct}%)
          </p>
        </div>
      </div>

      <Tabs defaultValue="creators" className="mt-6">
        <TabsList className="h-11 overflow-x-auto rounded-xl">
          <TabsTrigger value="creators" className="rounded-lg">
            Applications ({applications.length})
          </TabsTrigger>
          <TabsTrigger value="overview" className="rounded-lg">
            Overview
          </TabsTrigger>
          <TabsTrigger value="deliverables" className="rounded-lg">
            Deliverables
          </TabsTrigger>
          <TabsTrigger value="messages" className="rounded-lg">
            Messages
          </TabsTrigger>
          <TabsTrigger value="analytics" className="rounded-lg">
            Analytics
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-5">
          <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
            <div className="card-elevated p-6">
              <h3 className="font-display text-base font-semibold">Campaign brief</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground whitespace-pre-wrap">
                {briefText}
              </p>
              <h3 className="mt-6 font-display text-base font-semibold">
                Deliverables specification
              </h3>
              <p className="mt-2 text-sm text-muted-foreground">
                {deliverablesSpec || "No specific deliverables entered yet."}
              </p>
            </div>
            <div className="card-elevated p-6">
              <h3 className="font-display text-base font-semibold">Campaign snapshot</h3>
              <dl className="mt-4 space-y-3 text-sm">
                {[
                  ["Creator slots", String(creatorsNeeded)],
                  ["Total applications", String(applications.length || c.applications_count || 0)],
                  ["Shortlisted", String(shortlistedApps.length)],
                  ["Accepted", String(acceptedApps.length)],
                  ["Committed budget", formatMoney(committedBudget, (c.currency as any) || "INR")],
                  ["Escrow status", c.escrow_status || "—"],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between border-b border-border pb-2">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="font-display font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="creators" className="mt-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-semibold">
                Creator Proposals &amp; Applications
              </h3>
              <p className="text-xs text-muted-foreground">
                {loadingApps
                  ? "Loading creator bids..."
                  : applications.length > 0
                    ? `${applications.length} proposals submitted from Marketplace Opportunities`
                    : "Review applications submitted by creators from the marketplace."}
              </p>
            </div>
          </div>

          {applications.length > 0 ? (
            <div className="grid gap-4 lg:grid-cols-2">
              {applications.map((app) => (
                <div key={app.id} className="card-elevated p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-3">
                      {app.creator_photo || app.avatar ? (
                        <img
                          src={app.creator_photo || app.avatar}
                          alt=""
                          className="size-12 rounded-xl object-cover"
                        />
                      ) : (
                        <div className="size-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold text-sm">
                          {(app.creator_name || app.name || "C")[0]}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <Link
                          to="/creators/$creatorId"
                          params={{ creatorId: app.creator }}
                          className="text-sm font-medium hover:text-primary"
                        >
                          {app.creator_name || app.name || "Creator"}
                        </Link>
                        <p className="truncate text-xs text-muted-foreground">
                          @{app.creator_handle || app.handle || "creator"} · Submitted{" "}
                          {app.date || (app.created_at ? app.created_at.split("T")[0] : "recently")}
                        </p>
                      </div>
                      <Badge
                        variant={
                          app.status === "ACCEPTED"
                            ? "default"
                            : app.status === "SHORTLISTED"
                              ? "secondary"
                              : app.status === "REJECTED"
                                ? "destructive"
                                : "outline"
                        }
                        className="rounded-full text-xs capitalize"
                      >
                        {app.status.toLowerCase()}
                      </Badge>
                    </div>

                    <div className="mt-3.5 rounded-xl bg-muted/40 p-3 text-xs leading-relaxed text-muted-foreground">
                      <p className="font-semibold text-foreground text-[11px] uppercase tracking-wide mb-1">
                        Creator Pitch
                      </p>
                      <p className="whitespace-pre-wrap">
                        {app.pitch_text || app.pitch || "No pitch notes included."}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Proposed Budget / Fee:</span>
                      <span className="font-display font-semibold text-sm text-foreground">
                        {formatMoney(
                          (app.proposed_fee_cents || 0) / 100 || app.fee || 0,
                          (app.currency as any) || "INR",
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Review Action Controls */}
                  <div className="mt-4 pt-3 border-t border-border flex items-center gap-2 justify-end">
                    {app.status === "ACCEPTED" ? (
                      <Button
                        asChild
                        size="sm"
                        variant="default"
                        className="rounded-xl text-xs gap-1.5"
                      >
                        <Link to="/messages">
                          <MessageSquare className="size-3.5" /> Open Collaboration Workspace
                        </Link>
                      </Button>
                    ) : (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={updateBidMutation.isPending}
                          className="rounded-xl text-xs text-muted-foreground hover:text-destructive"
                          onClick={() =>
                            updateBidMutation.mutate({ bidId: app.id, status: "REJECTED" })
                          }
                        >
                          <X className="size-3.5 mr-1" /> Decline
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={updateBidMutation.isPending}
                          className="rounded-xl text-xs"
                          onClick={() =>
                            updateBidMutation.mutate({ bidId: app.id, status: "SHORTLISTED" })
                          }
                        >
                          Shortlist
                        </Button>
                        <Button
                          size="sm"
                          variant="default"
                          disabled={updateBidMutation.isPending}
                          className="rounded-xl text-xs gap-1"
                          onClick={() =>
                            updateBidMutation.mutate({ bidId: app.id, status: "ACCEPTED" })
                          }
                        >
                          <Check className="size-3.5 mr-1" /> Accept Proposal
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-border p-10 text-center">
              <p className="font-display text-base font-semibold">No applications yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Creators browsing Opportunities in Creator Hub will submit bids and proposals here.
              </p>
            </div>
          )}
        </TabsContent>

        <TabsContent value="deliverables" className="mt-5">
          <div className="card-elevated overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Creator</th>
                  <th className="px-5 py-3">Deliverables Spec</th>
                  <th className="px-5 py-3">Committed Fee</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Deadline</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {acceptedApps.map((app) => (
                  <tr key={app.id}>
                    <td className="px-5 py-3.5 font-medium">
                      {app.creator_name || app.name || `@${app.creator_handle}`}
                    </td>
                    <td className="px-5 py-3.5 text-muted-foreground">
                      {deliverablesSpec || "As specified in campaign brief"}
                    </td>
                    <td className="px-5 py-3.5">
                      {formatMoney(
                        (app.proposed_fee_cents || 0) / 100 || app.fee || 0,
                        (app.currency as any) || "INR",
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant="secondary" className="rounded-full font-normal">
                        Accepted
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-muted-foreground">{endDate}</td>
                  </tr>
                ))}
                {acceptedApps.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-muted-foreground">
                      Accept creator proposals to track campaign deliverables here.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="messages" className="mt-5">
          <div className="card-elevated p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-display text-base font-semibold">
                  Creator Collaboration Threads
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  All campaign messaging runs in real time through the Inquiries workspace.
                </p>
              </div>
              <Button asChild className="rounded-xl">
                <Link to="/messages">
                  <MessageSquare className="size-4" /> Open Messages
                </Link>
              </Button>
            </div>

            {acceptedApps.length > 0 && (
              <div className="mt-5 divide-y divide-border rounded-xl border border-border">
                {acceptedApps.map((app) => (
                  <div
                    key={app.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                  >
                    <div>
                      <p className="font-medium">{app.creator_name || app.name}</p>
                      <p className="text-xs text-muted-foreground">@{app.creator_handle}</p>
                    </div>
                    <Button asChild size="sm" variant="outline" className="rounded-xl">
                      <Link to="/messages">
                        <MessageSquare className="size-3.5" /> Open thread
                      </Link>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="analytics" className="mt-5">
          <div className="card-elevated p-5">
            <h3 className="font-display text-base font-semibold">Applications by Status</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Live distribution of creator bids received for this campaign
            </p>
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bidBreakdownData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="status" stroke="var(--muted-foreground)" fontSize={12} />
                  <YAxis allowDecimals={false} stroke="var(--muted-foreground)" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid var(--border)",
                      background: "var(--card)",
                    }}
                  />
                  <Bar dataKey="count" fill="var(--chart-1)" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <div className="mt-6">
        <Button asChild variant="outline" className="rounded-xl">
          <Link to="/messages">
            <MessageSquare className="size-4" /> Open messages
          </Link>
        </Button>
      </div>
    </AppShell>
  );
}
