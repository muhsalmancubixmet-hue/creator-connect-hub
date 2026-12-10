import { createFileRoute, Link } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useState, useEffect, useMemo, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";

import { AppShell } from "@/components/business/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth-context";
import { useInquirySocket } from "@/lib/use-inquiry-socket";
import { detectContactLeakage } from "@/lib/contact-guard";
import {
  getBusinessInquiries,
  getBusinessInquiryMessages,
  sendBusinessInquiryMessage,
} from "@/lib/business-api";

const messagesSearchSchema = z.object({
  creatorId: z.string().optional(),
  inquiryId: z.string().optional(),
});

export const Route = createFileRoute("/messages")({
  validateSearch: zodValidator(messagesSearchSchema),
  head: () => ({
    meta: [
      { title: "Messages — Influencers.com Business" },
      {
        name: "description",
        content: "Chat directly with creators with real-time brief context and status tracking.",
      },
      { property: "og:title", content: "Messages — Influencers.com Business" },
      {
        property: "og:description",
        content: "Your live creator conversations and negotiation threads.",
      },
    ],
  }),
  component: Messages,
});

const QUICK_TEMPLATES = [
  {
    label: "Brief confirmation",
    text: "Hi! We wanted to confirm the deliverables and schedule for this campaign.",
  },
  {
    label: "Content review",
    text: "Thank you! Our creative team has reviewed the initial draft and we love the direction.",
  },
  { label: "Timeline check", text: "Could you share an estimated date for the next draft upload?" },
  {
    label: "Payment terms",
    text: "The milestone payment has been scheduled in line with our agreed terms.",
  },
];

function Messages() {
  const { creatorId: searchCreatorId, inquiryId: searchInquiryId } = Route.useSearch();
  const { business } = useAuth();
  const queryClient = useQueryClient();

  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [sendingWs, setSendingWs] = useState(false);
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const pendingWsBodyRef = useRef<string | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const {
    data: inquiries = [],
    isLoading: loadingInquiries,
    isError: errorInquiries,
    refetch: refetchInquiries,
  } = useQuery({
    queryKey: ["business-inquiries"],
    queryFn: getBusinessInquiries,
    refetchInterval: 5000,
  });

  useEffect(() => {
    if (inquiries.length === 0) return;
    if (searchInquiryId) {
      const matchById = inquiries.find((i) => String(i.id) === String(searchInquiryId));
      if (matchById) {
        setActiveId(matchById.id);
        setMobileOpen(true);
        return;
      }
    }
    if (searchCreatorId) {
      const matchByCreator = inquiries.find(
        (i) =>
          String(i.creator_id) === String(searchCreatorId) ||
          String(i.creator_handle) === String(searchCreatorId),
      );
      if (matchByCreator) {
        setActiveId(matchByCreator.id);
        setMobileOpen(true);
        return;
      }
    }
    if (!activeId && inquiries[0]) {
      setActiveId(inquiries[0].id);
    }
  }, [inquiries, activeId, searchCreatorId, searchInquiryId]);

  const activeInquiry = inquiries.find((i) => i.id === activeId) || inquiries[0] || null;

  const token =
    typeof window !== "undefined" ? localStorage.getItem("business_access_token") : null;

  const {
    isConnected,
    sendMessage: sendWsMessage,
    sendTyping,
    markRead,
  } = useInquirySocket({
    inquiryId: activeInquiry ? activeInquiry.id : null,
    token,
    onNewMessage: (newMsg) => {
      if (newMsg.sender_role === "business" && pendingWsBodyRef.current !== null) {
        pendingWsBodyRef.current = null;
        setSendingWs(false);
        setDraft("");
      }
      if (newMsg.sender_role !== "business") {
        setTypingUser(null);
      }
      queryClient.setQueryData(
        ["business-inquiry-messages", activeInquiry?.id],
        (old: any = []) => {
          if (old.some((m: any) => m.id === newMsg.id)) return old;
          return [
            ...old,
            {
              id: newMsg.id,
              sender: newMsg.sender_name,
              sender_name: newMsg.sender_name,
              body: newMsg.body,
              created_at: newMsg.created_at,
              is_from_business: newMsg.sender_role === "business",
              is_from_creator: newMsg.sender_role === "creator",
              is_me: newMsg.sender_role === "business",
              is_read: false,
            },
          ];
        },
      );
      queryClient.invalidateQueries({ queryKey: ["business-inquiries"] });
      queryClient.invalidateQueries({ queryKey: ["business-unread-count"] });
    },
    onMessagesRead: () => {
      queryClient.invalidateQueries({ queryKey: ["business-unread-count"] });
    },
    onTyping: ({ senderName, isTyping }) => {
      setTypingUser(isTyping ? senderName || "Creator" : null);
    },
    onError: (err) => {
      if (pendingWsBodyRef.current !== null) {
        pendingWsBodyRef.current = null;
        setSendingWs(false);
      }
      toast.error(err.detail);
    },
  });

  const {
    data: messages = [],
    isLoading: loadingMessages,
    isError: errorMessages,
    refetch: refetchMessages,
  } = useQuery({
    queryKey: ["business-inquiry-messages", activeInquiry?.id],
    queryFn: async () => {
      if (!activeInquiry) return [];
      const data = await getBusinessInquiryMessages(activeInquiry.id);
      queryClient.invalidateQueries({ queryKey: ["business-unread-count"] });
      return data;
    },
    enabled: Boolean(activeInquiry?.id),
    refetchInterval: 15000,
  });

  useEffect(() => {
    setTypingUser(null);
    pendingWsBodyRef.current = null;
    setSendingWs(false);
  }, [activeInquiry?.id]);

  useEffect(() => {
    if (!isConnected && pendingWsBodyRef.current !== null) {
      pendingWsBodyRef.current = null;
      setSendingWs(false);
    }
  }, [isConnected]);

  useEffect(() => {
    if (activeInquiry?.id && isConnected) {
      markRead();
      queryClient.invalidateQueries({ queryKey: ["business-unread-count"] });
    }
  }, [activeInquiry?.id, isConnected, markRead, queryClient]);

  useEffect(() => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  }, [messages.length, typingUser]);

  const sendMutation = useMutation({
    mutationFn: (text: string) => {
      if (!activeInquiry) throw new Error("No conversation selected");
      return sendBusinessInquiryMessage(activeInquiry.id, text);
    },
    onSuccess: () => {
      setDraft("");
      queryClient.invalidateQueries({ queryKey: ["business-inquiry-messages", activeInquiry?.id] });
      queryClient.invalidateQueries({ queryKey: ["business-inquiries"] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || "Failed to deliver message");
    },
  });

  const contactGuard = useMemo(() => detectContactLeakage(draft), [draft]);

  const handleDraftChange = (val: string) => {
    setDraft(val);
    if (!isConnected) return;
    sendTyping(Boolean(val.trim()));
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    if (val.trim()) {
      typingTimerRef.current = setTimeout(() => {
        sendTyping(false);
      }, 2000);
    }
  };

  const handleSend = () => {
    if (!draft.trim() || sendMutation.isPending || sendingWs) return;
    if (contactGuard.isBlocked) {
      toast.error(contactGuard.reason);
      return;
    }
    const text = draft.trim();
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    sendTyping(false);

    // 1. Dispatch over low-latency WebSocket; clear draft only upon ACK (new_message)
    if (isConnected) {
      pendingWsBodyRef.current = text;
      setSendingWs(true);
      const sentOverWs = sendWsMessage(text);
      if (sentOverWs) {
        return;
      }
      pendingWsBodyRef.current = null;
      setSendingWs(false);
    }

    // 2. Fallback to REST mutation (clears draft in onSuccess)
    sendMutation.mutate(text);
  };

  const filteredInquiries = inquiries.filter((i) => {
    const q = search.toLowerCase();
    return (
      i.creator_name.toLowerCase().includes(q) ||
      i.creator_handle.toLowerCase().includes(q) ||
      i.campaign.toLowerCase().includes(q) ||
      i.subject.toLowerCase().includes(q)
    );
  });

  return (
    <AppShell>
      <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between lg:mb-5">
        <div>
          <h1 className="font-display text-2xl font-semibold">Messages</h1>
          <p className="text-xs text-muted-foreground">
            Direct collaboration threads with creators on Influencers.com
          </p>
        </div>
        {inquiries.length > 0 && (
          <span
            role="status"
            aria-live="polite"
            className={cn(
              "inline-flex items-center gap-1.5 self-start rounded-full px-3 py-1 text-xs font-medium",
              isConnected
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                : "bg-amber-500/10 text-amber-600 dark:text-amber-400",
            )}
          >
            <span
              className={cn(
                "size-2 rounded-full",
                isConnected ? "bg-emerald-500 animate-pulse" : "bg-amber-500",
              )}
            />
            {isConnected ? "Live sync active" : "Reconnecting live sync…"}
          </span>
        )}
      </div>

      <div className="card-elevated grid h-[calc(100dvh-16rem)] min-h-[360px] grid-cols-1 overflow-hidden lg:h-[calc(100vh-14rem)] lg:grid-cols-[320px_1fr]">
        {/* Left Sidebar: Conversations List */}
        <div
          className={cn(
            "flex flex-col h-full min-h-0 overflow-hidden border-r border-border bg-card/50",
            mobileOpen && "hidden lg:flex",
          )}
        >
          <div className="border-b border-border p-3 shrink-0">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search conversations"
                placeholder="Search conversations"
                className="h-10 rounded-xl pl-9 text-xs"
              />
            </div>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto">
            {errorInquiries && (
              <div className="p-6 text-center space-y-2">
                <AlertCircle className="mx-auto size-6 text-destructive" />
                <p className="text-xs text-muted-foreground">Could not load conversations.</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-xl text-xs"
                  onClick={() => void refetchInquiries()}
                >
                  <RefreshCw className="size-3.5" /> Retry
                </Button>
              </div>
            )}

            {loadingInquiries && (
              <div className="space-y-2 p-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-3 p-2">
                    <Skeleton className="size-11 shrink-0 rounded-xl" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3.5 w-32" />
                      <Skeleton className="h-3 w-44" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {!loadingInquiries && !errorInquiries && filteredInquiries.length === 0 && (
              <div className="p-8 text-center">
                <MessageSquare className="mx-auto size-8 text-muted-foreground/50" />
                <p className="mt-2 text-xs font-medium text-muted-foreground">
                  No conversations yet
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground/80">
                  Send a collaboration request to a creator to start chatting.
                </p>
                <Button asChild size="sm" variant="outline" className="mt-4 rounded-xl text-xs">
                  <Link to="/discover">Discover Creators</Link>
                </Button>
              </div>
            )}

            {!loadingInquiries &&
              filteredInquiries.map((cv) => {
                const isSelected = cv.id === activeInquiry?.id;
                const avatar =
                  cv.creator_avatar ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(cv.creator_name)}&background=E0F2FE&color=0369A1&bold=true`;

                const isAccepted = cv.status === "ACCEPTED";
                const isUnread =
                  cv.is_read === false || (cv.unread_count !== undefined && cv.unread_count > 0);

                return (
                  <button
                    key={cv.id}
                    type="button"
                    onClick={() => {
                      setActiveId(cv.id);
                      setMobileOpen(true);
                    }}
                    className={cn(
                      "flex w-full gap-3 border-b border-border px-4 py-3.5 text-left transition-colors hover:bg-secondary/60",
                      isSelected && "bg-primary-soft/50",
                    )}
                  >
                    <div className="relative shrink-0">
                      <img src={avatar} alt="" className="size-11 rounded-xl object-cover" />
                      {isUnread && (
                        <span className="absolute -top-0.5 -right-0.5 size-3 rounded-full bg-emerald-500 ring-2 ring-background" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={cn(
                            "truncate text-sm",
                            isUnread ? "font-bold text-foreground" : "font-medium",
                          )}
                        >
                          {cv.creator_name}
                        </p>
                        <span className="shrink-0 text-[10px] text-muted-foreground">
                          {cv.date}
                        </span>
                      </div>
                      <p className="truncate text-[11px] font-medium text-primary">{cv.campaign}</p>
                      <p className="truncate text-xs text-muted-foreground">{cv.message}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end justify-between">
                      <Badge
                        variant="secondary"
                        className={cn(
                          "text-[10px] uppercase font-semibold",
                          isAccepted
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                            : "bg-amber-500/10 text-amber-600 dark:text-amber-400",
                        )}
                      >
                        {cv.status}
                      </Badge>
                    </div>
                  </button>
                );
              })}
          </div>
        </div>

        {/* Right Pane: Active Thread */}
        <div
          className={cn(
            "flex flex-col h-full min-h-0 overflow-hidden bg-background/50",
            !mobileOpen && "hidden lg:flex",
          )}
        >
          {!activeInquiry ? (
            <div className="flex flex-1 items-center justify-center p-8 text-center">
              <div>
                <MessageSquare className="mx-auto size-10 text-muted-foreground/40" />
                <h3 className="mt-3 font-display text-base font-semibold">Select a conversation</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Choose a creator thread from the left to review messages and collaborate.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="flex items-center gap-2.5 border-b border-border px-3 py-3 sm:px-4 bg-card/40">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Back to conversations"
                  className="shrink-0 rounded-xl lg:hidden"
                  onClick={() => setMobileOpen(false)}
                >
                  <ArrowLeft className="size-4" />
                </Button>
                <img
                  src={
                    activeInquiry.creator_avatar ||
                    `https://ui-avatars.com/api/?name=${encodeURIComponent(activeInquiry.creator_name)}&background=E0F2FE&color=0369A1&bold=true`
                  }
                  alt={activeInquiry.creator_name}
                  className="size-10 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <Link
                    to="/creators/$creatorId"
                    params={{ creatorId: activeInquiry.creator_id }}
                    className="inline-flex max-w-full items-center gap-1 text-sm font-semibold hover:text-primary"
                  >
                    <span className="truncate">{activeInquiry.creator_name}</span>
                    <BadgeCheck className="size-3.5 shrink-0 text-primary" />
                  </Link>
                  <p className="truncate text-xs text-muted-foreground">
                    @{activeInquiry.creator_handle} · {activeInquiry.budget}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                  <Badge
                    variant="outline"
                    className={cn(
                      "hidden rounded-full text-xs font-semibold sm:inline-flex",
                      activeInquiry.status === "ACCEPTED"
                        ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                        : "border-primary/20 bg-primary/10 text-primary",
                    )}
                  >
                    {activeInquiry.status === "ACCEPTED"
                      ? "✓ Proposal Accepted"
                      : activeInquiry.status}
                  </Badge>
                  <Button asChild size="sm" variant="outline" className="rounded-xl text-xs">
                    <Link
                      to="/creators/$creatorId"
                      params={{ creatorId: activeInquiry.creator_id }}
                    >
                      <span className="sm:hidden">Profile</span>
                      <span className="hidden sm:inline">View Profile</span>
                    </Link>
                  </Button>
                </div>
              </div>

              {/* Messages Body */}
              <div
                ref={messagesContainerRef}
                className="flex-1 min-h-0 space-y-4 overflow-y-auto px-4 py-5 bg-background/30"
              >
                {/* System Initial Card */}
                <div className="mx-auto max-w-md rounded-2xl border border-dashed border-border bg-card/60 p-4 text-center">
                  <Sparkles className="mx-auto size-5 text-primary" />
                  <h4 className="mt-1 font-display text-xs font-semibold">
                    {activeInquiry.campaign}
                  </h4>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Collaboration thread initiated with {activeInquiry.creator_name} on{" "}
                    {activeInquiry.date}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-primary">{activeInquiry.budget}</p>
                </div>

                {errorMessages && (
                  <div className="py-6 text-center space-y-2">
                    <p className="text-xs text-destructive">Failed to load messages.</p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="rounded-xl text-xs"
                      onClick={() => void refetchMessages()}
                    >
                      <RefreshCw className="size-3.5" /> Retry
                    </Button>
                  </div>
                )}

                {loadingMessages && (
                  <div className="space-y-3 py-4">
                    <Skeleton className="h-12 w-3/5 rounded-2xl" />
                    <Skeleton className="ml-auto h-12 w-2/5 rounded-2xl" />
                    <Skeleton className="h-12 w-1/2 rounded-2xl" />
                  </div>
                )}

                {!loadingMessages &&
                  !errorMessages &&
                  messages.map((m) => {
                    const isMe = (m as any).is_me ?? m.is_from_business ?? !m.is_from_creator;
                    return (
                      <div
                        key={m.id}
                        className={cn(
                          "max-w-[78%] rounded-2xl px-4 py-2.5 text-sm shadow-xs",
                          isMe
                            ? "ml-auto rounded-br-xs bg-primary text-primary-foreground"
                            : "mr-auto rounded-bl-xs border border-border bg-card text-foreground",
                        )}
                      >
                        <div className="mb-1 flex items-center justify-between gap-3 text-[10px] opacity-75">
                          <span className="font-semibold">
                            {isMe ? business?.company_name || "You" : m.sender_name}
                          </span>
                          <span>
                            {new Date(m.created_at).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed whitespace-pre-wrap">{m.body}</p>
                      </div>
                    );
                  })}
                {typingUser && (
                  <p className="text-[11px] italic text-muted-foreground">
                    {typingUser} is typing…
                  </p>
                )}
              </div>

              {/* Input Area */}
              <div className="border-t border-border p-3 bg-card/30">
                {contactGuard.isBlocked && (
                  <div className="mb-2 flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-[11px] font-medium text-destructive">
                    <ShieldAlert className="mt-0.5 size-4 shrink-0" />
                    <div>
                      <p className="font-semibold">Contact Sharing Blocked</p>
                      <p className="opacity-90">{contactGuard.reason}</p>
                    </div>
                  </div>
                )}
                <div className="mb-2 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1 font-medium">
                    <ShieldCheck className="size-3 shrink-0 text-emerald-600" />
                    Escrow Protected Chat · Phone numbers, emails & UPI links are disabled
                  </span>
                </div>
                <div className="mb-2 flex gap-2 overflow-x-auto pb-1">
                  {QUICK_TEMPLATES.map((t) => (
                    <button
                      key={t.label}
                      type="button"
                      onClick={() => setDraft(t.text)}
                      className="shrink-0 rounded-full border border-border px-3 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-end gap-2">
                  <Textarea
                    rows={1}
                    value={draft}
                    aria-label={`Message ${activeInquiry.creator_name}`}
                    onChange={(e) => handleDraftChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    placeholder={`Reply to ${activeInquiry.creator_name}…`}
                    className={cn(
                      "min-h-[44px] max-h-32 resize-none rounded-xl py-3 text-xs",
                      contactGuard.isBlocked && "border-destructive focus-visible:ring-destructive",
                    )}
                    disabled={sendMutation.isPending || sendingWs}
                  />
                  <Button
                    type="button"
                    aria-label="Send message"
                    className="rounded-xl"
                    onClick={handleSend}
                    disabled={
                      !draft.trim() || sendMutation.isPending || sendingWs || contactGuard.isBlocked
                    }
                  >
                    <Send className="size-4" />
                    <span className="hidden sm:inline">
                      {sendMutation.isPending || sendingWs ? "Sending..." : "Send"}
                    </span>
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
