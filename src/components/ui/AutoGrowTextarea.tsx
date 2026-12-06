import { forwardRef, useCallback, useImperativeHandle, useLayoutEffect, useRef } from 'react'
import type { TextareaHTMLAttributes } from 'react'

type AutoGrowTextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement>

/**
 * Zone de texte qui s'agrandit avec son contenu, pour relire une longue réponse sans
 * défiler à l'intérieur. Limiter la hauteur avec une classe max-h-* : au-delà, elle défile.
 */
export const AutoGrowTextarea = forwardRef<HTMLTextAreaElement, AutoGrowTextareaProps>(
  function AutoGrowTextarea({ value, ...props }, ref) {
    const innerRef = useRef<HTMLTextAreaElement>(null)
    useImperativeHandle(ref, () => innerRef.current as HTMLTextAreaElement)

    const fitContent = useCallback(() => {
      const el = innerRef.current
      if (!el) return
      el.style.height = 'auto'
      // Avec box-sizing: border-box, la hauteur inclut les bordures.
      const borders = el.offsetHeight - el.clientHeight
      el.style.height = `${el.scrollHeight + Math.max(borders, 0)}px`
    }, [])

    useLayoutEffect(fitContent, [value, fitContent])

    // La largeur change (rotation du téléphone) : le texte se replie autrement.
    useLayoutEffect(() => {
      window.addEventListener('resize', fitContent)
      return () => window.removeEventListener('resize', fitContent)
    }, [fitContent])

    return <textarea ref={innerRef} value={value} {...props} />
  },
)
