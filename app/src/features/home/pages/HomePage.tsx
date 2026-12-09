import { useState } from 'react'
import { toast } from 'sonner'
import { useSessionStore } from '@/shared/stores/session.store'
import { HomeAccountCard } from '../components/HomeAccountCard'
import { HomeModuleCard } from '../components/HomeModuleCard'
import { HomeWelcomeHeader } from '../components/HomeWelcomeHeader'
import type { HomeUpcomingModuleItem } from '../interfaces/home.interface'
import {
  HOME_CHORD_LIBRARY_MODULE,
  HOME_COPY,
  HOME_HERO_MODULE,
  HOME_UPCOMING_MODULES,
} from '../utils/homeModules'

export function HomePage() {
  const profile = useSessionStore((state) => state.profile)
  const signingOut = useSessionStore((state) => state.signingOut)
  const requestLogout = useSessionStore((state) => state.requestLogout)

  const [now] = useState(() => new Date())

  const handleSelectUpcomingModule = (item: HomeUpcomingModuleItem) => {
    toast.info(item.toastMessage, { id: item.toastId })
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8 sm:py-10">
      <HomeWelcomeHeader
        date={now}
        displayName={profile?.displayName ?? null}
      />

      <section aria-labelledby="home-bento-heading">
        <h2 id="home-bento-heading" className="sr-only">
          {HOME_COPY.bentoHeading}
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <HomeModuleCard
            item={HOME_HERO_MODULE}
            disabled={signingOut}
            className="sm:col-span-2 lg:col-span-4"
          />

          <HomeAccountCard
            profile={profile}
            signingOut={signingOut}
            onLogout={requestLogout}
            className="sm:col-span-2 lg:col-span-2"
          />

          <HomeModuleCard
            item={HOME_CHORD_LIBRARY_MODULE}
            disabled={signingOut}
            className="sm:col-span-2 lg:col-span-6"
          />

          {HOME_UPCOMING_MODULES.map((module) => (
            <HomeModuleCard
              key={module.id}
              item={module}
              disabled={signingOut}
              onSelect={handleSelectUpcomingModule}
              className="sm:col-span-1 lg:col-span-3"
            />
          ))}
        </div>
      </section>
    </div>
  )
}
