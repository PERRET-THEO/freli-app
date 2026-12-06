import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { useConfirm, type ConfirmOptions } from './useConfirm'

let answer: Promise<boolean> | null = null

function Harness({ options }: { options: ConfirmOptions }) {
  const { confirm, confirmDialog } = useConfirm()
  return (
    <>
      <button type="button" onClick={() => (answer = confirm(options))}>
        Ouvrir
      </button>
      {confirmDialog}
    </>
  )
}

const deleteOptions: ConfirmOptions = {
  title: 'Supprimer ce modèle ?',
  message: 'Le modèle « Site vitrine » sera supprimé.',
  confirmLabel: 'Supprimer',
  tone: 'danger',
}

function open(options: ConfirmOptions = deleteOptions) {
  render(<Harness options={options} />)
  fireEvent.click(screen.getByRole('button', { name: 'Ouvrir' }))
  return screen.getByRole('dialog', { name: options.title })
}

describe('useConfirm', () => {
  afterEach(() => {
    cleanup()
    answer = null
  })

  it('affiche une vraie fenêtre avec le titre, le message et les deux choix', () => {
    const dialog = open()
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(dialog.textContent).toContain('Le modèle « Site vitrine » sera supprimé.')
    expect(screen.getByRole('button', { name: 'Supprimer' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Annuler' })).toBeTruthy()
  })

  it('répond oui quand on confirme, puis ferme la fenêtre', async () => {
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }))
    await act(async () => {
      expect(await answer).toBe(true)
    })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('répond non avec Annuler', async () => {
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))
    await act(async () => {
      expect(await answer).toBe(false)
    })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('répond non avec la touche Échap', async () => {
    open()
    fireEvent.keyDown(window, { key: 'Escape' })
    await act(async () => {
      expect(await answer).toBe(false)
    })
  })

  it('place le focus sur Annuler pour une action qui fait perdre quelque chose', () => {
    open()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Annuler' }))
  })

  it('place le focus sur le bouton de confirmation pour une action sans perte', () => {
    open({ title: 'Changer le montant ?', message: 'Un nouveau lien sera créé.', confirmLabel: 'Changer' })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Changer' }))
  })
})
