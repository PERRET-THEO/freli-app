import { useState, type CSSProperties } from 'react'
import { buildPortalConfetti, type ConfettiPiece } from '../../lib/portalConfetti'

function pieceStyle(p: ConfettiPiece): CSSProperties {
  const isBurst = p.kind !== 'rain'
  return {
    left: `${p.left}%`,
    width: p.width,
    height: p.height,
    marginLeft: -p.width / 2,
    backgroundColor: p.color,
    borderRadius: p.shape === 'circle' ? '9999px' : '1px',
    opacity: 0,
    animation: `${isBurst ? 'portal-confetti-burst' : 'portal-confetti-fall'} ${p.duration}s ${p.delay}s linear forwards`,
    ['--confetti-dx' as string]: `${p.dx}vw`,
    ['--confetti-peak' as string]: `${p.peak}vh`,
    ['--confetti-rotate' as string]: `${p.rotate}deg`,
  }
}

/** Fête la fin de l'onboarding : deux salves latérales puis une pluie de confettis. */
export function PortalConfetti() {
  // Tirage figé au montage : un nouveau rendu ne relance pas l'animation.
  const [pieces] = useState(() => buildPortalConfetti())
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden motion-reduce:hidden">
      {pieces.map((p) => (
        <span
          key={p.id}
          data-confetti=""
          className={`absolute block will-change-transform ${p.kind === 'rain' ? '-top-4' : 'bottom-0'}`}
          style={pieceStyle(p)}
        />
      ))}
      <style>{`
        @keyframes portal-confetti-burst {
          0% { opacity: 1; transform: translate3d(0, 0, 0) rotate(0deg); animation-timing-function: cubic-bezier(0.15, 0.7, 0.3, 1); }
          38% { opacity: 1; transform: translate3d(calc(var(--confetti-dx) * 0.7), var(--confetti-peak), 0) rotate(calc(var(--confetti-rotate) * 0.4)) rotateX(180deg); animation-timing-function: cubic-bezier(0.45, 0, 0.8, 0.6); }
          85% { opacity: 1; }
          100% { opacity: 0; transform: translate3d(var(--confetti-dx), 12vh, 0) rotate(var(--confetti-rotate)) rotateX(540deg); }
        }
        @keyframes portal-confetti-fall {
          0% { opacity: 1; transform: translate3d(0, 0, 0) rotate(0deg) rotateX(0deg); }
          50% { transform: translate3d(var(--confetti-dx), 52vh, 0) rotate(calc(var(--confetti-rotate) * 0.5)) rotateX(360deg); }
          85% { opacity: 1; }
          100% { opacity: 0; transform: translate3d(calc(var(--confetti-dx) * -0.5), 105vh, 0) rotate(var(--confetti-rotate)) rotateX(720deg); }
        }
      `}</style>
    </div>
  )
}
