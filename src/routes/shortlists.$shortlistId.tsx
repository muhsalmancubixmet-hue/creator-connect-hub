import { useState } from "react";
import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  ArrowLeftRight,
  BadgeCheck,
  Check,
  Compass,
  MapPin,
  Pencil,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { AppShell, PageHeader } from "@/components/business/AppShell";
import { EmptyState } from "@/components/business/common";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  getBusinessShortlistDetail,
  getBusinessShortlists,
  removeCreatorFromShortlist,
  addCreatorToShortlist,
  type BusinessShortlist,
  type ShortlistCreatorEntry,
} from "@/lib/business-api";

export const Route = createFileRoute("/shortlists/$shortlistId")({
  head: () => ({
    meta: [
      { title: "Shortlist Details — Influencers.com Business" },
      { name: "description", content: "Manage saved creators in this shortlist." },
    ],
  }),
  component: ShortlistDetail,
});

function ShortlistDetail() {
  const { shortlistId } = useParams({ from: "/shortlists/$shortlistId" });
  const queryClient = useQueryClient();
  const [removeTarget, setRemoveTarget] = useState<ShortlistCreatorEntry | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  const {
    data: shortlist,
    isLoading,
    error,
    refetch,
  } = useQuery<BusinessShortlist>({
    queryKey: ["business-shortlist", shortlistId],
    queryFn: () => getBusinessShortlistDetail(shortlistId),
  });

  const { data: allShortlists = [] } = useQuery<BusinessShortlist[]>({
    queryKey: ["business-shortlists"],
    queryFn: getBusinessShortlists,
  });

  const removeMutation = useMutation({
    mutationFn: (creatorId: string) => removeCreatorFromShortlist(shortlistId, creatorId),
    onSuccess: () => {
      toast.success("Creator removed from shortlist.");
      queryClient.invalidateQueries({ queryKey: ["business-shortlist", shortlistId] });
      queryClient.invalidateQueries({ queryKey: ["business-shortlists"] });
    },
    onError: () => toast.error("Failed to remove creator from shortlist."),
  });

  const noteMutation = useMutation({
    mutationFn: ({ creatorId, notes }: { creatorId: string; notes: string }) =>
      addCreatorToShortlist(shortlistId, creatorId, notes),
    onSuccess: () => {
      toast.success("Note saved.");
      setEditingNoteId(null);
      queryClient.invalidateQueries({ queryKey: ["business-shortlist", shortlistId] });
    },
    onError: () => toast.error("Failed to update note."),
  });

  const moveMutation = useMutation({
    mutationFn: async ({
      targetShortlistId,
      creatorId,
      notes,
    }: {
      targetShortlistId: string;
      creatorId: string;
      notes?: string;
    }) => {
      await addCreatorToShortlist(targetShortlistId, creatorId, notes);
      await removeCreatorFromShortlist(shortlistId, creatorId);
    },
    onSuccess: () => {
      toast.success("Creator moved to target shortlist!");
      queryClient.invalidateQueries({ queryKey: ["business-shortlist", shortlistId] });
      queryClient.invalidateQueries({ queryKey: ["business-shortlists"] });
    },
    onError: () => toast.error("Failed to move creator."),
  });

  if (isLoading) {
    return (
      <AppShell>
        <div className="space-y-4">
          <Skeleton className="h-10 w-64 rounded-xl" />
          <Skeleton className="h-4 w-80 rounded-xl" />
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="card-elevated flex gap-4 p-5">
              <Skeleton className="size-20 shrink-0 rounded-2xl" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-3 w-40" />
                <Skeleton className="h-10 w-full rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      </AppShell>
    );
  }

  const statusCode = (error as { response?: { status?: number } } | null)?.response?.status;
  if (error && statusCode !== 404) {
    return (
      <AppShell>
        <EmptyState
          icon={<AlertCircle className="size-5 text-destructive" />}
          title="Could not load shortlist"
          description="There was a problem fetching this collection. Please try again."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button className="rounded-xl" onClick={() => void refetch()}>
                <RefreshCw className="size-4" /> Retry
              </Button>
              <Button asChild variant="outline" className="rounded-xl">
                <Link to="/shortlists">Back to Shortlists</Link>
              </Button>
            </div>
          }
        />
      </AppShell>
    );
  }

  if (!shortlist || statusCode === 404) {
    return (
      <AppShell>
        <div className="p-12 text-center">
          <h2 className="font-display text-xl font-bold">Shortlist Not Found</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            This collection might have been deleted or archived.
          </p>
          <Button asChild className="mt-4 rounded-xl">
            <Link to="/shortlists">Back to Shortlists</Link>
          </Button>
        </div>
      </AppShell>
    );
  }

  const entries: ShortlistCreatorEntry[] = shortlist.entries || [];

  return (
    <AppShell>
      <PageHeader
        title={shortlist.name}
        subtitle={shortlist.description || `${entries.length} creators saved in this collection.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" className="rounded-xl">
              <Link to="/shortlists">
                <ArrowLeft className="size-4" /> All Shortlists
              </Link>
            </Button>
            <Button asChild className="rounded-xl">
              <Link to="/discover">
                <Compass className="size-4" /> Find More Creators
              </Link>
            </Button>
          </div>
        }
      />

      {entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-12 text-center bg-card/40">
          <Sparkles className="mx-auto size-10 text-primary/60" />
          <h3 className="mt-4 font-display text-base font-semibold">
            No creators in this shortlist yet
          </h3>
          <p className="mt-1 text-xs text-muted-foreground max-w-sm mx-auto">
            Browse creators in Discover and click &quot;Save to Shortlist&quot; to organize them
            here.
          </p>
          <Button asChild className="mt-5 rounded-xl">
            <Link to="/discover">Discover Creators</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {entries.map((entry) => {
            const avatar =
              entry.creator_avatar ||
              `https://ui-avatars.com/api/?name=${encodeURIComponent(entry.creator_name)}&background=E0F2FE&color=0369A1&bold=true`;

            return (
              <div key={entry.id} className="card-elevated p-5 transition-shadow hover:shadow-md">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex min-w-0 flex-1 flex-col gap-4 sm:flex-row sm:items-start">
                    <img
                      src={avatar}
                      alt={entry.creator_name}
                      className="size-20 shrink-0 rounded-2xl object-cover shadow-soft border border-border"
                    />
                    <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to="/creators/$creatorId"
                        params={{ creatorId: entry.creator_id }}
                        className="inline-flex items-center gap-1.5 font-display text-base font-semibold hover:text-primary"
                      >
                        {entry.creator_name}
                        {entry.creator_verified && <BadgeCheck className="size-4 text-primary" />}
                      </Link>
                      <span className="text-xs text-muted-foreground font-mono">
                        @{entry.creator_handle}
                      </span>
                      {entry.creator_category && (
                        <Badge variant="secondary" className="rounded-full text-xs">
                          {entry.creator_category}
                        </Badge>
                      )}
                      {(entry.tags || []).map((t) => (
                        <Badge key={t} className="rounded-full bg-accent-soft text-accent text-xs">
                          {t}
                        </Badge>
                      ))}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <MapPin className="size-3" />
                      <span>{entry.creator_location || "Location not specified"}</span>
                      <span>·</span>
                      <span>
                        Added{" "}
                        {new Date(entry.created_at).toLocaleDateString([], {
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    </div>

                    {entry.creator_bio && (
                      <p className="mt-2 text-xs text-muted-foreground/90 line-clamp-2">
                        {entry.creator_bio}
                      </p>
                    )}

                    {editingNoteId === entry.id ? (
                      <form
                        className="mt-3 space-y-2 rounded-xl bg-secondary/60 p-2.5"
                        onSubmit={(e) => {
                          e.preventDefault();
                          noteMutation.mutate({
                            creatorId: entry.creator_id,
                            notes: noteDraft.trim(),
                          });
                        }}
                      >
                        <Textarea
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          rows={2}
                          aria-label={`Note for ${entry.creator_name}`}
                          placeholder="Add notes about rate, fit, or deliverables..."
                          className="resize-none bg-background text-xs"
                        />
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 rounded-lg text-xs"
                            onClick={() => setEditingNoteId(null)}
                          >
                            <X className="size-3.5" /> Cancel
                          </Button>
                          <Button
                            type="submit"
                            size="sm"
                            className="h-7 rounded-lg text-xs"
                            disabled={noteMutation.isPending}
                          >
                            <Check className="size-3.5" /> Save note
                          </Button>
                        </div>
                      </form>
                    ) : entry.notes ? (
                      <div className="mt-3 flex items-start justify-between gap-2 rounded-xl bg-secondary/60 p-2.5 text-xs text-muted-foreground">
                        <p className="min-w-0 flex-1">
                          <span className="font-semibold text-foreground">Note: </span>
                          {entry.notes}
                        </p>
                        <button
                          type="button"
                          aria-label={`Edit note for ${entry.creator_name}`}
                          onClick={() => {
                            setEditingNoteId(entry.id);
                            setNoteDraft(entry.notes || "");
                          }}
                          className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
                        >
                          <Pencil className="size-3" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteId(entry.id);
                          setNoteDraft("");
                        }}
                        className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        <Pencil className="size-3" /> Add note
                      </button>
                    )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Button asChild size="sm" variant="outline" className="rounded-xl">
                      <Link to="/creators/$creatorId" params={{ creatorId: entry.creator_id }}>
                        Profile
                      </Link>
                    </Button>
                    <Button asChild size="sm" className="rounded-xl">
                      <Link to="/messages" search={{ creatorId: entry.creator_id }}>
                        Message
                      </Link>
                    </Button>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="sm" variant="ghost" className="rounded-xl">
                          <ArrowLeftRight className="size-4" /> Move
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="rounded-2xl">
                        <DropdownMenuLabel className="text-xs">Move to shortlist</DropdownMenuLabel>
                        {allShortlists
                          .filter((s) => s.id !== shortlist.id)
                          .map((s) => (
                            <DropdownMenuItem
                              key={s.id}
                              onClick={() =>
                                moveMutation.mutate({
                                  targetShortlistId: s.id,
                                  creatorId: entry.creator_id,
                                  ...(entry.notes !== undefined ? { notes: entry.notes } : {}),
                                })
                              }
                            >
                              {s.name}
                            </DropdownMenuItem>
                          ))}
                        {allShortlists.filter((s) => s.id !== shortlist.id).length === 0 && (
                          <div className="px-3 py-2 text-xs text-muted-foreground">
                            No other shortlists
                          </div>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>

                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="rounded-xl text-destructive hover:text-destructive hover:bg-destructive/10"
                      disabled={removeMutation.isPending}
                      onClick={() => setRemoveTarget(entry)}
                      aria-label={`Remove ${entry.creator_name} from shortlist`}
                      title="Remove from shortlist"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AlertDialog open={Boolean(removeTarget)} onOpenChange={(o) => !o && setRemoveTarget(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {removeTarget?.creator_name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This creator will be removed from &ldquo;{shortlist.name}&rdquo;. You can save them
              again anytime from Discover.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (!removeTarget) return;
                removeMutation.mutate(removeTarget.creator_id);
                setRemoveTarget(null);
              }}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
