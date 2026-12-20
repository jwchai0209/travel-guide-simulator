import { useEffect, useState } from 'react'
import type { ImgHTMLAttributes } from 'react'

const QUERY = '(prefers-reduced-motion: reduce)'

// 움직임 줄이기 설정을 따른다. 설정이 바뀌면 다시 그린다.
function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia(QUERY).matches)
  useEffect(() => {
    const mq = window.matchMedia(QUERY)
    const on = () => setReduced(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return reduced
}

const stills = new Map<string, string>()

// 움직이는 webp를 그리는 이미지이다. 움직임 줄이기에서는 첫 장면을 멈춘 그림으로 바꿔 보여 준다.
// 이미지 태그를 그대로 쓰므로 부모 CSS 규칙이 같이 적용된다.
export default function MotionImg({ src, ...rest }: ImgHTMLAttributes<HTMLImageElement> & { src: string }) {
  const reduced = useReducedMotion()
  const [still, setStill] = useState<string | null>(() => stills.get(src) ?? null)
  useEffect(() => {
    if (!reduced || stills.has(src)) return
    let live = true
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      canvas.getContext('2d')?.drawImage(img, 0, 0)
      try {
        const url = canvas.toDataURL('image/png')
        stills.set(src, url)
        if (live) setStill(url)
      } catch {
        // 그릴 수 없으면 움직이는 그림을 그대로 둔다.
      }
    }
    img.src = src
    return () => { live = false }
  }, [reduced, src])
  const shown = reduced ? (still ?? stills.get(src) ?? src) : src
  return <img src={shown} alt="" {...rest} />
}
