import { createFileRoute, Link } from "@tanstack/react-router";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import {
  AlertCircle,
  BookmarkPlus,
  ChevronLeft,
  ChevronRight,
  Globe2,
  GitCompareArrows,
  LayoutGrid,
  Map as MapIcon,
  RefreshCw,
  Search,
  SearchX,
  SplitSquareHorizontal,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";

import {
  createBusinessSavedSearch,
  getDiscoverCreators,
  getTaxonomyCategories,
  getTaxonomyLocations,
  mapBackendCreatorToCreator,
} from "@/lib/business-api";
import { AppShell, PageHeader } from "@/components/business/AppShell";
import { CreatorGrid } from "@/components/business/CreatorCard";
import { EmptyState, LoadingSkeleton } from "@/components/business/common";
import {
  applyFilters,
  BUDGET_MAX_USD,
  defaultFilters,
  FilterDrawer,
  FilterPanel,
  type Filters,
  type SortKey,
} from "@/components/business/FilterPanel";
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
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { CreatorMap } from "@/components/business/CreatorMap";
import { CreatorCard } from "@/components/business/CreatorCard";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const splitList = (val?: string) =>
  val
    ? val
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

const searchSchema = z.object({
  q: fallback(z.string(), "").optional(),
  category: fallback(z.string(), "").optional(),
  location: fallback(z.string(), "").optional(),
  language: fallback(z.string(), "").optional(),
  platform: fallback(z.string(), "").optional(),
  minFollowers: fallback(z.coerce.number(), 0).optional(),
  maxFollowers: fallback(z.coerce.number(), 1000000).optional(),
  minEngagement: fallback(z.coerce.number(), 0).optional(),
  minBudget: fallback(z.coerce.number(), 0).optional(),
  maxBudget: fallback(z.coerce.number(), BUDGET_MAX_USD).optional(),
  sort: fallback(
    z.enum(["relevance", "followers", "engagement", "price", "recent"]),
    "relevance",
  ).optional(),
  page: fallback(z.coerce.number().int().min(1), 1).optional(),
});

export const Route = createFileRoute("/discover")({
  validateSearch: zodValidator(searchSchema),
  head: () => ({
    meta: [
      { title: "Discover Influencers — Influencers.com Business" },
      {
        name: "description",
        content:
          "Discover influencers anywhere in the world — filter by country, city, radius, category, language, platform, followers, engagement and budget.",
      },
      { property: "og:title", content: "Discover Influencers — Influencers.com Business" },
      {
        property: "og:description",
        content: "Discover creators worldwide by location, category, platform and budget.",
      },
    ],
  }),
  component: Discover,
});

function buildFiltersFromSearch(search: z.infer<typeof searchSchema>): Filters {
  return {
    ...defaultFilters,
    query: search.q || "",
    categories: splitList(search.category),
    cities: splitList(search.location),
    languages: splitList(search.language),
    platforms: splitList(search.platform),
    followers: [
      search.minFollowers ?? 0,
      search.maxFollowers && search.maxFollowers > 0 ? search.maxFollowers : 1000000,
    ],
    minEngagement: search.minEngagement ?? 0,
    budget: [
      search.minBudget ?? 0,
      search.maxBudget && search.maxBudget > 0 ? search.maxBudget : BUDGET_MAX_USD,
    ],
  };
}

function Discover() {
  const searchParams = Route.useSearch();
  const queryClient = useQueryClient();

  const [filters, setFilters] = useState<Filters>(() => buildFiltersFromSearch(searchParams));
  const [sort, setSort] = useState<SortKey>(searchParams.sort || "relevance");
  const [page, setPage] = useState<number>(searchParams.page || 1);
  const [selected, setSelected] = useState<string[]>([]);
  const [view, setView] = useState<"list" | "map" | "split">("split");
  const [focusId, setFocusId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setView("list");
    }
  }, []);

  // Save search dialog
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [saveNotify, setSaveNotify] = useState(true);

  useEffect(() => {
    setFilters(buildFiltersFromSearch(searchParams));
    setSort(searchParams.sort || "relevance");
    setPage(searchParams.page || 1);
  }, [
    searchParams.q,
    searchParams.category,
    searchParams.location,
    searchParams.language,
    searchParams.platform,
    searchParams.minFollowers,
    searchParams.maxFollowers,
    searchParams.minEngagement,
    searchParams.minBudget,
    searchParams.maxBudget,
    searchParams.sort,
    searchParams.page,
  ]);

  const handleFiltersChange = (next: Filters) => {
    setFilters(next);
    setPage(1);
  };

  const handleResetFilters = () => {
    setFilters(defaultFilters);
    setPage(1);
  };

  const { data: taxonomyCategories = [] } = useQuery({
    queryKey: ["taxonomy-categories"],
    queryFn: getTaxonomyCategories,
    staleTime: 60000,
  });

  const { data: taxonomyLocations = [] } = useQuery({
    queryKey: ["taxonomy-locations"],
    queryFn: () => getTaxonomyLocations(),
    staleTime: 60000,
  });

  const locationFilters = useMemo(
    () => [
      ...filters.cities,
      ...filters.regions,
      ...filters.countries,
      ...(filters.near?.label ? [filters.near.label] : []),
    ],
    [filters.cities, filters.regions, filters.countries, filters.near],
  );

  const {
    data: discoverResponse,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: [
      "creators",
      filters.query,
      filters.categories,
      locationFilters,
      filters.languages,
      filters.platforms,
      filters.services,
      filters.followers,
      filters.minEngagement,
      filters.budget,
      filters.verifiedOnly,
      sort,
      page,
    ],
    queryFn: async () => {
      const payload: Parameters<typeof getDiscoverCreators>[0] = {
        ...(filters.query ? { search: filters.query } : {}),
        ...(filters.categories.length ? { categories: filters.categories } : {}),
        ...(locationFilters.length ? { locations: locationFilters } : {}),
        ...(filters.languages.length ? { languages: filters.languages } : {}),
        ...(filters.platforms.length ? { platforms: filters.platforms } : {}),
        ...(filters.services.length ? { services: filters.services } : {}),
        ...(filters.followers[0] > 0 ? { min_followers: filters.followers[0] } : {}),
        ...(filters.followers[1] < 1000000 ? { max_followers: filters.followers[1] } : {}),
        ...(filters.minEngagement > 0 ? { min_engagement: filters.minEngagement } : {}),
        ...(filters.budget[0] > 0 ? { min_budget: filters.budget[0] } : {}),
        ...(filters.budget[1] < BUDGET_MAX_USD ? { max_budget: filters.budget[1] } : {}),
        ...(filters.verifiedOnly ? { verified_only: true } : {}),
        sort,
        page,
      };
      const res = await getDiscoverCreators(payload);
      return {
        count: res.count ?? (res.results || []).length,
        hasNext: Boolean(res.next),
        hasPrev: Boolean(res.previous) || page > 1,
        creators: (res.results || []).map(mapBackendCreatorToCreator),
      };
    },
  });

  const apiCreators = discoverResponse?.creators || [];
  const results = useMemo(
    () => applyFilters(apiCreators, filters, sort),
    [apiCreators, filters, sort],
  );

  const saveSearchMutation = useMutation({
    mutationFn: () =>
      createBusinessSavedSearch({
        name: saveName.trim(),
        notify: saveNotify,
        filters: {
          query: filters.query,
          categories: filters.categories,
          locations: locationFilters,
          languages: filters.languages,
          platforms: filters.platforms,
          services: filters.services,
          followers: filters.followers,
          budget: filters.budget,
          minEngagement: filters.minEngagement,
          verifiedOnly: filters.verifiedOnly,
        },
      }),
    onSuccess: (saved) => {
      toast.success(`Saved search "${saved.name}" created!`);
      queryClient.invalidateQueries({ queryKey: ["business-saved-searches"] });
      setSaveOpen(false);
      setSaveName("");
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || "Failed to save search.");
    },
  });

  const toggleSelect = (id: string) =>
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 4 ? [...prev, id] : prev,
    );

  return (
    <AppShell>
      <PageHeader
        title="Discover Influencers"
        subtitle="Discover verified creators worldwide by location, category, platform, and budget."
        actions={
          <Button
            variant="outline"
            className="rounded-xl"
            onClick={() => {
              setSaveName(
                filters.query ||
                  filters.categories[0] ||
                  locationFilters[0] ||
                  "Custom Creator Search",
              );
              setSaveOpen(true);
            }}
          >
            <BookmarkPlus className="size-4" /> Save search
          </Button>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[288px_1fr]">
        <aside className="hidden xl:block">
          <div className="card-elevated sticky top-24 max-h-[calc(100vh-8rem)] overflow-y-auto p-5 scrollbar-thin">
            <FilterPanel
              filters={filters}
              onChange={handleFiltersChange}
              onReset={handleResetFilters}
              creators={apiCreators}
              taxonomyLocations={taxonomyLocations}
              taxonomyCategories={taxonomyCategories}
            />
          </div>
        </aside>

        <div className="min-w-0">
          <div className="card-elevated flex flex-wrap items-center gap-3 p-3">
            <div className="relative w-full min-w-0 flex-1 sm:w-auto sm:min-w-[220px]">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={filters.query}
                onChange={(e) => handleFiltersChange({ ...filters, query: e.target.value })}
                aria-label="Search creators"
                placeholder="Search by name, category, location, keyword or service"
                className="h-11 rounded-xl border-transparent bg-secondary/60 pl-9 pr-9"
              />
              {filters.query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => handleFiltersChange({ ...filters, query: "" })}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
            <FilterDrawer
              filters={filters}
              onChange={handleFiltersChange}
              onReset={handleResetFilters}
              creators={apiCreators}
              taxonomyLocations={taxonomyLocations}
              taxonomyCategories={taxonomyCategories}
            />
            <ToggleGroup
              type="single"
              value={view}
              onValueChange={(v) => v && setView(v as typeof view)}
              className="rounded-xl bg-secondary/60 p-1"
            >
              <ToggleGroupItem value="list" aria-label="List view" className="rounded-lg">
                <LayoutGrid className="size-4" />
              </ToggleGroupItem>
              <ToggleGroupItem
                value="split"
                aria-label="Split view"
                className="hidden rounded-lg md:inline-flex"
              >
                <SplitSquareHorizontal className="size-4" />
              </ToggleGroupItem>
              <ToggleGroupItem value="map" aria-label="Map view" className="rounded-lg">
                <MapIcon className="size-4" />
              </ToggleGroupItem>
            </ToggleGroup>
            <Select
              value={sort}
              onValueChange={(v) => {
                setSort(v as SortKey);
                setPage(1);
              }}
            >
              <SelectTrigger
                aria-label="Sort creators"
                className="h-11 min-w-[140px] flex-1 rounded-xl sm:w-[168px] sm:flex-none"
              >
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="relevance">Relevance</SelectItem>
                <SelectItem value="followers">Followers</SelectItem>
                <SelectItem value="engagement">Engagement</SelectItem>
                <SelectItem value="price">Price</SelectItem>
                <SelectItem value="recent">Recently active</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {isLoading ? (
                "Searching creators…"
              ) : (
                <>
                  Showing <span className="font-semibold text-foreground">{results.length}</span>{" "}
                  {results.length === 1 ? "creator" : "creators"}
                  {discoverResponse?.count && discoverResponse.count > results.length
                    ? ` of ${discoverResponse.count}`
                    : ""}
                </>
              )}
            </p>
            {selected.length > 0 && (
              <Button asChild className="rounded-xl">
                <Link to="/compare" search={{ ids: selected.join(",") }}>
                  <GitCompareArrows className="size-4" /> Compare {selected.length}
                </Link>
              </Button>
            )}
          </div>

          {view !== "list" && (
            <div className="mt-4">
              <CreatorMap
                creators={results}
                center={filters.near}
                radiusKm={filters.near ? filters.radiusKm : 0}
                selectedId={focusId}
                onSelect={setFocusId}
                className={
                  view === "map"
                    ? "relative isolate h-[65vh] overflow-hidden rounded-2xl border border-border"
                    : "relative isolate h-[300px] overflow-hidden rounded-2xl border border-border lg:h-[380px]"
                }
              />
              <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Globe2 className="size-3.5" /> Zoom, pan and tap a creator. Nearby creators cluster
                automatically.
              </p>
              {focusId && results.find((c) => c.id === focusId) && (
                <div className="relative mt-3 max-w-sm">
                  <button
                    type="button"
                    aria-label="Close creator preview"
                    onClick={() => setFocusId(null)}
                    className="absolute right-2.5 top-2.5 z-10 grid size-7 place-items-center rounded-full bg-card/90 text-muted-foreground shadow-soft backdrop-blur hover:text-foreground"
                  >
                    <X className="size-4" />
                  </button>
                  <CreatorCard creator={results.find((c) => c.id === focusId)!} />
                </div>
              )}
            </div>
          )}

          <div className={view === "map" ? "hidden" : "mt-4"}>
            {isError ? (
              <EmptyState
                icon={<AlertCircle className="size-5 text-destructive" />}
                title="Could not load creators"
                description="There was a problem fetching creators. Please try again."
                action={
                  <Button className="rounded-xl" onClick={() => void refetch()}>
                    <RefreshCw className="size-4" /> Retry
                  </Button>
                }
              />
            ) : isLoading ? (
              <LoadingSkeleton rows={6} />
            ) : results.length ? (
              <CreatorGrid
                creators={results}
                selectable
                selectedIds={selected}
                onSelect={toggleSelect}
              />
            ) : (
              <EmptyState
                icon={<SearchX className="size-5" />}
                title="No creators match these filters"
                description="Try widening the follower range, widening the search radius or clearing a few filters."
                action={
                  <Button className="rounded-xl" onClick={handleResetFilters}>
                    Reset filters
                  </Button>
                }
              />
            )}
          </div>

          {(discoverResponse?.hasNext || page > 1) && (
            <div className="mt-6 flex items-center justify-center gap-3">
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl"
                disabled={page <= 1 || isLoading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="size-4" /> Previous
              </Button>
              <span className="text-xs font-medium text-muted-foreground">Page {page}</span>
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl"
                disabled={!discoverResponse?.hasNext || isLoading}
                onClick={() => setPage((p) => p + 1)}
              >
                Next <ChevronRight className="size-4" />
              </Button>
            </div>
          )}
        </div>
      </div>

      <Dialog open={saveOpen} onOpenChange={setSaveOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!saveName.trim()) {
                toast.error("Please enter a name for this search.");
                return;
              }
              saveSearchMutation.mutate();
            }}
          >
            <DialogHeader>
              <DialogTitle>Save Search</DialogTitle>
              <DialogDescription>
                Save your current discovery filters and optionally receive alerts for new matching
                creators.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div>
                <Label htmlFor="saved-search-name">Search Name</Label>
                <Input
                  id="saved-search-name"
                  required
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  placeholder="e.g. Verified Food Creators"
                  className="mt-1.5 rounded-xl"
                />
              </div>
              <label
                htmlFor="save-search-notify"
                className="flex cursor-pointer items-center gap-2.5 text-sm"
              >
                <Checkbox
                  id="save-search-notify"
                  checked={saveNotify}
                  onCheckedChange={(v) => setSaveNotify(Boolean(v))}
                />
                <span>Notify me when new creators match</span>
              </label>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => setSaveOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="rounded-xl"
                disabled={saveSearchMutation.isPending || !saveName.trim()}
              >
                {saveSearchMutation.isPending ? "Saving..." : "Save Search"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
