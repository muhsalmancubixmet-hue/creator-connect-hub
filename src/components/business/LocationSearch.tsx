import { Loader2, MapPin, Search, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { getTaxonomyLocations, searchTaxonomyLocations } from "@/lib/business-api";

export interface PickedLocation {
  label: string;
  lat: number;
  lng: number;
  type: string;
}

function mapTaxonomyItem(d: any): PickedLocation {
  return {
    label: d.full_path || (d.parent_name ? `${d.name}, ${d.parent_name}` : d.name),
    lat: Number(d.latitude ?? d.lat ?? 0),
    lng: Number(d.longitude ?? d.lng ?? 0),
    type: d.type || "city",
  };
}

/**
 * Global location search backed by live taxonomy locations API.
 */
export function LocationSearch({
  value,
  onSelect,
  placeholder = "Search any city, region or country…",
  className,
}: {
  value: PickedLocation | null;
  onSelect: (loc: PickedLocation | null) => void;
  placeholder?: string;
  className?: string;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [taxonomyAll, setTaxonomyAll] = useState<PickedLocation[]>([]);
  const [remote, setRemote] = useState<PickedLocation[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const boxRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  useEffect(() => {
    let active = true;
    getTaxonomyLocations()
      .then((locs) => {
        if (active && Array.isArray(locs)) {
          setTaxonomyAll(locs.map(mapTaxonomyItem));
        }
      })
      .catch(() => {
        // Ignore preload error; search still runs on input
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setRemote([]);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const backendLocations = await searchTaxonomyLocations(term);
        if (!ctrl.signal.aborted) {
          setRemote(Array.isArray(backendLocations) ? backendLocations.map(mapTaxonomyItem) : []);
        }
      } catch {
        if (!ctrl.signal.aborted) setRemote([]);
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 300);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const termLower = q.trim().toLowerCase();
  const filteredPreloaded = termLower
    ? taxonomyAll.filter((l) => l.label.toLowerCase().includes(termLower)).slice(0, 8)
    : taxonomyAll.slice(0, 8);
  const results = remote.length > 0 ? remote : filteredPreloaded;
  const showDropdown = open && Boolean(q.trim());

  const selectLocation = (loc: PickedLocation) => {
    onSelect(loc);
    setQ("");
    setOpen(false);
    setActiveIndex(-1);
  };

  if (value) {
    return (
      <div
        className={cn(
          "flex h-11 items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 text-sm",
          className,
        )}
      >
        <MapPin className="size-4 shrink-0 text-primary" />
        <span className="min-w-0 flex-1 truncate font-medium">{value.label}</span>
        <button
          type="button"
          aria-label="Clear location"
          className="rounded-md p-1 text-muted-foreground hover:bg-secondary"
          onClick={() => onSelect(null)}
        >
          <X className="size-4" />
        </button>
      </div>
    );
  }

  return (
    <div ref={boxRef} className={cn("relative", className)}>
      <MapPin className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setActiveIndex(-1);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setOpen(false);
            setActiveIndex(-1);
            return;
          }
          if (!results.length) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            setActiveIndex((prev) => (prev + 1) % results.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
            setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
          } else if (e.key === "Enter" && showDropdown && activeIndex >= 0 && results[activeIndex]) {
            e.preventDefault();
            selectLocation(results[activeIndex]);
          }
        }}
        role="combobox"
        aria-expanded={showDropdown}
        aria-controls={showDropdown ? listboxId : undefined}
        aria-activedescendant={
          showDropdown && activeIndex >= 0 && results[activeIndex]
            ? `${listboxId}-option-${activeIndex}`
            : undefined
        }
        placeholder={placeholder}
        aria-label="Search location"
        className="h-11 rounded-xl border-transparent bg-secondary/60 pl-9 pr-9"
      />
      {loading && (
        <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
      )}
      {showDropdown && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Location suggestions"
          className="absolute z-[1100] mt-2 w-full overflow-hidden rounded-xl border border-border bg-popover shadow-lift"
        >
          {results.length ? (
            results.map((r, idx) => (
              <button
                key={`${r.label}-${r.lat}-${idx}`}
                id={`${listboxId}-option-${idx}`}
                type="button"
                role="option"
                aria-selected={idx === activeIndex}
                className={cn(
                  "flex w-full items-start gap-2.5 px-3 py-2.5 text-left text-sm hover:bg-secondary",
                  idx === activeIndex && "bg-secondary",
                )}
                onClick={() => selectLocation(r)}
              >
                <Search className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-1">{r.label}</span>
                  <span className="text-[11px] capitalize text-muted-foreground">{r.type}</span>
                </span>
              </button>
            ))
          ) : (
            <p className="px-3 py-3 text-sm text-muted-foreground">
              {loading ? "Searching worldwide…" : "No places found"}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
