import {
  ArrowRight,
  BookAudio,
  FileMusic,
  FolderOpen,
  Guitar,
  ListMusic,
  Music2,
  type LucideIcon,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/shared/components/shadcn/ui/badge'
import { cn } from '@/shared/utils/cn'
import type {
  HomeModuleItem,
  HomeUpcomingModuleItem,
} from '../interfaces/home.interface'
import type { HomeModuleIconKey } from '../types/home.type'

const MODULE_ICONS: Record<HomeModuleIconKey, LucideIcon> = {
  music: Music2,
  'book-audio': BookAudio,
  'folder-music': FolderOpen,
  'list-music': ListMusic,
  guitar: Guitar,
  'file-music': FileMusic,
}

interface HomeModuleCardProps {
  item: HomeModuleItem
  disabled: boolean
  className?: string
  onSelect?: (item: HomeUpcomingModuleItem) => void
}

/**
 * Interactive Bento Grid module tile using phrasing `<span>` children only
 * (HTML5-valid & WCAG 2.2 compliant). Renders a semantic `<Link>` for active
 * modules (Spec 003 FR-2 / D15) and a native `<button>` for upcoming ones.
 */
export function HomeModuleCard({
  item,
  disabled,
  className,
  onSelect,
}: HomeModuleCardProps) {
  const Icon = MODULE_ICONS[item.icon]
  const isHero = item.variant === 'hero'
  const isActive = item.variant === 'active'
  const isNavigable = item.to !== undefined

  const sharedStyle = isHero
    ? {
        backgroundImage: 'var(--brand-gradient)',
      }
    : undefined

  const sharedClassName = cn(
    'group relative flex h-full w-full scroll-mt-20 flex-col justify-between gap-6 overflow-hidden rounded-2xl p-6 text-left transition-all duration-200',
    'cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
    'motion-reduce:transition-none motion-reduce:translate-none motion-reduce:transform-none',
    isHero
      ? 'min-h-56 text-white shadow-xl shadow-primary/20 ring-1 ring-white/15 hover:-translate-y-0.5 hover:shadow-2xl hover:shadow-primary/25 active:translate-y-0'
      : isActive
        ? 'min-h-40 bg-card text-card-foreground shadow-xs ring-1 ring-primary/25 hover:-translate-y-0.5 hover:bg-accent/35 hover:ring-primary/45 active:translate-y-0 dark:hover:bg-accent/20'
        : 'min-h-40 bg-card text-card-foreground ring-1 ring-foreground/10 hover:-translate-y-0.5 hover:bg-accent/35 hover:ring-primary/35 active:translate-y-0 dark:hover:bg-accent/20',
    disabled && 'pointer-events-none opacity-60',
    className,
  )

  const content = (
    <>
      {isHero && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-16 size-56 rounded-full bg-white/20 blur-3xl"
        />
      )}

      <span className="relative flex w-full flex-wrap items-center justify-between gap-2">
        <span
          className={cn(
            'inline-flex size-10 shrink-0 items-center justify-center rounded-xl',
            isHero
              ? 'bg-white/15 text-white ring-1 ring-white/25'
              : 'bg-primary/10 text-primary ring-1 ring-primary/15',
          )}
        >
          <Icon aria-hidden="true" className="size-5" />
        </span>

        <Badge
          variant={isHero || isActive ? 'outline' : 'secondary'}
          className={cn(
            'h-auto px-2.5 py-1 text-xs',
            isHero && 'border-white/25 bg-white/15 text-white',
            isActive && 'border-primary/30 bg-primary/10 text-primary',
          )}
        >
          {item.badgeLabel}
        </Badge>
      </span>

      <span className="relative flex flex-col gap-2">
        <span
          className={cn(
            'font-heading font-semibold tracking-tight break-words',
            isHero
              ? 'text-2xl leading-tight text-white sm:text-[1.75rem]'
              : 'text-lg leading-snug text-foreground',
          )}
        >
          {item.title}
        </span>
        <span
          className={cn(
            'text-sm leading-relaxed',
            isHero ? 'max-w-md text-white/90' : 'text-muted-foreground',
          )}
        >
          {item.description}
        </span>
      </span>

      {(item.decorativePreview !== undefined || isNavigable) && (
        <span className="relative flex w-full flex-wrap items-center justify-between gap-3">
          {item.decorativePreview !== undefined && (
            <span
              aria-hidden={item.decorativePreviewAriaHidden ? 'true' : undefined}
              className={cn(
                'inline-flex w-fit items-center rounded-xl px-3.5 py-2 font-mono text-xs font-semibold tracking-wider ring-1',
                isHero
                  ? 'bg-white/12 text-white/95 ring-white/20'
                  : 'bg-muted/75 text-foreground/90 ring-border/80',
              )}
            >
              {item.decorativePreview}
            </span>
          )}
          {isNavigable && (
            <span
              aria-hidden="true"
              className={cn(
                'inline-flex size-9 items-center justify-center rounded-full ring-1 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:translate-none motion-reduce:transform-none',
                isHero
                  ? 'bg-white/15 text-white ring-white/25'
                  : 'bg-primary/10 text-primary ring-primary/25',
              )}
            >
              <ArrowRight className="size-4" />
            </span>
          )}
        </span>
      )}
    </>
  )

  if (item.to !== undefined) {
    return (
      <Link
        to={item.to}
        aria-disabled={disabled || undefined}
        tabIndex={disabled ? -1 : undefined}
        onClick={(event) => {
          if (disabled) event.preventDefault()
        }}
        style={sharedStyle}
        className={sharedClassName}
      >
        {content}
      </Link>
    )
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onSelect?.(item)}
      className={cn(
        sharedClassName,
        'disabled:pointer-events-none disabled:opacity-60',
      )}
    >
      {content}
    </button>
  )
}
