import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Bookmark, FolderPlus, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  getBusinessShortlists,
  createBusinessShortlist,
  updateBusinessShortlist,
  deleteBusinessShortlist,
  type BusinessShortlist,
} from "@/lib/business-api";

export const Route = createFileRoute("/shortlists/")({
  head: () => ({
    meta: [
      { title: "Shortlists — Influencers.com Business" },
      {
        name: "description",
        content:
          "Organise saved creators into collections for each campaign, with notes, tags and contact status.",
      },
      { property: "og:title", content: "Shortlists — Influencers.com Business" },
      { property: "og:description", content: "Your saved creator collections in one place." },
    ],
  }),
  component: Shortlists,
});

function Shortlists() {
  const queryClient = useQueryClient();
  const [openCreate, setOpenCreate] = useState(false);
  const [editing, setEditing] = useState<BusinessShortlist | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState("emerald");
  const [deleteTarget, setDeleteTarget] = useState<BusinessShortlist | null>(null);

  const {
    data: shortlists = [],
    isLoading,
    isError,
    refetch,
  } = useQuery<BusinessShortlist[]>({
    queryKey: ["business-shortlists"],
    queryFn: getBusinessShortlists,
    staleTime: 30000,
  });

  const openCreateModal = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setColor("emerald");
    setOpenCreate(true);
  };

  const openEditModal = (e: React.MouseEvent, s: BusinessShortlist) => {
    e.preventDefault();
    e.stopPropagation();
    setEditing(s);
    setName(s.name);
    setDescription(s.description || "");
    setColor(s.color || "emerald");
    setOpenCreate(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      if (editing) {
        return updateBusinessShortlist(editing.id, {
          name: name.trim(),
          description: description.trim(),
          color,
        });
      }
      return createBusinessShortlist({
        name: name.trim(),
        description: description.trim(),
        color,
      });
    },
    onSuccess: (saved) => {
      toast.success(
        editing
          ? `Shortlist "${saved.name}" updated!`
          : `Shortlist "${saved.name}" created successfully!`,
      );
      queryClient.invalidateQueries({ queryKey: ["business-shortlists"] });
      setOpenCreate(false);
      setEditing(null);
      setName("");
      setDescription("");
      setColor("emerald");
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.detail || "Failed to save shortlist.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteBusinessShortlist(id),
    onSuccess: () => {
      toast.success("Shortlist deleted.");
      queryClient.invalidateQueries({ queryKey: ["business-shortlists"] });
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.detail || "Failed to delete shortlist.");
    },
  });

  const handleDelete = (e: React.MouseEvent, s: BusinessShortlist) => {
    e.preventDefault();
    e.stopPropagation();
    deleteMutation.mutate(s.id);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Shortlist name is required.");
      return;
    }
    saveMutation.mutate();
  };

  const COLOR_CHOICES = [
    {
      key: "emerald",
      label: "Emerald",
      ring: "ring-emerald-500 bg-emerald-500",
      iconTone: "bg-emerald-500/10 text-emerald-600 group-hover:bg-emerald-500 group-hover:text-white",
      bar: "bg-emerald-500",
    },
    {
      key: "amber",
      label: "Amber",
      ring: "ring-amber-500 bg-amber-500",
      iconTone: "bg-amber-500/10 text-amber-600 group-hover:bg-amber-500 group-hover:text-white",
      bar: "bg-amber-500",
    },
    {
      key: "rose",
      label: "Rose",
      ring: "ring-rose-500 bg-rose-500",
      iconTone: "bg-rose-500/10 text-rose-600 group-hover:bg-rose-500 group-hover:text-white",
      bar: "bg-rose-500",
    },
    {
      key: "indigo",
      label: "Indigo",
      ring: "ring-indigo-500 bg-indigo-500",
      iconTone: "bg-indigo-500/10 text-indigo-600 group-hover:bg-indigo-500 group-hover:text-white",
      bar: "bg-indigo-500",
    },
    {
      key: "violet",
      label: "Violet",
      ring: "ring-violet-500 bg-violet-500",
      iconTone: "bg-violet-500/10 text-violet-600 group-hover:bg-violet-500 group-hover:text-white",
      bar: "bg-violet-500",
    },
  ];

  const getColorChoice = (key?: string) =>
    COLOR_CHOICES.find((c) => c.key === key) || COLOR_CHOICES[0]!;

  return (
    <AppShell>
      <PageHeader
        title="Shortlists"
        subtitle="Collections of creators saved in database for specific brand campaigns."
        actions={
          <Button className="rounded-xl" onClick={openCreateModal}>
            <Plus className="size-4" /> New shortlist
          </Button>
        }
      />

      {isError ? (
        <EmptyState
          icon={<AlertCircle className="size-5 text-destructive" />}
          title="Could not load shortlists"
          description="There was a problem loading your saved collections. Please try again."
          action={
            <Button className="rounded-xl" onClick={() => void refetch()}>
              <RefreshCw className="size-4" /> Retry
            </Button>
          }
        />
      ) : isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {shortlists.map((s) => {
            const theme = getColorChoice(s.color);
            return (
              <article
                key={s.id}
                className="card-elevated hover-lift group relative flex flex-col overflow-hidden p-5"
              >
                <span className={`absolute inset-x-0 top-0 h-1 ${theme.bar}`} />
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to="/shortlists/$shortlistId"
                    params={{ shortlistId: s.id }}
                    aria-label={`Open shortlist ${s.name}`}
                    className={`grid size-10 place-items-center rounded-2xl transition-colors ${theme.iconTone}`}
                  >
                    <Bookmark className="size-5" />
                  </Link>
                  <div className="flex items-center gap-1">
                    <Badge variant="secondary" className="rounded-full">
                      {s.creators_count} {s.creators_count === 1 ? "creator" : "creators"}
                    </Badge>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7 rounded-lg"
                      aria-label={`Edit ${s.name}`}
                      title="Edit shortlist"
                      onClick={(e) => openEditModal(e, s)}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7 rounded-lg text-destructive hover:text-destructive"
                      aria-label={`Delete ${s.name}`}
                      title="Delete shortlist"
                      disabled={deleteMutation.isPending}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setDeleteTarget(s);
                      }}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
                <h3 className="mt-4 font-display text-base font-semibold">
                  <Link
                    to="/shortlists/$shortlistId"
                    params={{ shortlistId: s.id }}
                    className="transition-colors hover:text-primary"
                  >
                    {s.name}
                  </Link>
                </h3>
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                  {s.description || "No description provided."}
                </p>

                <div className="mt-4 flex -space-x-2.5 overflow-hidden py-1">
                  {s.creator_avatars && s.creator_avatars.length > 0 ? (
                    s.creator_avatars.map((url, idx) => (
                      <img
                        key={idx}
                        src={url}
                        alt=""
                        className="size-8 rounded-full border-2 border-card object-cover"
                      />
                    ))
                  ) : (
                    <span className="text-xs text-muted-foreground/70 italic">Empty collection</span>
                  )}
                </div>

                <p className="mt-auto pt-4 text-xs text-muted-foreground">
                  Updated{" "}
                  {s.updated_at
                    ? new Date(s.updated_at).toLocaleDateString([], {
                        month: "short",
                        day: "numeric",
                      })
                    : "Recently"}
                </p>
              </article>
            );
          })}

          <button
            type="button"
            onClick={openCreateModal}
            className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-border px-4 text-center text-muted-foreground transition-colors hover:border-primary hover:text-primary hover:bg-primary/5"
          >
            <FolderPlus className="size-7" />
            <span className="mt-2 text-sm font-semibold">Create a new collection</span>
            <span className="text-xs text-muted-foreground mt-0.5">
              Organize creators for your campaign
            </span>
          </button>
        </div>
      )}

      {/* Create / Edit Shortlist Dialog */}
      <Dialog open={openCreate} onOpenChange={setOpenCreate}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Shortlist" : "Create New Shortlist"}</DialogTitle>
            <DialogDescription>
              {editing
                ? "Update the name, description, or theme color for this shortlist."
                : "Create a custom collection folder to organize and bookmark creators."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="space-y-4 py-2">
            <div>
              <Label htmlFor="shortlist-name" className="text-xs font-semibold text-foreground">
                Shortlist Name *
              </Label>
              <Input
                id="shortlist-name"
                placeholder="e.g. Food Vlogs, Tech Reviewers..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5"
                required
                autoFocus
              />
            </div>

            <div>
              <Label
                htmlFor="shortlist-description"
                className="text-xs font-semibold text-foreground"
              >
                Description (Optional)
              </Label>
              <Textarea
                id="shortlist-description"
                placeholder="Brief notes about the goals of this collection..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="mt-1.5 resize-none text-xs"
              />
            </div>

            <div>
              <p className="text-xs font-semibold text-foreground">Theme Color</p>
              <div className="mt-2 flex gap-3" role="group" aria-label="Theme Color">
                {COLOR_CHOICES.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    aria-label={`Select ${c.label} color`}
                    aria-pressed={color === c.key}
                    onClick={() => setColor(c.key)}
                    className={`size-7 rounded-full ${c.ring} transition-transform ${
                      color === c.key
                        ? "scale-125 ring-2 ring-offset-2 ring-primary"
                        : "opacity-75 hover:opacity-100"
                    }`}
                    title={c.label}
                  />
                ))}
              </div>
            </div>

            <DialogFooter className="mt-6">
              <Button type="button" variant="outline" onClick={() => setOpenCreate(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saveMutation.isPending || !name.trim()}>
                {saveMutation.isPending
                  ? "Saving..."
                  : editing
                    ? "Save Changes"
                    : "Create Shortlist"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent className="w-[calc(100vw-2rem)] rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete &ldquo;{deleteTarget?.name}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              This shortlist and its saved creator notes will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (!deleteTarget) return;
                deleteMutation.mutate(deleteTarget.id);
                setDeleteTarget(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
