import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { HomeAccountCard } from '@/features/home/components/HomeAccountCard'

describe('HomeAccountCard', () => {
  it('FR-9: displays full name, email, Google indicator, and avatar image', () => {
    const { container } = render(
      <HomeAccountCard
        profile={{
          id: 'u1',
          displayName: 'Emmanuel Toledo',
          email: 'emmanuel@example.com',
          photoURL: 'https://example.com/avatar.jpg',
        }}
        signingOut={false}
        onLogout={vi.fn()}
      />,
    )

    expect(
      screen.getByRole('heading', { level: 3, name: 'Mi cuenta' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Emmanuel Toledo')).toBeInTheDocument()
    expect(screen.getByText('emmanuel@example.com')).toBeInTheDocument()
    expect(screen.getByText('Cuenta de Google')).toBeInTheDocument()

    const img = container.querySelector('img')
    expect(img).not.toBeNull()
    expect(img).toHaveAttribute('src', 'https://example.com/avatar.jpg')
    expect(img).toHaveAttribute('alt', '')
    expect(img).toHaveAttribute('referrerpolicy', 'no-referrer')
    expect(img).toHaveAttribute('width', '48')
    expect(img).toHaveAttribute('height', '48')
  })

  it('EC-2/EC-3: falls back to initials on image error and resets cleanly when switching accounts', () => {
    const { container, rerender } = render(
      <HomeAccountCard
        profile={{
          id: 'u1',
          displayName: 'Emmanuel Toledo',
          email: 'emmanuel@example.com',
          photoURL: 'https://example.com/broken.jpg',
        }}
        signingOut={false}
        onLogout={vi.fn()}
      />,
    )

    const img = container.querySelector('img')
    expect(img).not.toBeNull()
    fireEvent.error(img!)

    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByText('ET')).toBeInTheDocument()

    // Account B with a different photoURL resets error state without useEffect
    rerender(
      <HomeAccountCard
        profile={{
          id: 'u2',
          displayName: 'Sofía Morales',
          email: 'sofia@example.com',
          photoURL: 'https://example.com/sofia.jpg',
        }}
        signingOut={false}
        onLogout={vi.fn()}
      />,
    )

    const nextImg = container.querySelector('img')
    expect(nextImg).not.toBeNull()
    expect(nextImg).toHaveAttribute('src', 'https://example.com/sofia.jpg')
  })

  it('EC-1/EC-2/EC-8: falls back to email local-part or "Músico" and never renders empty img src', () => {
    const { container, rerender } = render(
      <HomeAccountCard
        profile={{
          id: 'u1',
          displayName: '   ',
          email: 'guitarist@example.com',
          photoURL: '   ',
        }}
        signingOut={false}
        onLogout={vi.fn()}
      />,
    )

    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByText('guitarist')).toBeInTheDocument()
    expect(screen.getByText('guitarist@example.com')).toBeInTheDocument()

    rerender(
      <HomeAccountCard
        profile={{
          id: 'u2',
          displayName: null,
          email: null,
          photoURL: null,
        }}
        signingOut={false}
        onLogout={vi.fn()}
      />,
    )

    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByText('Músico')).toBeInTheDocument()
    expect(screen.queryByText('guitarist@example.com')).not.toBeInTheDocument()
  })

  it('FR-10/EC-9: triggers onLogout on click and shows disabled loading state while signingOut', async () => {
    const user = userEvent.setup()
    const onLogout = vi.fn()

    const { rerender } = render(
      <HomeAccountCard
        profile={{
          id: 'u1',
          displayName: 'Emmanuel Toledo',
          email: 'emmanuel@example.com',
          photoURL: null,
        }}
        signingOut={false}
        onLogout={onLogout}
      />,
    )

    const logoutButton = screen.getByRole('button', { name: 'Cerrar sesión' })
    await user.click(logoutButton)
    expect(onLogout).toHaveBeenCalledTimes(1)

    rerender(
      <HomeAccountCard
        profile={{
          id: 'u1',
          displayName: 'Emmanuel Toledo',
          email: 'emmanuel@example.com',
          photoURL: null,
        }}
        signingOut={true}
        onLogout={onLogout}
      />,
    )

    const loadingButton = screen.getByRole('button', {
      name: /Cerrando sesión…/,
    })
    expect(loadingButton).toBeDisabled()
  })
})
