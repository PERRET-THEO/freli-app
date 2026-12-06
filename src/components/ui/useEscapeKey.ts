import { useEffect, useRef } from 'react'

/** Ferme une fenêtre avec la touche Échap (désactivable, par ex. pendant un envoi). */
export function useEscapeKey(onEscape: (() => void) | undefined, enabled = true) {
  const handlerRef = useRef(onEscape)
  // Toujours appeler la dernière version du gestionnaire, sans réabonner l'écouteur.
  useEffect(() => {
    handlerRef.current = onEscape
  })

  useEffect(() => {
    if (!enabled) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && handlerRef.current) handlerRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enabled])
}
