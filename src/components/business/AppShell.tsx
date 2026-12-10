import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  BarChart3,
  Bookmark,
  Building2,
  CheckCheck,
  ChevronDown,
  CircleHelp,
  Compass,
  CreditCard,
  FileText,
  Film,
  LayoutDashboard,
  LogOut,
  Mail,
  Megaphone,
  MessageSquare,
  Search,
  Settings,
  Menu,
  Sparkles,
  UserRound,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CURRENCIES,
  CURRENCY_CODES,
  setDisplayCurrency,
  useDisplayCurrency,
  type CurrencyCode,
} from "@/lib/currency";
import { useAuth } from "@/lib/auth-context";
import {
  getBusinessInquiriesUnreadCount,
  getBusinessNotifications,
  markBusinessNotificationRead,
  openMarketplaceWithSSO,
  type BusinessNotificationItem,
} from "@/lib/business-api";

const nav = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/discover", label: "Discover Influencers", icon: Compass },
  { to: "/posts", label: "Posts & Collabs", icon: Film },
  { to: "/shortlists", label: "Shortlists", icon: Bookmark },
  { to: "/requirements", label: "Requirements", icon: FileText },
  { to: "/campaigns", label: "Campaigns", icon: Megaphone },
  { to: "/messages", label: "Messages", icon: MessageSquare },
  { to: "/saved-searches", label: "Saved Searches", icon: Search },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/business-profile", label: "Business Profile", icon: Building2 },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

const mobileNav = [
  { to: "/", label: "Home", icon: LayoutDashboard },
  { to: "/discover", label: "Discover", icon: Compass },
  { to: "/campaigns", label: "Campaigns", icon: Megaphone },
  { to: "/messages", label: "Messages", icon: MessageSquare },
  { to: "/shortlists", label: "Saved", icon: Bookmark },
] as const;

function Brand({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link
      to="/"
      onClick={onNavigate}
      aria-label="Influencers.com Business Suite Home"
      className="flex items-center gap-2.5 px-2"
    >
      <span className="grid size-9 place-items-center rounded-xl gradient-primary text-primary-foreground shadow-soft">
        <Sparkles className="size-4.5" />
      </span>
      <span className="leading-tight">
        <span className="block font-display text-[15px] font-semibold tracking-tight">
          Influencers<span className="text-primary">.com</span>
        </span>
        <span className="block text-[11px] text-muted-foreground">Business Suite</span>
      </span>
    </Link>
  );
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  // Query dynamic unread incoming messages count from the backend
  const { data: unreadData } = useQuery({
    queryKey: ["business-unread-count"],
    queryFn: getBusinessInquiriesUnreadCount,
    refetchInterval: 8000,
  });
  const unreadMessagesCount = unreadData?.unread_count ?? 0;

  return (
    <nav aria-label="Primary navigation" className="space-y-1">
      {nav.map((item) => {
        const active = item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
        const Icon = item.icon;
        const showBadge = item.to === "/messages" && unreadMessagesCount > 0;
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
              active
                ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-soft"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground",
            )}
          >
            <Icon className={cn("size-4.5 shrink-0", active && "text-primary")} />
            <span className="truncate">{item.label}</span>
            {showBadge ? (
              <Badge className="ml-auto h-5 min-w-5 justify-center rounded-full bg-accent px-1.5 text-[11px] text-accent-foreground">
                {unreadMessagesCount}
              </Badge>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

function PlanCard({ onNavigate }: { onNavigate?: () => void }) {
  const { business } = useAuth();
  const planName = business?.subscription_plan || "Free";
  return (
    <div className="rounded-2xl border border-border gradient-hero p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-primary">{planName}</p>
      <p className="mt-1 text-sm text-muted-foreground">Active workspace plan</p>
      <Button asChild size="sm" className="mt-3 w-full rounded-xl">
        <Link to="/subscription" onClick={onNavigate}>
          Manage plan
        </Link>
      </Button>
    </div>
  );
}

function Sidebar() {
  return (
    <aside className="hidden w-[272px] shrink-0 border-r border-sidebar-border bg-sidebar lg:flex lg:flex-col lg:sticky lg:top-0 lg:h-screen">
      <div className="flex h-16 items-center border-b border-sidebar-border px-4">
        <Brand />
      </div>
      <ScrollArea className="flex-1 px-3 py-4">
        <NavLinks />
      </ScrollArea>
      <div className="p-3">
        <PlanCard />
      </div>
    </aside>
  );
}

function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const { data: notificationsList = [] } = useQuery<BusinessNotificationItem[]>({
    queryKey: ["business-notifications"],
    queryFn: getBusinessNotifications,
    refetchInterval: 15000,
  });

  const markReadMutation = useMutation({
    mutationFn: markBusinessNotificationRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["business-notifications"] });
    },
    onError: () => {
      toast.error("Failed to mark notification as read.");
    },
  });

  const markAllMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const results = await Promise.allSettled(ids.map((id) => markBusinessNotificationRead(id)));
      if (results.some((r) => r.status === "rejected")) {
        throw new Error("Some notifications could not be marked as read");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["business-notifications"] });
    },
    onError: () => {
      toast.error("Failed to mark all notifications as read.");
    },
  });

  const unreadItems = notificationsList.filter((n) => !n.is_read);
  const unread = unreadItems.length;
  const unreadLabel = unread > 99 ? "99+" : unread;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative rounded-xl"
          aria-label="Notifications"
        >
          <Bell className="size-5" />
          {unread > 0 && (
            <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-semibold text-accent-foreground">
              {unreadLabel}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[calc(100vw-2rem)] sm:w-[360px] rounded-2xl p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <p className="font-display text-sm font-semibold">Notifications</p>
          <div className="flex items-center gap-3">
            {unread > 0 && (
              <button
                type="button"
                disabled={markAllMutation.isPending}
                onClick={() => markAllMutation.mutate(unreadItems.map((n) => n.id))}
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <CheckCheck className="size-3.5" /> Mark all read
              </button>
            )}
            <Link
              to="/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-medium text-primary hover:underline"
            >
              View all
            </Link>
          </div>
        </div>
        <ScrollArea className="max-h-[360px]">
          {notificationsList.length === 0 ? (
            <div className="p-4 text-center text-xs text-muted-foreground">No notifications</div>
          ) : (
            <div className="divide-y divide-border">
              {notificationsList.slice(0, 6).map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    if (!n.is_read) markReadMutation.mutate(n.id);
                  }}
                  className={cn(
                    "flex w-full items-start gap-2.5 p-3 text-left text-xs transition-colors hover:bg-secondary/60",
                    !n.is_read && "bg-primary/5",
                  )}
                >
                  <span
                    className={cn(
                      "mt-1.5 size-2 shrink-0 rounded-full",
                      n.is_read ? "bg-transparent" : "bg-primary",
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground">{n.title}</p>
                    <p className="text-muted-foreground mt-0.5 line-clamp-2">{n.message}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}

function ProfileMenu() {
  const { business, isAuthenticated, logout } = useAuth();

  if (!isAuthenticated && !business) {
    return (
      <div className="flex items-center gap-2">
        <Button asChild size="sm" variant="outline" className="rounded-xl text-xs">
          <Link to="/login">Sign In</Link>
        </Button>
      </div>
    );
  }

  const name = business?.company_name || "Brand Workspace";
  const initials = name.slice(0, 2).toUpperCase();
  const email = business?.contact_email || "";
  const logo = business?.logo_url || "";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Account menu"
          className="flex items-center gap-2 rounded-xl border border-border bg-card py-1.5 pl-1.5 pr-2.5 transition-colors hover:bg-secondary"
        >
          <Avatar className="size-7 rounded-lg">
            <AvatarImage src={logo} alt={name} />
            <AvatarFallback className="rounded-lg text-xs">{initials}</AvatarFallback>
          </Avatar>
          <span className="hidden max-w-[140px] truncate text-sm font-medium sm:block">{name}</span>
          <ChevronDown className="size-4 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 rounded-2xl">
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          <p className="font-semibold text-foreground">{name}</p>
          <p className="truncate text-[11px]">{email}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/business-profile">
            <Building2 className="size-4" /> View Business Profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/settings">
            <Settings className="size-4" /> Account Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/subscription">
            <CreditCard className="size-4" /> Subscription
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void openMarketplaceWithSSO("/")}>
          <Compass className="size-4" /> Open Public Marketplace
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={logout}
          className="cursor-pointer text-destructive focus:text-destructive"
        >
          <LogOut className="size-4" /> Logout
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Header() {
  const [query, setQuery] = useState("");
  const [helpOpen, setHelpOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-1.5 border-b border-border bg-background/85 px-2.5 backdrop-blur-xl sm:gap-3 sm:px-4 lg:px-6">
      <Sheet open={navOpen} onOpenChange={setNavOpen}>
        <SheetTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Open navigation menu"
            className="rounded-xl lg:hidden"
          >
            <Menu className="size-5" />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-[280px] bg-sidebar p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <div className="flex h-16 items-center border-b border-sidebar-border px-4">
            <Brand onNavigate={() => setNavOpen(false)} />
          </div>
          <ScrollArea className="h-[calc(100vh-4rem)] px-3 py-4">
            <NavLinks onNavigate={() => setNavOpen(false)} />
            <div className="mt-4">
              <PlanCard onNavigate={() => setNavOpen(false)} />
            </div>
          </ScrollArea>
        </SheetContent>
      </Sheet>

      <Link
        to="/"
        aria-label="Influencers.com Business Suite Home"
        className="hidden sm:block lg:hidden"
      >
        <span className="grid size-9 place-items-center rounded-xl gradient-primary text-primary-foreground">
          <Sparkles className="size-4.5" />
        </span>
      </Link>

      <form
        className="relative hidden flex-1 md:block md:max-w-md"
        onSubmit={(e) => {
          e.preventDefault();
          const trimmed = query.trim();
          void navigate({
            to: "/discover",
            search: trimmed ? { q: trimmed } : {},
          });
        }}
      >
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search creators by name, category, location…"
          className="h-10 rounded-xl border-border bg-secondary/60 pl-9"
        />
      </form>

      <div className="ml-auto flex items-center gap-1 sm:gap-1.5">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Search creators"
          className="rounded-xl md:hidden"
          asChild
        >
          <Link to="/discover" aria-label="Search creators">
            <Search className="size-5" />
          </Link>
        </Button>
        <CurrencySwitcher />
        <NotificationsBell />
        <Button
          variant="ghost"
          size="icon"
          aria-label="Help & Support"
          className="hidden rounded-xl sm:inline-flex"
          onClick={() => setHelpOpen(true)}
        >
          <CircleHelp className="size-5" />
        </Button>
        <ProfileMenu />
      </div>

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Business Suite Help &amp; Support</DialogTitle>
            <DialogDescription>
              Quick guides and direct support for managing campaigns and creator inquiries.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2 text-sm">
            <div className="rounded-xl border border-border p-3">
              <p className="font-medium">Discover &amp; Shortlist</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Filter creators by category, location, followers, and budget, save searches for
                alerts, or compare up to 4 creators side by side.
              </p>
            </div>
            <div className="rounded-xl border border-border p-3">
              <p className="font-medium">Need Account or Billing Assistance?</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Reach our Business Support team anytime at{" "}
                <a href="mailto:support@influencers.com" className="text-primary underline">
                  support@influencers.com
                </a>
                .
              </p>
            </div>
          </div>
          <DialogFooter className="flex flex-row flex-wrap justify-between gap-2 sm:justify-between">
            <Button asChild variant="outline" className="rounded-xl">
              <a href="mailto:support@influencers.com?subject=Business%20Suite%20Support">
                <Mail className="size-4" /> Email Support
              </a>
            </Button>
            <Button className="rounded-xl" onClick={() => setHelpOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </header>
  );
}

function BottomNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
    >
      <div className="grid grid-cols-5">
        {mobileNav.map((item) => {
          const active = item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors",
                active ? "text-primary" : "text-muted-foreground",
              )}
            >
              <Icon className="size-5" />
              <span className="max-w-full truncate px-0.5">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function CurrencySwitcher() {
  const currency = useDisplayCurrency();
  return (
    <Select value={currency} onValueChange={(v) => setDisplayCurrency(v as CurrencyCode)}>
      <SelectTrigger
        aria-label="Display currency"
        className="h-9 w-[66px] rounded-xl text-xs font-medium sm:w-[76px]"
      >
        <SelectValue>{currency}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {CURRENCY_CODES.map((c) => (
          <SelectItem key={c} value={c}>
            {c} · {CURRENCIES[c].name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  // Remount page content when display currency changes so all prices re-format.
  const currency = useDisplayCurrency();
  return (
    <div className="flex min-h-screen bg-surface">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header />
        <main key={currency} className="flex-1 px-4 pb-24 pt-5 lg:px-8 lg:pb-10 lg:pt-7">
          {children}
        </main>
        <BottomNav />
      </div>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-semibold tracking-tight break-words lg:text-[28px]">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export { UserRound };
