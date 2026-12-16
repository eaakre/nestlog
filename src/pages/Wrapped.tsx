// Nestlog Wrapped: the child's year as tap-through story cards, each of which
// can be shared as a 1080×1920 image. Data comes from wrapped_stats() (0013).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useChildren } from '../contexts/ChildContext'
import { useUnit } from '../lib/units'
import { supabase } from '../lib/supabase'
import { cardsFor, defaultWrappedYear, fetchWrapped, hasEnoughData, type WrappedError, type WrappedStats } from '../lib/wrapped'
import { cardFontCSS, cardToBlob, shareImage } from '../lib/shareImage'
import WrappedCard, { CARD_H, CARD_W, PALETTES } from '../components/wrapped/WrappedCard'

const HIDE_KEY = 'nestlog:wrappedHideName'
const FONT_LINK_ID = 'nestlog-wrapped-fonts'
const CHROME_TOP = 64
const CHROME_BOTTOM = 96

function useViewport() {
  const [size, setSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
  useEffect(() => {
    const on = () => setSize({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return size
}

/** The milestone photo for the Firsts card, as a same-origin blob URL so it can be drawn into the image. */
function useFirstsPhoto(stats: WrappedStats | null): string | null {
  const [url, setUrl] = useState<string | null>(null)
  const path = stats ? [...stats.firsts].reverse().find((f) => f.photo_path)?.photo_path ?? null : null
  useEffect(() => {
    if (!path) return
    let objectUrl: string | null = null
    let cancelled = false
    supabase.storage
      .from('milestone-photos')
      .download(path)
      .then(({ data }) => {
        if (cancelled || !data) return
        objectUrl = URL.createObjectURL(data)
        setUrl(objectUrl)
      })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [path])
  return url
}

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 bg-[#121311] flex flex-col items-center justify-center px-8 text-center gap-4">
      <h1 className="text-2xl">{title}</h1>
      <div className="text-parchment-300 max-w-sm">{children}</div>
      <Link to="/" className="btn-secondary mt-2">
        Back to Nestlog
      </Link>
    </div>
  )
}

export default function Wrapped() {
  const { activeChild, members } = useChildren()
  const { unit } = useUnit()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const year = Number(params.get('year')) || defaultWrappedYear()

  const [stats, setStats] = useState<WrappedStats | null>(null)
  const [error, setError] = useState<WrappedError | null>(null)
  const [index, setIndex] = useState(0)
  const [hideName, setHideName] = useState(() => {
    try {
      return localStorage.getItem(HIDE_KEY) === '1'
    } catch {
      return false
    }
  })
  const [images, setImages] = useState<Record<string, Blob>>({})
  const [status, setStatus] = useState<string>('')
  const [busy, setBusy] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)
  const photoUrl = useFirstsPhoto(stats)
  const { w, h } = useViewport()

  // Load the stats.
  useEffect(() => {
    if (!activeChild) return
    let cancelled = false
    setStats(null)
    setError(null)
    fetchWrapped(activeChild.id, year).then((r) => {
      if (cancelled) return
      setStats(r.data)
      setError(r.error)
    })
    return () => {
      cancelled = true
    }
  }, [activeChild, year])

  // Card fonts: a stylesheet for the screen, and inlined copies for the images.
  useEffect(() => {
    if (!document.getElementById(FONT_LINK_ID)) {
      const link = document.createElement('link')
      link.id = FONT_LINK_ID
      link.rel = 'stylesheet'
      link.href = 'https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&display=swap'
      document.head.appendChild(link)
    }
    void cardFontCSS()
  }, [])

  const cards = useMemo(() => (stats ? cardsFor(stats) : []), [stats])
  const card = cards[Math.min(index, cards.length - 1)]
  const imageKey = `${card}:${hideName ? 'hidden' : 'named'}:${unit}:${photoUrl ? 'photo' : ''}`
  const filename = `nestlog-wrapped-${year}-${index + 1}-${card}.png`

  const go = useCallback(
    (delta: number) => {
      setStatus('')
      setIndex((i) => Math.max(0, Math.min(cards.length - 1, i + delta)))
    },
    [cards.length]
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === 'Escape') navigate('/')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, navigate])

  // Draw the shown card ahead of time, so Share can open the sheet right away
  // (Safari only allows it straight after a tap).
  useEffect(() => {
    if (!card || images[imageKey]) return
    let cancelled = false
    const t = setTimeout(async () => {
      try {
        await document.fonts.ready
        if (cancelled || !cardRef.current) return
        const blob = await cardToBlob(cardRef.current)
        if (!cancelled) setImages((m) => ({ ...m, [imageKey]: blob }))
      } catch {
        /* drawn again on tap */
      }
    }, 400)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [card, imageKey, images])

  const toggleHide = () => {
    setHideName((v) => {
      try {
        localStorage.setItem(HIDE_KEY, v ? '0' : '1')
      } catch {
        /* storage unavailable */
      }
      return !v
    })
  }

  const onShare = async () => {
    if (!cardRef.current || busy) return
    setBusy(true)
    setStatus('')
    try {
      let blob = images[imageKey]
      if (!blob) {
        setStatus('Getting the image ready…')
        blob = await cardToBlob(cardRef.current)
        setImages((m) => ({ ...m, [imageKey]: blob }))
      }
      const title = `${hideName ? 'Baby' : activeChild?.name ?? 'Baby'}’s ${year}`
      const result = await shareImage(blob, filename, title)
      setStatus(
        result === 'needs_tap'
          ? 'Image ready. Tap Share again.'
          : result === 'downloaded'
            ? 'Image saved.'
            : result === 'shared'
              ? 'Shared.'
              : ''
      )
    } catch {
      setStatus('Couldn’t make the image. Try again.')
    } finally {
      setBusy(false)
    }
  }

  if (!activeChild) return null
  if (error === 'missing_function') {
    return (
      <Message title="Wrapped needs one database update">
        Run <code className="text-parchment-100">supabase/migrations/0013_wrapped.sql</code> in the Supabase SQL editor, then
        open this page again.
      </Message>
    )
  }
  if (error) {
    return <Message title="Couldn’t load your Wrapped">Check your connection and try again.</Message>
  }
  if (!stats) {
    return (
      <div className="fixed inset-0 bg-[#121311] flex items-center justify-center">
        <p className="text-parchment-300">Adding up the year…</p>
      </div>
    )
  }
  if (!hasEnoughData(stats)) {
    return (
      <Message title={`Not much to wrap yet`}>
        Keep logging and {activeChild.name}’s {year} Wrapped will fill in. It needs a few weeks of sleeps, feeds and diapers.
      </Message>
    )
  }

  const scale = Math.min((w - 24) / CARD_W, (h - CHROME_TOP - CHROME_BOTTOM) / CARD_H, 1.6)
  const bg = PALETTES[card].bg

  return (
    <div className="fixed inset-0 flex flex-col items-center select-none" style={{ background: bg, transition: 'background 300ms' }}>
      <div className="w-full max-w-md flex flex-col gap-3 px-4 pt-3" style={{ height: CHROME_TOP }}>
        <div className="flex gap-1" aria-hidden="true">
          {cards.map((c, i) => (
            <span key={c} className="h-[3px] flex-1 rounded-full" style={{ background: i <= index ? '#ECEAE4' : 'rgba(236,234,228,0.25)' }} />
          ))}
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm text-parchment-200" aria-live="polite">
            {index + 1} of {cards.length}
          </span>
          <div className="flex items-center gap-1">
            <button type="button" onClick={toggleHide} className="btn-ghost !px-3 !py-2 text-sm" aria-pressed={hideName}>
              {hideName ? 'Show name & photo' : 'Hide name & photo'}
            </button>
            <Link to="/" className="btn-ghost !px-3 !py-2 text-lg" aria-label="Close Wrapped">
              ✕
            </Link>
          </div>
        </div>
      </div>

      <div className="relative flex-1 w-full flex items-center justify-center">
        <div style={{ width: CARD_W * scale, height: CARD_H * scale }} className="relative">
          <div
            style={{ width: CARD_W, height: CARD_H, transform: `scale(${scale})`, transformOrigin: 'top left' }}
            className="rounded-2xl overflow-hidden shadow-2xl"
          >
            <WrappedCard
              ref={cardRef}
              card={card}
              stats={stats}
              names={members}
              unit={unit}
              hideName={hideName}
              photoUrl={photoUrl}
            />
          </div>
          <button
            type="button"
            onClick={() => go(-1)}
            disabled={index === 0}
            aria-label="Previous card"
            className="absolute inset-y-0 left-0 w-1/3 bg-transparent disabled:cursor-default"
          />
          <button
            type="button"
            onClick={() => go(1)}
            disabled={index === cards.length - 1}
            aria-label="Next card"
            className="absolute inset-y-0 right-0 w-2/3 bg-transparent disabled:cursor-default"
          />
        </div>
      </div>

      <div className="w-full max-w-md px-4 pb-6 flex flex-col items-center gap-2" style={{ height: CHROME_BOTTOM }}>
        <div className="flex w-full gap-2">
          {index === cards.length - 1 && (
            <button type="button" onClick={() => setIndex(0)} className="btn-secondary flex-1">
              Watch again
            </button>
          )}
          <button
            type="button"
            onClick={onShare}
            disabled={busy}
            className="btn flex-1 bg-[#E0A458] text-[#1A1510] hover:bg-[#E8B46A]"
          >
            Share this card
          </button>
        </div>
        <p className="text-xs text-parchment-300 min-h-[1rem]" role="status">
          {status}
        </p>
      </div>
    </div>
  )
}
