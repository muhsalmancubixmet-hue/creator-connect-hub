import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { BadgeCheck, Bookmark, MapPin, MessageSquare } from "lucide-react";
import { toast } from "sonner";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { formatFollowers, formatMoney, type Creator } from "@/data/mock";
import { toggleCreatorShortlist } from "@/lib/business-api";

export function PlatformPill({ platform }: { platform: string }) {
  return (
    <span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-medium text-secondary-foreground">
      {platform}
    </span>
  );
}

export function CreatorCard({
  creator,
  selectable = false,
  selected = false,
  onSelect,
  match,
}: {
  creator: Creator;
  selectable?: boolean | undefined;
  selected?: boolean | undefined;
  onSelect?: ((id: string) => void) | undefined;
  match?: number | undefined;
}) {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(Boolean((creator as { is_saved?: boolean }).is_saved));

  const handleToggleSave = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSaving(true);
    try {
      const res = await toggleCreatorShortlist(creator.id);
      setSaved(res.is_saved);
      toast.success(
        res.detail ||
          (res.is_saved
            ? `${creator.name} saved to shortlist`
            : `${creator.name} removed from shortlist`),
      );
    } catch (err: any) {
      toast.error(err.response?.data?.detail || "Failed to update shortlist.");
    } finally {
      setSaving(false);
    }
  };

  const displayName = creator.name?.trim() || "Creator";
  const initial = displayName[0]?.toUpperCase() || "C";

  return (
    <article
      className={cn(
        "group card-elevated hover-lift relative flex flex-col overflow-hidden",
        selected && "border-primary ring-2 ring-primary/25",
      )}
    >
      <div className="relative h-24 overflow-hidden bg-gradient-to-br from-primary/15 via-secondary to-accent/15">
        {creator.cover && (
          <img
            src={creator.cover}
            alt=""
            className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-card via-card/25 to-transparent" />
        {selectable && (
          <label className="absolute left-3 top-3 flex items-center gap-2 rounded-lg bg-card/90 px-2 py-1 text-[11px] font-medium shadow-soft backdrop-blur">
            <Checkbox
              checked={selected}
              onCheckedChange={() => onSelect?.(creator.id)}
              className="size-3.5"
            />
            Compare
          </label>
        )}
        {match !== undefined && (
          <span className="absolute right-3 top-3 rounded-full gradient-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground shadow-soft">
            {match}% Match
          </span>
        )}
      </div>

      <div className="-mt-9 flex flex-1 flex-col px-5 pb-5">
        <Avatar className="size-16 rounded-2xl border-4 border-card shadow-soft">
          <AvatarImage src={creator.avatar} alt={displayName} />
          <AvatarFallback className="rounded-2xl">{initial}</AvatarFallback>
        </Avatar>

        <div className="mt-3 flex items-center gap-1.5">
          <h3 className="min-w-0 truncate font-display text-base font-semibold">
            <Link
              to="/creators/$creatorId"
              params={{ creatorId: creator.id }}
              className="hover:text-primary transition-colors"
            >
              {displayName}
            </Link>
          </h3>
          {creator.verified && <BadgeCheck className="size-4 shrink-0 text-primary" />}
        </div>
        <p className="text-xs text-muted-foreground">{creator.handle}</p>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{creator.category}</span>
          {creator.location && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" /> {creator.location}
            </span>
          )}
        </div>

        {creator.bio && (
          <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{creator.bio}</p>
        )}

        <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-secondary/70 p-3 text-center">
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-semibold">
              {formatFollowers(creator.followers)}
            </p>
            <p className="truncate text-[10px] uppercase tracking-wide text-muted-foreground">
              Followers
            </p>
          </div>
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-semibold text-success">
              {creator.engagement}%
            </p>
            <p className="truncate text-[10px] uppercase tracking-wide text-muted-foreground">
              Engage.
            </p>
          </div>
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-semibold">
              {creator.mainPlatform || "—"}
            </p>
            <p className="truncate text-[10px] uppercase tracking-wide text-muted-foreground">
              Platform
            </p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {creator.services.slice(0, 3).map((s) => (
            <Badge key={s.name} variant="secondary" className="rounded-full font-normal">
              {s.name}
            </Badge>
          ))}
        </div>

        <p className="mt-3 text-sm">
          <span className="text-muted-foreground">From </span>
          <span className="font-display font-semibold text-foreground">
            {formatMoney(creator.startingPrice, creator.currency)}
          </span>
        </p>

        <div className="mt-4 flex items-center gap-2">
          <Button asChild size="sm" className="min-w-0 flex-1 rounded-xl">
            <Link to="/creators/$creatorId" params={{ creatorId: creator.id }}>
              <span className="truncate">View Profile</span>
            </Link>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className={cn(
              "rounded-xl",
              saved && "border-primary/40 bg-primary/10 text-primary hover:bg-primary/15",
            )}
            disabled={saving}
            onClick={handleToggleSave}
            aria-pressed={saved}
            aria-label={
              saved
                ? `Remove ${displayName} from shortlist`
                : `Save ${displayName} to shortlist`
            }
            title={saved ? "Saved to shortlist" : "Save to shortlist"}
          >
            <Bookmark className={cn("size-4", saved && "fill-current")} />
            <span className="sr-only xl:not-sr-only">
              {saving ? "..." : saved ? "Saved" : "Save"}
            </span>
          </Button>
          <Button asChild size="sm" variant="outline" className="rounded-xl">
            <Link to="/messages" search={{ creatorId: creator.id }}>
              <MessageSquare className="size-4" />
              <span className="sr-only xl:not-sr-only">Contact</span>
            </Link>
          </Button>
        </div>
      </div>
    </article>
  );
}

export function CreatorGrid({
  creators,
  selectable,
  selectedIds = [],
  onSelect,
  matches,
}: {
  creators: Creator[];
  selectable?: boolean;
  selectedIds?: string[];
  onSelect?: (id: string) => void;
  matches?: Record<string, number>;
}) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {creators.map((c) => (
        <CreatorCard
          key={c.id}
          creator={c}
          selectable={selectable}
          selected={selectedIds.includes(c.id)}
          onSelect={onSelect}
          match={matches?.[c.id]}
        />
      ))}
    </div>
  );
}
