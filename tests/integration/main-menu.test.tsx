// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MainMenu } from '../../apps/renderer/components/shell/main-menu.js'
import { DEFAULT_NAVIGATION_DESTINATIONS } from '../../packages/domain/src/contracts/shell-bootstrap.js'

describe('main menu navigation integration', () => {
  afterEach(() => {
    cleanup()
    delete (window as Partial<Window>).sona
  })

  it('renders the persistent shell destinations and reports pointer selection', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()

    const { rerender } = render(
      <MainMenu
        activeDestination="dashboard"
        navigation={DEFAULT_NAVIGATION_DESTINATIONS}
        reviewDueCount={12}
        onSelect={onSelect}
      />,
    );

    expect(screen.getByRole('navigation', { name: 'Main menu' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Sona' })).toBeInTheDocument()
    expect(screen.getByText("12")).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /review/i }))

    expect(onSelect).toHaveBeenCalledWith('review')

    rerender(
      <MainMenu
        activeDestination="review"
        navigation={DEFAULT_NAVIGATION_DESTINATIONS}
        reviewDueCount={12}
        onSelect={onSelect}
      />,
    );

    expect(screen.getByRole('button', { name: /review/i })).toHaveAttribute('aria-current', 'page')
  })

  it("hides the review badge when there are no due cards", () => {
    render(
      <MainMenu
        activeDestination="dashboard"
        navigation={DEFAULT_NAVIGATION_DESTINATIONS}
        reviewDueCount={0}
        onSelect={vi.fn()}
      />,
    );

    expect(screen.queryByText("0")).not.toBeInTheDocument();
  });
})
