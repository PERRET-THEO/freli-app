import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../lib/smartReminders', () => ({
  BEHAVIOR_LABELS: {},
  dismissSmartReminder: vi.fn(),
  fetchProjectSmartReminders: vi.fn().mockResolvedValue([]),
  requestSmartReminder: vi.fn(),
  sendSmartReminder: vi.fn(),
}))

import { SmartRemindersPanel } from './SmartRemindersPanel'

afterEach(cleanup)

describe('SmartRemindersPanel intégré', () => {
  it('annonce la prochaine relance automatique quand elles sont actives', async () => {
    render(<SmartRemindersPanel embedded projectId="p1" clientActionLabels={['Brief']} />)
    expect(await screen.findByText(/la prochaine sera rédigée après le délai configuré/)).toBeTruthy()
  })

  it('ne promet aucune relance automatique quand elles sont suspendues', async () => {
    render(<SmartRemindersPanel embedded autoPaused projectId="p1" clientActionLabels={['Brief']} />)
    expect(await screen.findByText(/rien ne partira automatiquement/)).toBeTruthy()
    expect(screen.queryByText(/la prochaine sera rédigée/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Générer maintenant' })).toBeTruthy()
  })
})
