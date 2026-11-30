import { useState } from 'react'
import { toast } from 'sonner'
import { useSessionStore } from '@/shared/stores/session.store'
import { HomeAccountCard } from '../components/HomeAccountCard'
import { HomeModuleCard } from '../components/HomeModuleCard'
import { HomeWelcomeHeader } from '../components/HomeWelcomeHeader'
import type { HomeModuleItem } from '../interfaces/home.interface'
import { HOME_COPY, HOME_MODULES } from '../utils/homeModules'

export function HomePage() {
  const profile = useSessionStore((state) => state.profile)
  const signingOut = useSessionStore((state) => state.signingOut)
  const requestLogout = useSessionStore((state) => state.requestLogout)

  const [heroModule, ...upcomingModules] = HOME_MODULES
  const [now] = useState(() => new Date())

  const handleSelectModule = (item: HomeModuleItem) => {
    toast.info(item.toastMessage, { id: item.toastId })
  }

  return (
    <div className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72"
        style={{
          backgroundImage:
            'radial-gradient(60% 70% at 50% 0%, oklch(0.541 0.245 276.9 / 0.1), transparent 75%)',
        }}
      />

      <div className="relative mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8 sm:py-10">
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
              item={heroModule}
              disabled={signingOut}
              onSelect={handleSelectModule}
              className="sm:col-span-2 lg:col-span-4"
            />

            <HomeAccountCard
              profile={profile}
              signingOut={signingOut}
              onLogout={requestLogout}
              className="sm:col-span-2 lg:col-span-2"
            />

            {upcomingModules.map((module) => (
              <HomeModuleCard
                key={module.id}
                item={module}
                disabled={signingOut}
                onSelect={handleSelectModule}
                className="sm:col-span-1 lg:col-span-3"
              />
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
