// @vitest-environment jsdom

import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { MainMenu } from '../../apps/renderer/components/shell/main-menu.js'
import { DEFAULT_NAVIGATION_DESTINATIONS } from '../../packages/domain/src/contracts/shell-bootstrap.js'

describe('main menu keyboard navigation integration', () => {
  it('moves focus and emits the next destination on ArrowRight', () => {
    const onSelect = vi.fn()

    render(
      <MainMenu
        activeDestination="dashboard"
        navigation={DEFAULT_NAVIGATION_DESTINATIONS}
        reviewDueCount={0}
        onSelect={onSelect}
      />,
    );

    const dashboardButton = screen.getByRole('button', { name: /today/i })
    const libraryButton = screen.getByRole('button', { name: /library/i })

    dashboardButton.focus()
    fireEvent.keyDown(dashboardButton, { key: 'ArrowRight' })

    expect(onSelect).toHaveBeenCalledWith('library')
    expect(document.activeElement).toBe(libraryButton)
  })

  it('wraps focus to the last destination on ArrowLeft from the first item', () => {
    const onSelect = vi.fn()

    render(
      <MainMenu
        activeDestination="dashboard"
        navigation={DEFAULT_NAVIGATION_DESTINATIONS}
        reviewDueCount={0}
        onSelect={onSelect}
      />,
    );

    const dashboardButton = screen.getByRole('button', { name: /today/i })
    const settingsButton = screen.getByRole('button', { name: /settings/i })

    dashboardButton.focus()
    fireEvent.keyDown(dashboardButton, { key: 'ArrowLeft' })

    expect(onSelect).toHaveBeenCalledWith('settings')
    expect(document.activeElement).toBe(settingsButton)
  })
})