import { Link, useLocation, useRouteError } from 'react-router-dom'
import { useSessionStore } from '@/shared/stores/session.store'

const CHUNK_LOAD_ERROR_PATTERNS = [
  'chunkloaderror',
  'failed to fetch dynamically imported module',
  'importing a module script failed',
  'loading chunk',
  'error loading dynamically imported module',
  'load failed',
  'unable to preload css',
] as const

const ROUTE_ERROR_COPY = {
  title: 'Algo salió mal',
  genericMessage:
    'Ocurrió un error inesperado al cargar esta vista. Intenta de nuevo o vuelve al inicio.',
  chunkLoadMessage:
    'No pudimos cargar esta sección. Revisa tu conexión o recarga la página.',
  reloadAction: 'Recargar página',
  backHomeAction: 'Volver al inicio',
} as const

function isChunkLoadError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false
  const record = error as { name?: unknown; message?: unknown }
  const name = typeof record.name === 'string' ? record.name.toLowerCase() : ''
  const message =
    typeof record.message === 'string' ? record.message.toLowerCase() : ''

  return CHUNK_LOAD_ERROR_PATTERNS.some(
    (pattern) => name.includes(pattern) || message.includes(pattern),
  )
}

export interface RouteErrorBoundaryProps {
  /** Optional reload handler override (defaults to `window.location.reload()`). */
  onReload?: () => void
}

/**
 * Per-route error boundary (`errorElement`): reads the route error via
 * `useRouteError()`, never exposes raw internal/English `error.message` text
 * to users (`Constitution §8`), offers chunk-load and fallback-route reload
 * recovery, and links `"Volver al inicio"` to `/` when authenticated or
 * `/login` otherwise.
 */
export function RouteErrorBoundary({ onReload }: RouteErrorBoundaryProps) {
  const routeError = useRouteError()
  const location = useLocation()
  const isAuthenticated = useSessionStore((state) => state.isAuthenticated)
  const chunkError = isChunkLoadError(routeError)
  const fallbackTarget = isAuthenticated ? '/' : '/login'
  const normalizedPathname =
    location.pathname.length > 1 && location.pathname.endsWith('/')
      ? location.pathname.slice(0, -1)
      : location.pathname
  const isAlreadyOnFallbackRoute = normalizedPathname === fallbackTarget
  const showReloadButton = chunkError || isAlreadyOnFallbackRoute

  const handleReload = () => {
    if (onReload) {
      onReload()
      return
    }
    window.location.reload()
  }

  return (
    <div
      role="alert"
      className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center"
    >
      <h1 className="font-heading text-2xl font-bold tracking-tight">
        {ROUTE_ERROR_COPY.title}
      </h1>
      <p className="max-w-sm text-muted-foreground">
        {chunkError
          ? ROUTE_ERROR_COPY.chunkLoadMessage
          : ROUTE_ERROR_COPY.genericMessage}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        {showReloadButton && (
          <button
            type="button"
            onClick={handleReload}
            className="cursor-pointer rounded-md border border-border bg-background px-4 py-2 font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {ROUTE_ERROR_COPY.reloadAction}
          </button>
        )}
        {!isAlreadyOnFallbackRoute && (
          <Link
            to={fallbackTarget}
            className="rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {ROUTE_ERROR_COPY.backHomeAction}
          </Link>
        )}
      </div>
    </div>
  )
}
