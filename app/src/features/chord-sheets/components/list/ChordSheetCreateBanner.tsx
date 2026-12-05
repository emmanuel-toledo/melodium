import { ArrowRight, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { cn } from '@/shared/utils/cn'
import {
  CHORD_SHEET_COPY,
  CHORD_SHEETS_ROUTES,
} from '../../utils/chordSheetConstants'

const DECORATIVE_CHORDS = 'Am · G · C · F'

/**
 * Prominent Melodium brand violet Create Banner-Card placed directly beneath
 * the list page heading (Spec 005 FR-2). Uses HTML5-valid phrasing `<span>`
 * elements only inside the semantic `<Link>`.
 */
export function ChordSheetCreateBanner() {
  return (
    <Link
      to={CHORD_SHEETS_ROUTES.create}
      style={{
        backgroundImage:
          'linear-gradient(135deg, oklch(0.47 0.21 288) 0%, oklch(0.35 0.17 302) 100%)',
      }}
      className={cn(
        'group relative flex min-h-28 w-full scroll-mt-20 flex-col justify-between gap-4 overflow-hidden rounded-2xl px-5 py-5 text-white shadow-lg shadow-primary/20 ring-1 ring-white/15 transition-all duration-200 select-none',
        'sm:flex-row sm:items-center sm:gap-6 sm:px-7 sm:py-6',
        'hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary/25 active:translate-y-0',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        'motion-reduce:transition-none motion-reduce:transform-none',
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-12 size-56 rounded-full bg-white/18 blur-3xl"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-1/3 size-48 rounded-full bg-white/10 blur-3xl"
      />

      <span className="relative flex min-w-0 items-center gap-4">
        <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-white/16 text-white ring-1 ring-white/25 transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none motion-reduce:transform-none">
          <Plus aria-hidden="true" className="size-6" />
        </span>

        <span className="flex min-w-0 flex-col gap-1">
          <span className="font-heading text-lg font-semibold leading-tight tracking-tight text-white sm:text-xl">
            {CHORD_SHEET_COPY.createBannerTitle}
          </span>
          <span className="max-w-2xl text-sm leading-relaxed text-white/90">
            {CHORD_SHEET_COPY.createBannerDescription}
          </span>
        </span>
      </span>

      <span className="relative flex shrink-0 items-center gap-3 self-start sm:self-center">
        <span
          aria-hidden="true"
          className="hidden items-center rounded-xl bg-white/12 px-3 py-1.5 font-mono text-xs font-semibold tracking-wider text-white/90 ring-1 ring-white/18 lg:inline-flex"
        >
          {DECORATIVE_CHORDS}
        </span>

        <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-[oklch(0.35_0.18_294)] shadow-xs transition-colors duration-200 group-hover:bg-white/95 motion-reduce:transition-none">
          <span>{CHORD_SHEET_COPY.createBannerAction}</span>
          <ArrowRight
            aria-hidden="true"
            className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:transform-none"
          />
        </span>
      </span>
    </Link>
  )
}
