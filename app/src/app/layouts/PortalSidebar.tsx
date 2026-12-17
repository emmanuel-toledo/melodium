import type { ReactNode } from "react";
import { LogOut, Music2 } from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import { toast } from "sonner";
import {
  PORTAL_BOTTOM_NAV_LINKS,
  PORTAL_PRIMARY_NAV_LINKS,
  PORTAL_PRIMARY_UPCOMING_ITEMS,
  PORTAL_SHELL_COPY,
  PORTAL_SIDEBAR_ID,
  type PortalNavLinkItem,
  type PortalNavUpcomingItem,
} from "@/app/constants/navigation";
import { Badge } from "@/shared/components/shadcn/ui/badge";
import { Separator } from "@/shared/components/shadcn/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/shared/components/shadcn/ui/sheet";
import { Spinner } from "@/shared/components/shadcn/ui/spinner";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/shared/components/shadcn/ui/tooltip";
import { AccountAvatar } from "@/shared/components/ui/AccountAvatar";
import type { SessionProfile } from "@/shared/interfaces/session.interface";
import { resolveAccountName } from "@/shared/utils/accountFormat";
import { cn } from "@/shared/utils/cn";

export interface PortalSidebarProps {
  isDesktop: boolean;
  isExpanded: boolean;
  isMobileOpen: boolean;
  profile: SessionProfile | null;
  signingOut: boolean;
  onMobileOpenChange: (open: boolean) => void;
  onLogout: () => void;
}

interface SidebarTooltipProps {
  enabled: boolean;
  label: ReactNode;
  children: ReactNode;
}

function SidebarTooltip({ enabled, label, children }: SidebarTooltipProps) {
  if (!enabled) return <>{children}</>;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={10}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

interface SidebarNavContentProps {
  isExpanded: boolean;
  isMobileDrawer: boolean;
  profile: SessionProfile | null;
  signingOut: boolean;
  onNavigate?: () => void;
  onLogout: () => void;
}

function SidebarNavLinkRow({
  item,
  isExpanded,
  showTooltip,
  signingOut,
  onNavigate,
}: {
  item: PortalNavLinkItem;
  isExpanded: boolean;
  showTooltip: boolean;
  signingOut: boolean;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;

  const link = (
    <NavLink
      to={item.to}
      end={item.end}
      aria-disabled={signingOut || undefined}
      tabIndex={signingOut ? -1 : undefined}
      onClick={(event) => {
        if (signingOut) {
          event.preventDefault();
          return;
        }
        onNavigate?.();
      }}
      className={cn(
        "group relative flex h-14 min-w-14 w-full items-center overflow-hidden rounded-lg text-sm font-medium whitespace-nowrap select-none",
        "text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out",
        "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground active:scale-[0.98]",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-ring",
        "motion-reduce:transition-none motion-reduce:active:scale-100",
        "aria-[current=page]:bg-accent/90 aria-[current=page]:font-semibold aria-[current=page]:text-accent-foreground",
        signingOut && "pointer-events-none opacity-60",
      )}
    >
      <span className="flex size-14 shrink-0 items-center justify-center">
        <Icon
          aria-hidden="true"
          className="size-[22.5px] shrink-0 transition-colors group-aria-[current=page]:text-primary"
        />
      </span>
      <span
        className={cn(
          "-ml-1 truncate pr-3 motion-safe:transition-[opacity,transform] motion-safe:duration-200",
          isExpanded
            ? "translate-x-0 opacity-100"
            : "pointer-events-none -translate-x-2 opacity-0",
        )}
      >
        {item.label}
      </span>
    </NavLink>
  );

  return (
    <li>
      <SidebarTooltip enabled={showTooltip} label={item.label}>
        {link}
      </SidebarTooltip>
    </li>
  );
}

function SidebarUpcomingRow({
  item,
  isExpanded,
  showTooltip,
  signingOut,
  onNavigate,
}: {
  item: PortalNavUpcomingItem;
  isExpanded: boolean;
  showTooltip: boolean;
  signingOut: boolean;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;

  const button = (
    <button
      type="button"
      disabled={signingOut}
      aria-description={PORTAL_SHELL_COPY.upcomingSrSuffix}
      onClick={() => {
        onNavigate?.();
        toast.info(item.toastMessage, { id: item.toastId });
      }}
      className={cn(
        "group relative flex h-14 min-w-14 w-full cursor-pointer items-center overflow-hidden rounded-lg text-left text-sm font-medium whitespace-nowrap select-none",
        "text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out",
        "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground active:scale-[0.98]",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-ring",
        "disabled:pointer-events-none disabled:opacity-60",
        "motion-reduce:transition-none motion-reduce:active:scale-100",
      )}
    >
      <span className="flex size-14 shrink-0 items-center justify-center">
        <Icon aria-hidden="true" className="size-[22.5px] shrink-0" />
      </span>
      <span
        className={cn(
          "-ml-1 flex min-w-0 flex-1 items-center justify-between gap-2 pr-3 motion-safe:transition-[opacity,transform] motion-safe:duration-200",
          isExpanded
            ? "translate-x-0 opacity-100"
            : "pointer-events-none -translate-x-2 opacity-0",
        )}
      >
        <span className="truncate">{item.label}</span>
        <Badge
          variant="secondary"
          aria-hidden="true"
          className="h-5 px-1.5 text-[10px] font-medium"
        >
          {item.badgeLabel}
        </Badge>
      </span>
    </button>
  );

  return (
    <li>
      <SidebarTooltip enabled={showTooltip} label={item.tooltipLabel}>
        {button}
      </SidebarTooltip>
    </li>
  );
}

function SidebarNavContent({
  isExpanded,
  isMobileDrawer,
  profile,
  signingOut,
  onNavigate,
  onLogout,
}: SidebarNavContentProps) {
  const showCollapsedTooltips = !isMobileDrawer && !isExpanded;
  const displayName = profile?.displayName ?? null;
  const trimmedEmail = profile?.email?.trim() ?? "";
  const resolvedName = resolveAccountName(displayName, trimmedEmail || null);
  const logoutText = signingOut
    ? PORTAL_SHELL_COPY.loggingOutLabel
    : PORTAL_SHELL_COPY.logoutLabel;

  const brandLink = (
    <Link
      to="/"
      aria-label={!isExpanded ? PORTAL_SHELL_COPY.brandName : undefined}
      aria-disabled={signingOut || undefined}
      tabIndex={signingOut ? -1 : undefined}
      onClick={(event) => {
        if (signingOut) {
          event.preventDefault();
          return;
        }
        onNavigate?.();
      }}
      className={cn(
        "flex h-11 w-full items-center overflow-hidden rounded-lg font-heading text-lg font-semibold whitespace-nowrap text-sidebar-foreground transition-colors select-none",
        "hover:text-sidebar-foreground/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-ring",
        signingOut && "pointer-events-none opacity-60",
      )}
    >
      <span
        className={cn(
          "flex size-11 shrink-0 items-center justify-center",
          !isExpanded && "w-full",
        )}
      >
        <Music2 aria-hidden="true" className="size-5 text-primary" />
      </span>
      <span
        className={cn(
          "-ml-1 truncate pr-2 motion-safe:transition-[opacity,transform] motion-safe:duration-200",
          isExpanded
            ? "translate-x-0 opacity-100"
            : "pointer-events-none -translate-x-2 opacity-0 hidden",
        )}
      >
        {PORTAL_SHELL_COPY.brandName}
      </span>
    </Link>
  );

  return (
    <>
      {/* Brand header band aligned to the h-14 right-column top bar */}
      <div
        data-slot="portal-sidebar-brand"
        className={cn(
          "flex h-14 shrink-0 items-center border-b border-sidebar-border/80 px-3",
          isMobileDrawer && "pr-12",
        )}
      >
        <SidebarTooltip
          enabled={showCollapsedTooltips}
          label={PORTAL_SHELL_COPY.brandName}
        >
          {brandLink}
        </SidebarTooltip>
      </div>

      {/* Primary navigation + bottom-anchored Configuración */}
      <nav
        aria-label={PORTAL_SHELL_COPY.primaryNavAriaLabel}
        className="studio-scroll flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto px-3 py-3"
      >
        <ul
          data-slot="portal-sidebar-primary-list"
          className="flex flex-col gap-1"
        >
          {PORTAL_PRIMARY_NAV_LINKS.map((item) => (
            <SidebarNavLinkRow
              key={item.id}
              item={item}
              isExpanded={isExpanded}
              showTooltip={showCollapsedTooltips}
              signingOut={signingOut}
              onNavigate={onNavigate}
            />
          ))}

          {PORTAL_PRIMARY_UPCOMING_ITEMS.map((item) => (
            <SidebarUpcomingRow
              key={item.id}
              item={item}
              isExpanded={isExpanded}
              showTooltip={showCollapsedTooltips}
              signingOut={signingOut}
              onNavigate={onNavigate}
            />
          ))}
        </ul>

        <ul
          data-slot="portal-sidebar-bottom-list"
          className="mt-auto flex flex-col gap-1 pt-3"
        >
          {PORTAL_BOTTOM_NAV_LINKS.map((item) => (
            <SidebarNavLinkRow
              key={item.id}
              item={item}
              isExpanded={isExpanded}
              showTooltip={showCollapsedTooltips}
              signingOut={signingOut}
              onNavigate={onNavigate}
            />
          ))}
        </ul>
      </nav>

      <Separator className="bg-sidebar-border/80" />

      {/* Compact account & sign-out footer */}
      <div
        data-slot="portal-sidebar-account"
        className={cn(
          "shrink-0 px-3 py-3",
          isMobileDrawer && "pb-[max(0.75rem,env(safe-area-inset-bottom))]",
        )}
      >
        {isMobileDrawer ? (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-2.5 px-1.5">
              <AccountAvatar
                displayName={displayName}
                photoURL={profile?.photoURL ?? null}
                size="sm"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-sidebar-foreground">
                  {resolvedName}
                </p>
                {trimmedEmail !== "" && (
                  <p className="truncate text-xs text-muted-foreground">
                    {trimmedEmail}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              disabled={signingOut}
              onClick={onLogout}
              className={cn(
                "inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-sidebar-border bg-background/70 px-3 text-sm font-medium text-sidebar-foreground select-none",
                "transition-[background-color,color,transform] duration-150 ease-out hover:bg-sidebar-accent hover:text-sidebar-accent-foreground active:scale-[0.98]",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-ring",
                "disabled:pointer-events-none disabled:opacity-60",
                "motion-reduce:transition-none motion-reduce:active:scale-100",
              )}
            >
              {signingOut ? (
                <Spinner aria-hidden="true" className="size-4 shrink-0" />
              ) : (
                <LogOut aria-hidden="true" className="size-4 shrink-0" />
              )}
              <span>{logoutText}</span>
            </button>
          </div>
        ) : isExpanded ? (
          <div className="flex items-center gap-2.5 px-1.5">
            <AccountAvatar
              displayName={displayName}
              photoURL={profile?.photoURL ?? null}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-sidebar-foreground">
                {resolvedName}
              </p>
              {trimmedEmail !== "" && (
                <p className="truncate text-xs text-muted-foreground">
                  {trimmedEmail}
                </p>
              )}
            </div>
            <SidebarTooltip enabled label={logoutText}>
              <button
                type="button"
                disabled={signingOut}
                aria-label={logoutText}
                onClick={onLogout}
                className={cn(
                  "inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-muted-foreground select-none",
                  "transition-[background-color,color,transform] duration-150 ease-out hover:bg-sidebar-accent hover:text-sidebar-accent-foreground active:scale-95",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-ring",
                  "disabled:pointer-events-none disabled:opacity-60",
                  "motion-reduce:transition-none motion-reduce:active:scale-100",
                )}
              >
                {signingOut ? (
                  <Spinner aria-hidden="true" className="size-4 shrink-0" />
                ) : (
                  <LogOut aria-hidden="true" className="size-4 shrink-0" />
                )}
              </button>
            </SidebarTooltip>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <AccountAvatar
              displayName={displayName}
              photoURL={profile?.photoURL ?? null}
              size="sm"
            />
            <SidebarTooltip
              enabled
              label={
                <span className="flex flex-col">
                  <span className="font-medium">{logoutText}</span>
                  <span className="text-[11px] opacity-80">{resolvedName}</span>
                </span>
              }
            >
              <button
                type="button"
                disabled={signingOut}
                aria-label={logoutText}
                onClick={onLogout}
                className={cn(
                  "inline-flex size-11 cursor-pointer items-center justify-center rounded-xl text-muted-foreground select-none",
                  "transition-[background-color,color,transform] duration-150 ease-out hover:bg-sidebar-accent hover:text-sidebar-accent-foreground active:scale-95",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-ring",
                  "disabled:pointer-events-none disabled:opacity-60",
                  "motion-reduce:transition-none motion-reduce:active:scale-100",
                )}
              >
                {signingOut ? (
                  <Spinner aria-hidden="true" className="size-4 shrink-0" />
                ) : (
                  <LogOut aria-hidden="true" className="size-4 shrink-0" />
                )}
              </button>
            </SidebarTooltip>
          </div>
        )}
      </div>
    </>
  );
}

/**
 * Animated collapsible portal sidebar:
 * - Desktop (`lg+`): full-height sticky sidebar animating smoothly between
 *   expanded (`256px`) and icon mini-rail (`w-[5.1rem]`) with fixed `56px` nav icon rail
 *   and accessible tooltips (Spec 004 FR-2..FR-8).
 * - Mobile/tablet (`< lg`): left slide-over `Sheet` drawer leaving ~18% backdrop
 *   peek and auto-closing cleanly on navigation without `useEffect` (FR-6).
 */
export function PortalSidebar({
  isDesktop,
  isExpanded,
  isMobileOpen,
  profile,
  signingOut,
  onMobileOpenChange,
  onLogout,
}: PortalSidebarProps) {
  if (isDesktop) {
    return (
      <aside
        id={PORTAL_SIDEBAR_ID}
        data-slot="portal-sidebar"
        data-state={isExpanded ? "expanded" : "collapsed"}
        aria-label={PORTAL_SHELL_COPY.sidebarAriaLabel}
        className={cn(
          "sticky top-0 z-30 flex h-dvh shrink-0 flex-col border-r border-sidebar-border bg-sidebar/85 text-sidebar-foreground backdrop-blur-md",
          "motion-safe:transition-[width] motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.32,0.72,0,1)]",
          isExpanded ? "w-64" : "w-[5.1rem]",
        )}
      >
        <SidebarNavContent
          isExpanded={isExpanded}
          isMobileDrawer={false}
          profile={profile}
          signingOut={signingOut}
          onLogout={onLogout}
        />
      </aside>
    );
  }

  return (
    <Sheet open={isMobileOpen} onOpenChange={onMobileOpenChange}>
      <SheetContent
        side="left"
        data-slot="portal-sidebar-drawer"
        className="w-[min(18.5rem,82dvw)] max-w-none gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground sm:rounded-r-3xl"
      >
        <SheetTitle className="sr-only">
          {PORTAL_SHELL_COPY.mobileDrawerTitle}
        </SheetTitle>
        <SheetDescription className="sr-only">
          {PORTAL_SHELL_COPY.mobileDrawerDescription}
        </SheetDescription>

        <SidebarNavContent
          isExpanded
          isMobileDrawer
          profile={profile}
          signingOut={signingOut}
          onNavigate={() => onMobileOpenChange(false)}
          onLogout={onLogout}
        />
      </SheetContent>
    </Sheet>
  );
}
