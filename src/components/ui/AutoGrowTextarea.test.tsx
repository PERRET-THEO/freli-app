import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AutoGrowTextarea } from './AutoGrowTextarea'

let contentHeight = 112

function Harness({ initial = '' }: { initial?: string }) {
  const [value, setValue] = useState(initial)
  return <AutoGrowTextarea aria-label="Brief" value={value} onChange={(e) => setValue(e.target.value)} />
}

describe('AutoGrowTextarea', () => {
  beforeEach(() => {
    // jsdom ne calcule pas la mise en page : on simule la hauteur du contenu.
    Object.defineProperty(HTMLTextAreaElement.prototype, 'scrollHeight', {
      configurable: true,
      get: () => contentHeight,
    })
  })

  afterEach(() => {
    cleanup()
    contentHeight = 112
    delete (HTMLTextAreaElement.prototype as { scrollHeight?: number }).scrollHeight
  })

  it('prend la hauteur de son contenu dès l’affichage (brouillon restauré)', () => {
    contentHeight = 180
    render(<Harness initial={'Une\nréponse\nrestaurée'} />)
    expect((screen.getByLabelText('Brief') as HTMLTextAreaElement).style.height).toBe('180px')
  })

  it('s’agrandit au fil de la saisie', () => {
    render(<Harness />)
    const field = screen.getByLabelText('Brief') as HTMLTextAreaElement
    contentHeight = 260
    fireEvent.change(field, { target: { value: 'Un long brief\n\n\n\n\n\nqui continue' } })
    expect(field.style.height).toBe('260px')
  })
})
