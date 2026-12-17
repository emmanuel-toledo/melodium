import { fireEvent, render } from '@testing-library/react'
import { axe } from 'jest-axe'
import { describe, expect, it } from 'vitest'
import { AccountAvatar } from '@/shared/components/ui/AccountAvatar'

describe('AccountAvatar', () => {
  it('renders sm (32×32) and md (48×48) images with no-referrer and empty alt', async () => {
    const { container, rerender } = render(
      <AccountAvatar
        displayName="Emmanuel Toledo"
        photoURL="https://example.com/avatar.jpg"
        size="sm"
      />,
    )

    const smImg = container.querySelector('img')
    expect(smImg).toHaveAttribute('width', '32')
    expect(smImg).toHaveAttribute('height', '32')
    expect(smImg).toHaveAttribute('referrerpolicy', 'no-referrer')
    expect(smImg).toHaveAttribute('alt', '')
    expect(await axe(container)).toHaveNoViolations()

    rerender(
      <AccountAvatar
        displayName="Emmanuel Toledo"
        photoURL="https://example.com/avatar.jpg"
        size="md"
      />,
    )

    const mdImg = container.querySelector('img')
    expect(mdImg).toHaveAttribute('width', '48')
    expect(mdImg).toHaveAttribute('height', '48')
  })

  it('falls back to initials on image error and resets automatically when photoURL changes', () => {
    const { container, rerender } = render(
      <AccountAvatar
        displayName="Emmanuel Toledo"
        photoURL="https://example.com/broken.jpg"
      />,
    )

    const img = container.querySelector('img')
    expect(img).not.toBeNull()
    fireEvent.error(img!)

    expect(container.querySelector('img')).toBeNull()
    expect(container.textContent).toBe('ET')

    rerender(
      <AccountAvatar
        displayName="Sofía Morales"
        photoURL="https://example.com/valid.jpg"
      />,
    )
    expect(container.querySelector('img')).toHaveAttribute(
      'src',
      'https://example.com/valid.jpg',
    )

    // Returning to a previously failed URL after switching away retries cleanly instead of remaining permanently locked
    rerender(
      <AccountAvatar
        displayName="Emmanuel Toledo"
        photoURL="https://example.com/broken.jpg"
      />,
    )
    expect(container.querySelector('img')).toHaveAttribute(
      'src',
      'https://example.com/broken.jpg',
    )
  })

  it('renders generic User icon when no photoURL and no alphabetic displayName exist', async () => {
    const { container } = render(
      <AccountAvatar displayName="123" photoURL={null} size="sm" />,
    )

    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('svg')).toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()
  })
})
