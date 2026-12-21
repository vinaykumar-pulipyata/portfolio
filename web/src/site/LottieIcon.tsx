import { useEffect, useRef, type CSSProperties, type RefObject } from 'react'
import type { AnimationItem } from 'lottie-web'

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** What a caller can ask of the animation (for the ones that play on hover). */
export interface LottieControl {
  replay: () => void
}

/**
 * A Lottie animation (a logo, an icon, a loader), drawn as SVG by lottie-web, which is fetched when the first one is shown and not with the page. With reduced
 * motion it is not played: it is shown at its last frame, or not at all (`hideIfReduced`). `controlRef` is filled with `replay()`.
 */
export default function LottieIcon({
  data,
  size = 24,
  height,
  loop = false,
  autoplay = true,
  hideIfReduced = false,
  controlRef,
  className,
  style,
}: {
  data: object
  size?: number
  /** the height, when it is not the width (a pill round a logo) */
  height?: number
  loop?: boolean
  autoplay?: boolean
  hideIfReduced?: boolean
  controlRef?: RefObject<LottieControl | null>
  className?: string
  style?: CSSProperties
}) {
  const box = useRef<HTMLSpanElement>(null)
  const calm = reduced()
  const hidden = calm && hideIfReduced

  useEffect(() => {
    const el = box.current
    if (!el || hidden) return
    let dead = false
    let anim: AnimationItem | undefined
    void import('lottie-web').then(({ default: lottie }) => {
      if (dead) return
      anim = lottie.loadAnimation({
        container: el,
        renderer: 'svg',
        loop: loop && !calm,
        autoplay: autoplay && !calm,
        animationData: structuredClone(data), // the player writes into what it is given
        rendererSettings: { preserveAspectRatio: 'xMidYMid meet' },
      })
      if (calm) anim.goToAndStop(Math.max(0, anim.totalFrames - 1), true)
      if (controlRef) controlRef.current = { replay: () => anim?.goToAndPlay(0, true) }
    })
    return () => {
      dead = true
      anim?.destroy()
      if (controlRef) controlRef.current = null
    }
    // the animation is made once for what it is given
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hidden])

  if (hidden) return null
  return <span ref={box} className={className} style={{ display: 'inline-block', width: size, height: height ?? size, lineHeight: 0, ...style }} aria-hidden="true" />
}
