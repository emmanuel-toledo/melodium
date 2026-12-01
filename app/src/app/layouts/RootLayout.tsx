import { Suspense, useCallback } from "react";
import { Music2 } from "lucide-react";
import { Link, Outlet, ScrollRestoration, useLocation } from "react-router-dom";
import { Spinner } from "@/shared/components/shadcn/ui/spinner";
import { ThemeToggle } from "@/shared/components/ui/ThemeToggle";

function RouteFallback() {
  return (
    <div
      role="status"
      className="flex min-h-[50vh] items-center justify-center"
    >
      <Spinner aria-label="Cargando página…" className="size-8 text-primary" />
      <span className="sr-only">Cargando página…</span>
    </div>
  );
}

let scrollKeyCounter = 0;

/**
 * Forces React Router's `<ScrollRestoration />` to miss any saved Y offset on
 * POP (Back/Forward) navigations so every screen transition starts at the top,
 * while still letting React Router manage `history.scrollRestoration = 'manual'`.
 */
function alwaysScrollToTopKey(): string {
  scrollKeyCounter += 1;
  return `scroll-top-${scrollKeyCounter}`;
}

/**
 * Root layout: top-level landmarks (skip link, header, main, footer),
 * theme toggle and route-level `<Suspense>`.
 */
export function RootLayout() {
  const location = useLocation();

  // On every pathname change, `<main key={location.pathname}>` remounts:
  // scroll immediately to the top and focus `<main>` with `preventScroll: true`
  // so focusing below the sticky header never offsets scroll (no `useEffect`).
  const handleMainMount = useCallback((element: HTMLElement | null) => {
    if (!element) return;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    element.focus({ preventScroll: true });
  }, []);

  return (
    <div className="flex min-h-svh flex-col">
      <ScrollRestoration getKey={alwaysScrollToTopKey} />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Saltar al contenido principal
      </a>

      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4">
          <Link
            to="/"
            className="flex items-center gap-2 font-heading text-lg font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Music2 aria-hidden="true" className="size-5 text-primary" />
            Melodium
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main
        id="main-content"
        key={location.pathname}
        ref={handleMainMount}
        tabIndex={-1}
        className="flex-1 outline-none"
      >
        <Suspense fallback={<RouteFallback />}>
          <Outlet />
        </Suspense>
      </main>

      <footer className="border-t border-border py-6 text-center text-sm text-muted-foreground">
        Melodium — Composiciones musicales en un solo lugar
      </footer>
    </div>
  );
}
