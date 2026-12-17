import { lazy, Suspense, useCallback, useRef, useState } from 'react'
import { Music2, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import {
  Link,
  Outlet,
  ScrollRestoration,
  useLocation,
  useMatches,
} from 'react-router-dom'
import {
  PORTAL_SHELL_COPY,
  PORTAL_SIDEBAR_ID,
} from '@/app/constants/navigation'
import { Spinner } from '@/shared/components/shadcn/ui/spinner'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/shared/components/shadcn/ui/tooltip'
import { ThemeToggle } from '@/shared/components/ui/ThemeToggle'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import {
  syncPreferencesDom,
  usePreferencesStore,
} from '@/shared/stores/preferences.store'
import { useSessionStore } from '@/shared/stores/session.store'
import { useSidebarStore } from '@/shared/stores/sidebar.store'
import { cn } from '@/shared/utils/cn'

const PortalSidebar = lazy(() =>
  import('@/app/layouts/PortalSidebar').then((module) => ({
    default: module.PortalSidebar,
  })),
)

const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)'

function RouteFallback() {
  return (
    <div
      role="status"
      className="flex min-h-[50vh] items-center justify-center"
    >
      <Spinner aria-hidden="true" className="size-8 text-primary" />
      <span className="sr-only">{PORTAL_SHELL_COPY.routeLoading}</span>
    </div>
  )
}

function GlobalStatusAnnouncer({ pathname }: { pathname: string }) {
  const lastAnnouncement = usePreferencesStore(
    (state) => state.lastAnnouncement,
  )

  // `/settings` mounts its own `data-slot="settings-live-status"` live region.
  if (pathname === '/settings' || pathname === '/settings/') {
    return null
  }

  return (
    <p
      data-slot="global-status-announcer"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="sr-only"
    >
      {lastAnnouncement ? (
        <span key={lastAnnouncement.id}>{lastAnnouncement.message}</span>
      ) : null}
    </p>
  )
}

let lastPathname: string | null = null
let pathnameVisitId = 0

/**
 * Preserves scroll offsets on same-pathname POP navigations (e.g. closing
 * `/chord-library?chord=G7` via Back or `navigate(-1)`) while forcing
 * cross-pathname POP navigations (e.g. `/settings` → Back → `/chord-library`)
 * to miss saved offsets and start at the top (`Spec 009 FR-4 / EC-4`).
 */
function getScrollRestorationKey(location: {
  pathname: string
  key: string
}): string {
  if (location.pathname !== lastPathname) {
    lastPathname = location.pathname
    pathnameVisitId += 1
  }
  return `${pathnameVisitId}:${location.key}`
}

function hasStudioLayout(matches: ReturnType<typeof useMatches>): boolean {
  return matches.some(
    (match) =>
      typeof match.handle === 'object' &&
      match.handle !== null &&
      'layoutMode' in match.handle &&
      (match.handle as { layoutMode?: unknown }).layoutMode === 'studio',
  )
}

function hasPlaybackLayout(matches: ReturnType<typeof useMatches>): boolean {
  return matches.some(
    (match) =>
      typeof match.handle === 'object' &&
      match.handle !== null &&
      'layoutMode' in match.handle &&
      (match.handle as { layoutMode?: unknown }).layoutMode === 'playback',
  )
}

function hasHiddenSidebar(matches: ReturnType<typeof useMatches>): boolean {
  return matches.some(
    (match) =>
      typeof match.handle === 'object' &&
      match.handle !== null &&
      'hideSidebar' in match.handle &&
      (match.handle as { hideSidebar?: unknown }).hideSidebar === true,
  )
}

function hasHiddenHeader(matches: ReturnType<typeof useMatches>): boolean {
  return matches.some(
    (match) =>
      typeof match.handle === 'object' &&
      match.handle !== null &&
      'hideHeader' in match.handle &&
      (match.handle as { hideHeader?: unknown }).hideHeader === true,
  )
}

/**
 * Root layout owning top-level landmarks (skip link, sidebar, header, main,
 * footer), theme toggle, and route-level `<Suspense>` (Spec 004 FR-1..FR-6).
 *
 * - Public/auth routes (`!isAuthenticated` or `handle: { hideSidebar: true }`):
 *   minimal full-width header (Melodium brand + ThemeToggle), `<main>`, footer.
 * - Authenticated portal routes: full-height left `PortalSidebar` (animated
 *   desktop mini-rail + `< lg` Sheet drawer) alongside a compact `h-14` top bar
 *   (toggle + ThemeToggle), `<main>`, and conditional footer.
 * - Studio routes (`handle: { layoutMode: 'studio' }`): lock desktop viewport
 *   height (`lg:h-dvh lg:overflow-hidden`), omit global footer, and auto-collapse
 *   the desktop sidebar per studio visit (`location.pathname`) without `useEffect`.
 * - Playback routes (`handle: { layoutMode: 'playback', hideSidebar: true, hideHeader: true }`):
 *   full-viewport `h-dvh overflow-hidden` shell omitting sidebar, global header,
 *   and footer while retaining `<ScrollRestoration />`, skip link, and `<main>` (Spec 010 FR-1).
 */
export function RootLayout() {
  const location = useLocation()
  const matches = useMatches()
  const isStudio = hasStudioLayout(matches)
  const hideSidebar = hasHiddenSidebar(matches)
  const hideHeader = hasHiddenHeader(matches)
  const isPlayback =
    hasPlaybackLayout(matches) || (hideSidebar && hideHeader)

  const isAuthenticated = useSessionStore((state) => state.isAuthenticated)
  const profile = useSessionStore((state) => state.profile)
  const signingOut = useSessionStore((state) => state.signingOut)
  const requestLogout = useSessionStore((state) => state.requestLogout)

  const isDesktop = useMediaQuery(DESKTOP_MEDIA_QUERY)
  const persistedDesktopExpanded = useSidebarStore(
    (state) => state.desktopExpanded,
  )
  const toggleDesktop = useSidebarStore((state) => state.toggleDesktop)

  // Zero-`useEffect` studio auto-collapse (scoped per studio visit) & mobile drawer auto-close.
  const [studioOverride, setStudioOverride] = useState<{
    visitId: number
    expanded: boolean
  } | null>(null)
  const [studioTrack, setStudioTrack] = useState<{
    isStudio: boolean
    pathname: string
    visitId: number
  }>({
    isStudio,
    pathname: location.pathname,
    visitId: isStudio ? 1 : 0,
  })
  const [mobileOpenLocationKey, setMobileOpenLocationKey] = useState<
    string | null
  >(null)
  const [prevIsDesktop, setPrevIsDesktop] = useState(isDesktop)

  let activeStudioVisitId = studioTrack.visitId
  if (
    studioTrack.isStudio !== isStudio ||
    (isStudio && studioTrack.pathname !== location.pathname)
  ) {
    activeStudioVisitId = isStudio
      ? studioTrack.visitId + 1
      : studioTrack.visitId
    setStudioTrack({
      isStudio,
      pathname: location.pathname,
      visitId: activeStudioVisitId,
    })
    if (studioOverride !== null) {
      setStudioOverride(null)
    }
  }

  if (prevIsDesktop !== isDesktop) {
    setPrevIsDesktop(isDesktop)
    if (isDesktop && mobileOpenLocationKey !== null) {
      setMobileOpenLocationKey(null)
    }
  }

  const showPortalSidebar = isAuthenticated && !hideSidebar
  const isDesktopExpanded = isStudio
    ? studioOverride?.visitId === activeStudioVisitId
      ? studioOverride.expanded
      : false
    : persistedDesktopExpanded
  const isMobileDrawerOpen =
    showPortalSidebar && !isDesktop && mobileOpenLocationKey === location.key

  const handleToggleDesktopSidebar = () => {
    if (isStudio) {
      setStudioOverride({
        visitId: activeStudioVisitId,
        expanded: !isDesktopExpanded,
      })
      return
    }
    toggleDesktop()
  }

  const handleMobileDrawerOpenChange = (open: boolean) => {
    setMobileOpenLocationKey(open ? location.key : null)
  }

  const lastMountedPathnameRef = useRef<string | null>(null)

  // On every pathname change, `<main key={location.pathname}>` remounts:
  // clear stale polite announcements, sync `data-accent` for the active route,
  // scroll immediately to the top, and focus `<main>` with `preventScroll: true`
  // so focusing below the sticky header never offsets scroll (no `useEffect`).
  const handleMainMount = useCallback((element: HTMLElement | null) => {
    if (!element) return
    const currentPathname = element.dataset.pathname
    if (
      currentPathname !== undefined &&
      lastMountedPathnameRef.current !== null &&
      lastMountedPathnameRef.current !== currentPathname
    ) {
      usePreferencesStore.getState().clearAnnouncement()
    }
    if (currentPathname !== undefined) {
      lastMountedPathnameRef.current = currentPathname
    }
    syncPreferencesDom(currentPathname)
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    element.focus({ preventScroll: true })
  }, [])

  const desktopToggleLabel = isDesktopExpanded
    ? PORTAL_SHELL_COPY.collapseSidebarLabel
    : PORTAL_SHELL_COPY.expandSidebarLabel

  if (isPlayback) {
    return (
      <div
        data-layout-mode="playback"
        data-shell="fullscreen"
        className="relative flex h-dvh w-full flex-col overflow-hidden"
      >
        <ScrollRestoration getKey={getScrollRestorationKey} />
        <GlobalStatusAnnouncer pathname={location.pathname} />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
        >
          {PORTAL_SHELL_COPY.skipToMain}
        </a>

        <main
          id="main-content"
          key={location.pathname}
          data-pathname={location.pathname}
          ref={handleMainMount}
          tabIndex={-1}
          className="relative flex min-h-0 flex-1 flex-col overflow-hidden outline-none"
        >
          <Suspense fallback={<RouteFallback />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    )
  }

  if (!showPortalSidebar) {
    return (
      <div
        data-layout-mode={isStudio ? 'studio' : 'default'}
        data-shell="public"
        className={cn(
          'flex flex-col',
          isStudio ? 'min-h-dvh lg:h-dvh lg:overflow-hidden' : 'min-h-svh',
        )}
      >
        <ScrollRestoration getKey={getScrollRestorationKey} />
        <GlobalStatusAnnouncer pathname={location.pathname} />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
        >
          {PORTAL_SHELL_COPY.skipToMain}
        </a>

        {!hideHeader && (
          <header
            data-slot="app-header"
            className="sticky top-0 z-40 shrink-0 border-b border-border/80 bg-background/75 backdrop-blur-md"
          >
            <div
              data-slot="app-header-inner"
              className="flex h-14 w-full items-center justify-between px-4 sm:px-5"
            >
              <Link
                to={isAuthenticated ? '/' : '/login'}
                className="flex shrink-0 items-center gap-2 font-heading text-lg font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Music2 aria-hidden="true" className="size-5 text-primary" />
                {PORTAL_SHELL_COPY.brandName}
              </Link>
              <ThemeToggle />
            </div>
          </header>
        )}

        <main
          id="main-content"
          key={location.pathname}
          data-pathname={location.pathname}
          ref={handleMainMount}
          tabIndex={-1}
          className={cn(
            'flex-1 outline-none',
            isStudio && 'flex min-h-0 flex-col',
          )}
        >
          <Suspense fallback={<RouteFallback />}>
            <Outlet />
          </Suspense>
        </main>

        {!isStudio && (
          <footer className="border-t border-border py-6 text-center text-sm text-muted-foreground">
            {PORTAL_SHELL_COPY.footerTagline}
          </footer>
        )}
      </div>
    )
  }

  return (
    <div
      data-layout-mode={isStudio ? 'studio' : 'default'}
      data-shell="portal"
      className={cn(
        'flex w-full',
        isStudio ? 'min-h-dvh lg:h-dvh lg:overflow-hidden' : 'min-h-svh',
      )}
    >
      <ScrollRestoration getKey={getScrollRestorationKey} />
      <GlobalStatusAnnouncer pathname={location.pathname} />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        {PORTAL_SHELL_COPY.skipToMain}
      </a>

      <Suspense
        fallback={
          isDesktop ? (
            <div
              aria-hidden="true"
              className={cn(
                'sticky top-0 z-30 h-dvh shrink-0 border-r border-sidebar-border bg-sidebar/85',
                isDesktopExpanded ? 'w-64' : 'w-[5.1rem]',
              )}
            />
          ) : null
        }
      >
        <PortalSidebar
          isDesktop={isDesktop}
          isExpanded={isDesktopExpanded}
          isMobileOpen={isMobileDrawerOpen}
          profile={profile}
          signingOut={signingOut}
          onMobileOpenChange={handleMobileDrawerOpenChange}
          onLogout={requestLogout}
        />
      </Suspense>

      <div
        data-slot="portal-content-shell"
        className={cn(
          'flex min-w-0 flex-1 flex-col',
          isStudio && 'min-h-0 lg:overflow-hidden',
        )}
      >
        {!hideHeader && (
          <header
            data-slot="app-header"
            className="sticky top-0 z-40 shrink-0 border-b border-border/80 bg-background/75 backdrop-blur-md"
          >
            <div
              data-slot="app-header-inner"
              className="flex h-14 w-full items-center justify-between gap-3 px-4 sm:px-5"
            >
              {isDesktop ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      data-slot="sidebar-desktop-toggle"
                      aria-label={desktopToggleLabel}
                      aria-expanded={isDesktopExpanded}
                      aria-controls={PORTAL_SIDEBAR_ID}
                      onClick={handleToggleDesktopSidebar}
                      className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-border bg-background text-foreground transition-[background-color,color,transform] duration-150 ease-out select-none hover:bg-accent hover:text-accent-foreground active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none motion-reduce:active:scale-100"
                    >
                      {isDesktopExpanded ? (
                        <PanelLeftClose aria-hidden="true" className="size-4" />
                      ) : (
                        <PanelLeftOpen aria-hidden="true" className="size-4" />
                      )}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" sideOffset={8}>
                    {desktopToggleLabel}
                  </TooltipContent>
                </Tooltip>
              ) : (
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    data-slot="sidebar-mobile-trigger"
                    aria-label={PORTAL_SHELL_COPY.openMobileMenuLabel}
                    aria-expanded={isMobileDrawerOpen}
                    onClick={() => handleMobileDrawerOpenChange(true)}
                    className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-border bg-background text-foreground transition-[background-color,color,transform] duration-150 ease-out select-none hover:bg-accent hover:text-accent-foreground active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none motion-reduce:active:scale-100"
                  >
                    <PanelLeftOpen aria-hidden="true" className="size-4" />
                  </button>
                  <Link
                    to="/"
                    className="flex shrink-0 items-center gap-2 font-heading text-lg font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <Music2 aria-hidden="true" className="size-5 text-primary" />
                    {PORTAL_SHELL_COPY.brandName}
                  </Link>
                </div>
              )}

              <ThemeToggle />
            </div>
          </header>
        )}

        <main
          id="main-content"
          key={location.pathname}
          data-pathname={location.pathname}
          ref={handleMainMount}
          tabIndex={-1}
          className={cn(
            'flex-1 outline-none',
            isStudio && 'flex min-h-0 flex-col',
          )}
        >
          <Suspense fallback={<RouteFallback />}>
            <Outlet />
          </Suspense>
        </main>

        {!isStudio && (
          <footer className="border-t border-border py-6 text-center text-sm text-muted-foreground">
            {PORTAL_SHELL_COPY.footerTagline}
          </footer>
        )}
      </div>
    </div>
  )
}
