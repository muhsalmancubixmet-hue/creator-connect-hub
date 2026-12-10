import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useNavigate,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider, useAuth } from "@/lib/auth-context";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();

  const isDynamicImportError =
    error?.message?.includes("Failed to fetch dynamically imported module") ||
    error?.message?.includes("Importing a module script failed") ||
    error?.message?.includes("dynamically imported module");

  useEffect(() => {
    if (isDynamicImportError && typeof window !== "undefined") {
      const key = "tsr_dynamic_import_reload";
      const lastReload = Number(sessionStorage.getItem(key) || 0);
      const now = Date.now();
      if (now - lastReload > 10000) {
        sessionStorage.setItem(key, String(now));
        window.location.reload();
      }
    }
  }, [isDynamicImportError]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {isDynamicImportError ? "Updating application..." : "This page didn't load"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {isDynamicImportError
            ? "A newer version or component bundle was updated. Refreshing your session..."
            : "Something went wrong on our end. You can try refreshing or head back home."}
        </p>
        {error?.message && !isDynamicImportError && (
          <details className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-left">
            <summary className="cursor-pointer text-xs font-medium text-destructive">
              Technical details
            </summary>
            <p className="mt-2 font-mono text-xs text-destructive break-words">
              {String(error.message).replace(/<[^>]*>/g, "").slice(0, 240)}
            </p>
          </details>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (isDynamicImportError && typeof window !== "undefined") {
                window.location.reload();
              } else {
                router.invalidate();
                reset();
              }
            }}
            className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {isDynamicImportError ? "Reload page" : "Try again"}
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-xl border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Influencers.com — Business Suite" },
      {
        name: "description",
        content:
          "Discover influencers anywhere in the world, build shortlists and run influencer campaigns end to end.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap",
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

const PUBLIC_PATHS = ["/login", "/signup", "/forgot-password", "/reset-password", "/sso-callback"];

/** Strict session guard: verifies active session via AuthProvider and redirects unauthenticated visitors to /login */
function AuthGate({ isPublic }: { isPublic: boolean }) {
  const { isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (isPublic || isLoading) return;
    if (!isAuthenticated) {
      const redirectTarget = pathname && pathname !== "/login" ? pathname : "/";
      void navigate({
        to: "/login",
        ...(redirectTarget !== "/" ? { search: { redirect: redirectTarget } } : {}),
        replace: true,
      });
    }
  }, [isPublic, isLoading, isAuthenticated, pathname, navigate]);

  if (isPublic) {
    return <Outlet />;
  }

  if (isLoading || !isAuthenticated) {
    return (
      <div role="status" className="grid min-h-screen place-items-center bg-background">
        <span className="size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <span className="sr-only">Authenticating business account...</span>
      </div>
    );
  }

  return <Outlet />;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isPublic = PUBLIC_PATHS.some((p) => pathname.startsWith(p));

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPreloadError = (e: Event) => {
      e.preventDefault();
      const key = "vite_preload_reload";
      const lastReload = Number(sessionStorage.getItem(key) || 0);
      const now = Date.now();
      if (now - lastReload > 10000) {
        sessionStorage.setItem(key, String(now));
        window.location.reload();
      }
    };
    window.addEventListener("vite:preloadError", onPreloadError);
    return () => window.removeEventListener("vite:preloadError", onPreloadError);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AuthGate isPublic={isPublic} />
        <Toaster position="bottom-right" richColors closeButton />
      </AuthProvider>
    </QueryClientProvider>
  );
}
