import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDraftItem, type DraftChecklistItem } from '../../lib/checklist'
import { ChecklistItemsEditor } from './ChecklistItemsEditor'

const DEFAULT_URL = 'https://calendly.com/mon-agence/kickoff'

function Harness({
  initial = [],
  onItems,
}: {
  initial?: DraftChecklistItem[]
  onItems?: (items: DraftChecklistItem[]) => void
}) {
  const [items, setItems] = useState(initial)
  return (
    <ChecklistItemsEditor
      items={items}
      onChange={(next) => {
        setItems(next)
        onItems?.(next)
      }}
      contractTemplates={[]}
      agencyId="agence-1"
      context="template"
      defaultScheduleUrl={DEFAULT_URL}
      defaultScheduleUrlSupported
    />
  )
}

describe('ChecklistItemsEditor — lien de rendez-vous par défaut', () => {
  afterEach(cleanup)

  it('l’ajout rapide « Rendez-vous » crée une étape qui utilise le lien par défaut', () => {
    const onItems = vi.fn()
    render(<Harness onItems={onItems} />)

    fireEvent.click(screen.getByRole('button', { name: '+ Rendez-vous' }))

    const items = onItems.mock.calls.at(-1)?.[0] as DraftChecklistItem[]
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({ type: 'schedule', scheduleUrl: '' })
    expect(screen.getByText('calendly.com/mon-agence/kickoff')).toBeTruthy()
    expect(
      screen.getByRole('button', { name: 'Utiliser un autre lien pour ce modèle' }),
    ).toBeTruthy()
  })

  it('passer une étape en « Prise de rendez-vous » repart du lien par défaut', () => {
    const onItems = vi.fn()
    render(<Harness initial={[createDraftItem('Kickoff', 'text')]} onItems={onItems} />)

    fireEvent.change(screen.getAllByDisplayValue('Texte')[0], { target: { value: 'schedule' } })

    const items = onItems.mock.calls.at(-1)?.[0] as DraftChecklistItem[]
    expect(items[0]).toMatchObject({ type: 'schedule', scheduleUrl: '' })
    expect(screen.getByText(/votre lien par défaut/i)).toBeTruthy()
  })
})
