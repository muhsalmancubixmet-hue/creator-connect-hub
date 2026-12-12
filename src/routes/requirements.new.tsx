import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { CalendarDays, Eye, MapPin, Send, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { AppShell, PageHeader } from "@/components/business/AppShell";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth-context";
import { CURRENCY_CODES, useDisplayCurrency, type CurrencyCode } from "@/lib/currency";
import {
  createBusinessRequirement,
  getTaxonomyCategories,
  getTaxonomyLocations,
} from "@/lib/business-api";
import {
  CATEGORIES,
  LANGUAGES,
  PLATFORMS,
  SERVICES,
  formatFollowers,
  formatMoney,
} from "@/data/mock";

export const Route = createFileRoute("/requirements/new")({
  head: () => ({
    meta: [
      { title: "Create Requirement — Influencers.com Business" },
      {
        name: "description",
        content:
          "Publish a creator brief with deliverables, budget, timelines and audience requirements.",
      },
      { property: "og:title", content: "Create Requirement — Influencers.com Business" },
      { property: "og:description", content: "Publish a creator brief in a few minutes." },
    ],
  }),
  component: NewRequirement,
});

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card-elevated p-5 lg:p-6">
      <h2 className="font-display text-base font-semibold">{title}</h2>
      <Separator className="my-4" />
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </div>
  );
}

function NewRequirement() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { business } = useAuth();
  const displayCurrency = useDisplayCurrency();

  const { data: backendCategories = [] } = useQuery({
    queryKey: ["taxonomy-categories"],
    queryFn: getTaxonomyCategories,
  });

  const { data: backendLocations = [] } = useQuery({
    queryKey: ["taxonomy-locations"],
    queryFn: () => getTaxonomyLocations(),
  });

  const availableCategories =
    backendCategories.length > 0
      ? Array.from(new Set(backendCategories.map((c) => c.name)))
      : CATEGORIES;

  const availableLocations = backendLocations.map((l) => ({
    name: l.name,
    fullPath: l.full_path,
  }));

  const [form, setForm] = useState({
    title: "",
    description: "",
    category: availableCategories[0] || "Food",
    location: "",
    language: "English",
    platforms: ["Instagram"] as string[],
    creatorsNeeded: 1,
    minFollowers: 10000,
    minEngagement: 3,
    deliverables: ["Reel"] as string[],
    minBudget: 15000,
    maxBudget: 30000,
    currency: displayCurrency as CurrencyCode,
    startDate: "",
    deadline: "",
    instructions: "",
  });

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((prev) => {
      const next = { ...prev };
      if (k === "title") delete next.title;
      if (k === "description") delete next.description;
      if (k === "minBudget" || k === "maxBudget") delete next.budget;
      if (k === "startDate" || k === "deadline") delete next.dates;
      return next;
    });
  };
  const toggle = (k: "platforms" | "deliverables", v: string) => {
    setForm((f) => ({
      ...f,
      [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v],
    }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next[k];
      return next;
    });
  };

  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<
    Partial<Record<"title" | "description" | "platforms" | "deliverables" | "budget" | "dates", string>>
  >({});

  const handlePublish = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const nextErrors: typeof errors = {};
    if (!form.title.trim()) nextErrors.title = "Please enter a requirement title.";
    if (!form.description.trim())
      nextErrors.description = "Please enter a description for creators.";
    if (form.platforms.length === 0) nextErrors.platforms = "Select at least one platform.";
    if (form.deliverables.length === 0)
      nextErrors.deliverables = "Select at least one deliverable.";

    const minB = Math.max(0, Number(form.minBudget) || 0);
    const maxB = Math.max(0, Number(form.maxBudget) || 0);
    if (maxB < minB) {
      nextErrors.budget = "Max budget must be greater than or equal to min budget.";
    }
    if (form.startDate && form.deadline && form.deadline < form.startDate) {
      nextErrors.dates = "Deadline must be on or after the start date.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      toast.error(Object.values(nextErrors)[0] || "Please check highlighted fields.");
      return;
    }
    setErrors({});

    setSubmitting(true);
    try {
      await createBusinessRequirement({
        title: form.title.trim(),
        category: form.category,
        language: form.language,
        platforms: form.platforms,
        deliverables: form.deliverables,
        min_budget: minB,
        max_budget: maxB,
        currency: form.currency,
        creators_needed: Math.max(1, Number(form.creatorsNeeded) || 1),
        min_followers: Math.max(0, Number(form.minFollowers) || 0),
        min_engagement: Math.max(0, Number(form.minEngagement) || 0),
        location_text: form.location.trim(),
        ...(form.startDate ? { start_date: form.startDate } : {}),
        ...(form.deadline ? { deadline: form.deadline } : {}),
        ...(form.instructions.trim() ? { instructions: form.instructions.trim() } : {}),
        description: form.description.trim(),
      });
      await queryClient.invalidateQueries({ queryKey: ["business-requirements"] });
      toast.success("Requirement published to marketplace!");
      navigate({ to: "/requirements" });
    } catch (err: any) {
      toast.error("Failed to publish requirement: " + (err.response?.data?.detail || err.message));
    } finally {
      setSubmitting(false);
    }
  };

  const brandName = business?.company_name || "Your Brand";
  const brandType = business?.business_type || "Brand Workspace";
  const brandLogo = business?.logo_url || "";
  const brandInitials = brandName.slice(0, 2).toUpperCase();

  return (
    <AppShell>
      <PageHeader
        title="Create Requirement"
        subtitle="Describe the collaboration and matching creators will apply."
        actions={
          <Button asChild variant="outline" className="rounded-xl">
            <Link to="/requirements">Cancel</Link>
          </Button>
        }
      />

      <form onSubmit={handlePublish} noValidate className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="min-w-0 space-y-5">
          <Section title="Basic information">
            <div className="sm:col-span-2">
              <Label htmlFor="title">Requirement title</Label>
              <Input
                id="title"
                required
                aria-invalid={Boolean(errors.title)}
                value={form.title}
                onChange={(e) => set("title", e.target.value)}
                placeholder="e.g. Product Launch Reel Series"
                className="mt-1.5 rounded-xl"
              />
              {errors.title && (
                <p role="alert" className="mt-1 text-xs text-destructive">
                  {errors.title}
                </p>
              )}
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="desc">Description</Label>
              <Textarea
                id="desc"
                required
                aria-invalid={Boolean(errors.description)}
                rows={5}
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
                placeholder="Describe campaign goals, target audience, and what you're looking for..."
                className="mt-1.5 rounded-xl"
              />
              {errors.description && (
                <p role="alert" className="mt-1 text-xs text-destructive">
                  {errors.description}
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="req-category">Category</Label>
              <Select value={form.category} onValueChange={(v) => set("category", v)}>
                <SelectTrigger id="req-category" className="mt-1.5 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {availableCategories.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="locInput">Target Location</Label>
              <Input
                id="locInput"
                list="location-list"
                value={form.location}
                onChange={(e) => set("location", e.target.value)}
                placeholder="City, Region or Worldwide"
                className="mt-1.5 rounded-xl"
              />
              <datalist id="location-list">
                {availableLocations.map((loc, i) => (
                  <option key={`${loc.name}-${i}`} value={loc.fullPath || loc.name}>
                    {loc.fullPath || loc.name}
                  </option>
                ))}
              </datalist>
            </div>
            <div>
              <Label htmlFor="req-language">Language</Label>
              <Select value={form.language} onValueChange={(v) => set("language", v)}>
                <SelectTrigger id="req-language" className="mt-1.5 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </Section>

          <Section title="Creator requirements">
            <div className="sm:col-span-2">
              <Label>Platforms</Label>
              <div
                className="mt-2 flex flex-wrap gap-2"
                aria-invalid={Boolean(errors.platforms)}
              >
                {PLATFORMS.map((p) => (
                  <label
                    key={p}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm"
                  >
                    <Checkbox
                      checked={form.platforms.includes(p)}
                      onCheckedChange={() => toggle("platforms", p)}
                    />
                    {p}
                  </label>
                ))}
              </div>
              {errors.platforms && (
                <p role="alert" className="mt-1 text-xs text-destructive">
                  {errors.platforms}
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="count">Number of influencers</Label>
              <Input
                id="count"
                type="number"
                min={1}
                value={form.creatorsNeeded}
                onChange={(e) => set("creatorsNeeded", Number(e.target.value))}
                className="mt-1.5 rounded-xl"
              />
            </div>
            <div>
              <Label htmlFor="minf">Minimum followers</Label>
              <Input
                id="minf"
                type="number"
                min={0}
                step={1000}
                value={form.minFollowers}
                onChange={(e) => set("minFollowers", Number(e.target.value))}
                className="mt-1.5 rounded-xl"
              />
            </div>
            <div>
              <Label htmlFor="mine">Minimum engagement (%)</Label>
              <Input
                id="mine"
                type="number"
                min={0}
                step={0.5}
                value={form.minEngagement}
                onChange={(e) => set("minEngagement", Number(e.target.value))}
                className="mt-1.5 rounded-xl"
              />
            </div>
          </Section>

          <Section title="Campaign requirements">
            <div className="sm:col-span-2">
              <Label>Deliverables</Label>
              <div
                className="mt-2 flex flex-wrap gap-2"
                aria-invalid={Boolean(errors.deliverables)}
              >
                {SERVICES.map((s) => (
                  <label
                    key={s}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm"
                  >
                    <Checkbox
                      checked={form.deliverables.includes(s)}
                      onCheckedChange={() => toggle("deliverables", s)}
                    />
                    {s}
                  </label>
                ))}
              </div>
              {errors.deliverables && (
                <p role="alert" className="mt-1 text-xs text-destructive">
                  {errors.deliverables}
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="req-currency">Currency</Label>
              <Select
                value={form.currency}
                onValueChange={(v) => set("currency", v as CurrencyCode)}
              >
                <SelectTrigger id="req-currency" className="mt-1.5 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCY_CODES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="minBudget">Min budget ({form.currency})</Label>
                <Input
                  id="minBudget"
                  type="number"
                  min={0}
                  step={500}
                  aria-invalid={Boolean(errors.budget)}
                  value={form.minBudget}
                  onChange={(e) => set("minBudget", Number(e.target.value))}
                  className="mt-1.5 rounded-xl"
                />
              </div>
              <div>
                <Label htmlFor="maxBudget">Max budget ({form.currency})</Label>
                <Input
                  id="maxBudget"
                  type="number"
                  min={0}
                  step={500}
                  aria-invalid={Boolean(errors.budget)}
                  value={form.maxBudget}
                  onChange={(e) => set("maxBudget", Number(e.target.value))}
                  className="mt-1.5 rounded-xl"
                />
              </div>
              {errors.budget && (
                <p role="alert" className="sm:col-span-2 text-xs text-destructive">
                  {errors.budget}
                </p>
              )}
            </div>
            <div className="sm:col-span-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="start">Start date</Label>
                <Input
                  id="start"
                  type="date"
                  aria-invalid={Boolean(errors.dates)}
                  value={form.startDate}
                  onChange={(e) => set("startDate", e.target.value)}
                  className="mt-1.5 rounded-xl"
                />
              </div>
              <div>
                <Label htmlFor="end">Deadline</Label>
                <Input
                  id="end"
                  type="date"
                  aria-invalid={Boolean(errors.dates)}
                  value={form.deadline}
                  onChange={(e) => set("deadline", e.target.value)}
                  className="mt-1.5 rounded-xl"
                />
              </div>
              {errors.dates && (
                <p role="alert" className="sm:col-span-2 text-xs text-destructive">
                  {errors.dates}
                </p>
              )}
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="inst">Additional instructions</Label>
              <Textarea
                id="inst"
                rows={3}
                value={form.instructions}
                onChange={(e) => set("instructions", e.target.value)}
                placeholder="Any specific talking points, hashtags, or scheduling notes..."
                className="mt-1.5 rounded-xl"
              />
            </div>
          </Section>

          <div className="xl:hidden">
            <Button
              type="submit"
              className="w-full rounded-xl"
              size="lg"
              disabled={submitting}
            >
              <Send className="size-4" /> {submitting ? "Publishing..." : "Publish Requirement"}
            </Button>
          </div>
        </div>

        <div className="min-w-0">
          <div className="card-elevated sticky top-24 overflow-hidden">
            <div className="flex items-center gap-2 border-b border-border px-5 py-3 text-sm font-medium text-muted-foreground">
              <Eye className="size-4" /> Live preview
            </div>
            <div className="p-5">
              <div className="flex items-center gap-3">
                <Avatar className="size-11 rounded-xl">
                  <AvatarImage src={brandLogo} alt={brandName} className="object-cover" />
                  <AvatarFallback className="rounded-xl text-xs font-semibold">
                    {brandInitials}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="text-sm font-medium">{brandName}</p>
                  <p className="text-xs text-muted-foreground">{brandType}</p>
                </div>
              </div>
              <h3 className="mt-4 font-display text-lg font-semibold">
                {form.title || "Untitled requirement"}
              </h3>
              <p className="mt-2 text-sm text-muted-foreground">
                {form.description || "Your brief description will appear here."}
              </p>

              <div className="mt-4 flex flex-wrap gap-1.5">
                <Badge className="rounded-full bg-primary/10 text-primary">{form.category}</Badge>
                <Badge variant="secondary" className="rounded-full">
                  {form.language}
                </Badge>
                {form.platforms.map((p) => (
                  <Badge key={p} variant="secondary" className="rounded-full">
                    {p}
                  </Badge>
                ))}
              </div>

              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <MapPin className="size-4 shrink-0" />{" "}
                  <span className="min-w-0 break-words">{form.location || "Worldwide"}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Users className="size-4 shrink-0" />{" "}
                  <span className="min-w-0 break-words">
                    {form.creatorsNeeded} creators · {formatFollowers(form.minFollowers)}+ followers ·{" "}
                    {form.minEngagement}%+ engagement
                  </span>
                </div>
                {(form.startDate || form.deadline) && (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <CalendarDays className="size-4 shrink-0" />{" "}
                    <span className="min-w-0 break-words">
                      {form.startDate || "Immediate"} → {form.deadline || "Open"}
                    </span>
                  </div>
                )}
              </dl>

              <div className="mt-4 rounded-2xl bg-secondary/60 p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  Budget Range
                </p>
                <p className="font-display text-xl font-semibold">
                  {formatMoney(form.minBudget, form.currency)} –{" "}
                  {formatMoney(Math.max(form.minBudget, form.maxBudget), form.currency)}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  Deliverables: {form.deliverables.join(", ") || "—"}
                </p>
              </div>

              <Button
                type="submit"
                className="mt-5 w-full rounded-xl"
                size="lg"
                disabled={submitting}
              >
                <Send className="size-4" /> {submitting ? "Publishing..." : "Publish Requirement"}
              </Button>
            </div>
          </div>
        </div>
      </form>
    </AppShell>
  );
}
