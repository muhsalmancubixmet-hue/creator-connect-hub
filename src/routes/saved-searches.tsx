import { createFileRoute, Link } from "@tanstack/react-router";
import { Bell, Loader2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { AppShell, PageHeader } from "@/components/business/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Switch } from "@/components/ui/switch";
import { formatFollowers } from "@/data/mock";
import { formatMoney, useDisplayCurrency } from "@/lib/currency";
import {
  createBusinessSavedSearch,
  getBusinessSavedSearches,
  updateBusinessSavedSearch,
  deleteBusinessSavedSearch,
  toggleSavedSearchNotify,
  type SavedSearchData,
} from "@/lib/business-api";

export const Route = createFileRoute("/saved-searches")({
  head: () => ({
    meta: [
      { title: "Saved Searches — Influencers.com Business" },
      {
        name: "description",
        content:
          "Save creator search configurations and get notified when new matching creators join.",
      },
      { property: "og:title", content: "Saved Searches — Influencers.com Business" },
      { property: "og:description", content: "Reusable creator searches with new-match alerts." },
    ],
  }),
  component: SavedSearches,
});

function buildDiscoverSearchParams(s: SavedSearchData) {
  const f = s.filters || {};
  const categories = s.categories?.length ? s.categories : f.categories || [];
  const locations = s.locations?.length ? s.locations : f.locations || [];
  const languages = s.languages?.length ? s.languages : f.languages || [];
  const platforms = s.platforms?.length ? s.platforms : f.platforms || [];
  const followers = s.followers || f.followers;
  const budget = s.budget || f.budget;
  const minEngagement = s.minEngagement ?? f.minEngagement;
  const query = typeof f["query"] === "string" ? f["query"] : "";

  return {
    ...(query ? { q: query } : {}),
    ...(categories.length ? { category: categories.join(",") } : {}),
    ...(locations.length ? { location: locations.join(",") } : {}),
    ...(languages.length ? { language: languages.join(",") } : {}),
    ...(platforms.length ? { platform: platforms.join(",") } : {}),
    ...(followers?.[0] ? { minFollowers: followers[0] } : {}),
    ...(followers?.[1] ? { maxFollowers: followers[1] } : {}),
    ...(minEngagement ? { minEngagement } : {}),
    ...(budget?.[0] ? { minBudget: budget[0] } : {}),
    ...(budget?.[1] ? { maxBudget: budget[1] } : {}),
  };
}

function SavedSearches() {
  useDisplayCurrency();
  const queryClient = useQueryClient();
  const [mounted, setMounted] = useState(false);

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSearch, setEditingSearch] = useState<SavedSearchData | null>(null);
  const [formName, setFormName] = useState("");
  const [formQuery, setFormQuery] = useState("");
  const [formCategory, setFormCategory] = useState("");
  const [formLocation, setFormLocation] = useState("");
  const [formNotify, setFormNotify] = useState(true);

  useEffect(() => {
    setMounted(true);
  }, []);

  const { data: searches = [], isLoading } = useQuery({
    queryKey: ["business-saved-searches"],
    queryFn: getBusinessSavedSearches,
  });

  const openCreateModal = () => {
    setEditingSearch(null);
    setFormName("");
    setFormQuery("");
    setFormCategory("");
    setFormLocation("");
    setFormNotify(true);
    setModalOpen(true);
  };

  const openEditModal = (s: SavedSearchData) => {
    setEditingSearch(s);
    setFormName(s.name);
    setFormQuery(typeof s.filters?.["query"] === "string" ? s.filters["query"] : "");
    setFormCategory((s.categories || s.filters?.categories || []).join(", "));
    setFormLocation((s.locations || s.filters?.locations || []).join(", "));
    setFormNotify(s.notify_enabled ?? s.notify ?? true);
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const split = (str: string) =>
        str
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean);
      const filtersPayload = {
        ...(editingSearch?.filters || {}),
        ...(formQuery.trim() ? { query: formQuery.trim() } : { query: "" }),
        categories: split(formCategory),
        locations: split(formLocation),
      };
      if (editingSearch) {
        return await updateBusinessSavedSearch(editingSearch.id, {
          name: formName.trim(),
          notify: formNotify,
          filters: filtersPayload,
        });
      }
      return await createBusinessSavedSearch({
        name: formName.trim(),
        notify: formNotify,
        filters: filtersPayload,
      });
    },
    onSuccess: () => {
      toast.success(editingSearch ? "Saved search updated" : "Saved search created");
      queryClient.invalidateQueries({ queryKey: ["business-saved-searches"] });
      setModalOpen(false);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || "Failed to save search.");
    },
  });

  const toggleNotifyMutation = useMutation({
    mutationFn: async ({ id, notify }: { id: string; notify: boolean }) => {
      return await toggleSavedSearchNotify(id, notify);
    },
    onSuccess: (data) => {
      toast.success(data.detail);
      queryClient.invalidateQueries({ queryKey: ["business-saved-searches"] });
    },
    onError: (err: any) => {
      toast.error(
        "Failed to update notification setting: " + (err.response?.data?.detail || err.message),
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async ({ id }: { id: string; name: string }) => {
      await deleteBusinessSavedSearch(id);
    },
    onSuccess: (_, variables) => {
      toast.success(`Saved search "${variables.name}" removed`);
      queryClient.invalidateQueries({ queryKey: ["business-saved-searches"] });
    },
    onError: (err: any) => {
      toast.error("Failed to delete saved search: " + (err.response?.data?.detail || err.message));
    },
  });

  const handleDelete = (id: string, name: string) => {
    deleteMutation.mutate({ id, name });
  };

  const handleToggleNotify = (id: string, notify: boolean) => {
    toggleNotifyMutation.mutate({ id, notify });
  };

  return (
    <AppShell>
      <PageHeader
        title="Saved Searches"
        subtitle="Reusable discovery filters with alerts for new matching creators."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="rounded-xl" onClick={openCreateModal}>
              <Plus className="size-4" /> Quick create
            </Button>
            <Button asChild className="rounded-xl">
              <Link to="/discover">
                <Search className="size-4" /> New search
              </Link>
            </Button>
          </div>
        }
      />

      {isLoading ? (
        <div className="flex h-48 items-center justify-center">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      ) : searches.length === 0 ? (
        <div className="card-elevated p-8 text-center max-w-lg mx-auto space-y-3">
          <div className="size-12 rounded-2xl bg-secondary mx-auto grid place-items-center text-muted-foreground">
            <Search className="size-6" />
          </div>
          <h3 className="font-display font-semibold text-base">No saved searches yet</h3>
          <p className="text-xs text-muted-foreground">
            Save custom creator search configurations and receive alerts as soon as new matching
            creators join.
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <Button variant="outline" className="rounded-xl" onClick={openCreateModal}>
              Create Saved Search
            </Button>
            <Button asChild className="rounded-xl">
              <Link to="/discover">Discover Creators</Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {searches.map((s) => {
            const tags = Array.from(
              new Set([
                ...(s.categories || s.filters?.categories || []),
                ...(s.locations || s.filters?.locations || []),
                ...(s.languages || s.filters?.languages || []),
                ...(s.platforms || s.filters?.platforms || []),
              ]),
            );
            const discoverSearch = buildDiscoverSearchParams(s);

            return (
              <div key={s.id} className="card-elevated p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-semibold">{s.name}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {(s.newMatches ?? s.new_matches_count ?? 0) > 0
                        ? `${s.newMatches ?? s.new_matches_count} new creators since you last checked`
                        : "No new matches"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(s.newMatches ?? s.new_matches_count ?? 0) > 0 && (
                      <Badge className="rounded-full bg-accent text-accent-foreground">
                        {s.newMatches ?? s.new_matches_count} new
                      </Badge>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 rounded-lg"
                      onClick={() => openEditModal(s)}
                      title="Edit saved search"
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {tags.map((t, idx) => (
                    <Badge
                      key={`${t}-${idx}`}
                      variant="secondary"
                      className="rounded-full font-normal"
                    >
                      {t}
                    </Badge>
                  ))}
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-3 text-xs text-muted-foreground">
                  <div>
                    Followers:{" "}
                    <span className="font-medium text-foreground">
                      {s.followers?.[0] != null ? formatFollowers(s.followers[0]) : "0"}–
                      {s.followers?.[1] != null ? formatFollowers(s.followers[1]) : "Any"}
                    </span>
                  </div>
                  <div>
                    Engagement:{" "}
                    <span className="font-medium text-foreground">{s.minEngagement ?? 0}%+</span>
                  </div>
                  <div className="col-span-2">
                    Budget:{" "}
                    <span className="font-medium text-foreground">
                      {s.budget?.[0] != null ? formatMoney(s.budget[0], "INR") : "0"} –{" "}
                      {s.budget?.[1] != null ? formatMoney(s.budget[1], "INR") : "Any"}
                    </span>
                  </div>
                </dl>

                <div className="mt-4 flex items-center justify-between rounded-xl bg-secondary/60 px-4 py-3">
                  <Label
                    htmlFor={`notify-${s.id}`}
                    className="inline-flex items-center gap-2 text-sm font-normal cursor-pointer"
                  >
                    <Bell className="size-4 text-primary" /> Notify me about new matching creators
                  </Label>
                  {mounted ? (
                    <Switch
                      id={`notify-${s.id}`}
                      checked={s.notify_enabled ?? s.notify ?? true}
                      disabled={toggleNotifyMutation.isPending}
                      onCheckedChange={(checked) => handleToggleNotify(s.id, checked)}
                    />
                  ) : (
                    <div className="h-5 w-9 rounded-full bg-input" />
                  )}
                </div>

                <div className="mt-4 flex gap-2">
                  <Button asChild className="flex-1 rounded-xl">
                    <Link to="/discover" search={discoverSearch}>
                      Run search
                    </Link>
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={deleteMutation.isPending}
                    className="rounded-xl text-destructive hover:text-destructive"
                    onClick={() => handleDelete(s.id, s.name)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!formName.trim()) {
                toast.error("Name is required.");
                return;
              }
              saveMutation.mutate();
            }}
          >
            <DialogHeader>
              <DialogTitle>
                {editingSearch ? "Edit Saved Search" : "Create Saved Search"}
              </DialogTitle>
              <DialogDescription>
                Configure a reusable creator discovery preset and alert preference.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div>
                <Label htmlFor="ss-name">Search Name *</Label>
                <Input
                  id="ss-name"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Lifestyle Creators in Mumbai"
                  className="mt-1.5 rounded-xl"
                />
              </div>
              <div>
                <Label htmlFor="ss-query">Keyword Query</Label>
                <Input
                  id="ss-query"
                  value={formQuery}
                  onChange={(e) => setFormQuery(e.target.value)}
                  placeholder="Optional search keyword"
                  className="mt-1.5 rounded-xl"
                />
              </div>
              <div>
                <Label htmlFor="ss-cats">Categories (comma-separated)</Label>
                <Input
                  id="ss-cats"
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  placeholder="e.g. Food, Lifestyle"
                  className="mt-1.5 rounded-xl"
                />
              </div>
              <div>
                <Label htmlFor="ss-locs">Locations (comma-separated)</Label>
                <Input
                  id="ss-locs"
                  value={formLocation}
                  onChange={(e) => setFormLocation(e.target.value)}
                  placeholder="e.g. Kochi, Bengaluru"
                  className="mt-1.5 rounded-xl"
                />
              </div>
              <label className="flex cursor-pointer items-center gap-2.5 text-sm">
                <Checkbox checked={formNotify} onCheckedChange={(v) => setFormNotify(Boolean(v))} />
                <span>Notify me about new matching creators</span>
              </label>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="rounded-xl"
                disabled={saveMutation.isPending || !formName.trim()}
              >
                {saveMutation.isPending ? "Saving..." : "Save"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
