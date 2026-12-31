// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MainMenu } from '../../apps/renderer/components/shell/main-menu.js'

describe('main menu navigation integration', () => {
  afterEach(cleanup)

  it('has three items without a number, and tells which one was chosen', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    const { rerender } = render(<MainMenu activeDestination="dashboard" onSelect={onSelect} />)

    expect(screen.getByRole('navigation', { name: 'Main menu' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Sona' })).toBeInTheDocument()
    expect(screen.getAllByRole('button').map(({ textContent }) => textContent)).toEqual(['Today', 'Library', 'Settings'])
    expect(screen.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-current', 'page')

    await user.click(screen.getByRole('button', { name: 'Settings' }))
    expect(onSelect).toHaveBeenCalledWith('settings')

    rerender(<MainMenu activeDestination="settings" onSelect={onSelect} />)
    expect(screen.getByRole('button', { name: 'Settings' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: 'Today' })).not.toHaveAttribute('aria-current')
  })
})
