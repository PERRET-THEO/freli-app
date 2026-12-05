import { act, cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ScheduleBookingStep } from './ScheduleBookingStep'

function postFrom(origin: string, data: unknown) {
  act(() => {
    window.dispatchEvent(new MessageEvent('message', { origin, data }))
  })
}

describe('ScheduleBookingStep — confirmation par postMessage', () => {
  afterEach(cleanup)

  it('confirme l’étape sur un message de réservation venant de Calendly', () => {
    const onConfirm = vi.fn()
    render(
      <ScheduleBookingStep
        scheduleUrl="https://calendly.com/agence/kickoff"
        agencyName="Agence"
        isSaving={false}
        onConfirm={onConfirm}
      />,
    )
    postFrom('https://calendly.com', { event: 'calendly.event_scheduled' })
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('ignore un message de réservation venant d’une autre origine', () => {
    const onConfirm = vi.fn()
    render(
      <ScheduleBookingStep
        scheduleUrl="https://cal.com/agence/30min"
        agencyName="Agence"
        isSaving={false}
        onConfirm={onConfirm}
      />,
    )
    postFrom('https://evil.example', { event: 'calendly.event_scheduled' })
    postFrom('https://evil.example', { originator: 'CAL', type: 'bookingSuccessful' })
    expect(onConfirm).not.toHaveBeenCalled()

    postFrom('https://app.cal.com', { originator: 'CAL', type: 'bookingSuccessful' })
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })
})
