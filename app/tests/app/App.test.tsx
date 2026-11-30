import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/components/feedback/AppToaster', () => ({
  AppToaster: () => <div data-testid="global-app-toaster" />,
}))

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return {
    ...actual,
    RouterProvider: () => <div data-testid="app-router" />,
  }
})

import App from '@/app/App'

describe('App', () => {
  it('FR-8/D3: mounts a single global AppToaster alongside RouterProvider', () => {
    render(<App />)

    expect(screen.getByTestId('app-router')).toBeInTheDocument()
    expect(screen.getAllByTestId('global-app-toaster')).toHaveLength(1)
  })
})
