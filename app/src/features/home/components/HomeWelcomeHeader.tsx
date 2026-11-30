import { formatGreeting } from '../utils/formatGreeting'
import { formatHomeDate } from '../utils/formatHomeDate'
import { HOME_COPY } from '../utils/homeModules'

interface HomeWelcomeHeaderProps {
  date: Date
  displayName: string | null
}

/**
 * Top editorial welcome header: short local date, adaptive personalized
 * greeting (`<h1>`), and official concise description (FR-2, FR-3, FR-4).
 */
export function HomeWelcomeHeader({
  date,
  displayName,
}: HomeWelcomeHeaderProps) {
  const formattedDate = formatHomeDate(date)
  const greeting = formatGreeting(date, displayName)

  return (
    <header className="flex flex-col gap-2.5">
      <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.16em] text-muted-foreground uppercase">
        <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />
        {formattedDate}
      </p>
      <h1 className="font-heading text-3xl leading-tight font-semibold tracking-tight text-balance break-words text-foreground sm:text-4xl">
        {greeting}
      </h1>
      <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
        {HOME_COPY.description}
      </p>
    </header>
  )
}
