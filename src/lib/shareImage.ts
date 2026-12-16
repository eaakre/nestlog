// Turns a Wrapped card into a story-sized PNG and hands it to the phone's
// share sheet (Web Share API), or downloads it where sharing files isn't supported.
import { toBlob } from 'html-to-image'

export const STORY_WIDTH = 1080
export const STORY_HEIGHT = 1920

const FONT_CSS_URL =
  'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@500;700&display=swap'

let fontCSS: Promise<string> | null = null

async function toDataUrl(url: string): Promise<string> {
  const blob = await (await fetch(url)).blob()
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })
}

/**
 * The card fonts as CSS with the font files inlined. html-to-image can't read
 * Google's stylesheet itself (it's on another origin), so without this the
 * saved image falls back to a system font. Only the Latin files are kept.
 */
export function cardFontCSS(): Promise<string> {
  if (!fontCSS) {
    fontCSS = (async () => {
      const css = await (await fetch(FONT_CSS_URL)).text()
      const blocks = css.split(/(?=\/\* [a-z-]+ \*\/)/).filter((b) => b.startsWith('/* latin */'))
      const out: string[] = []
      for (const block of blocks) {
        const m = block.match(/url\(([^)]+)\)/)
        if (!m) continue
        out.push(block.replace(m[1], await toDataUrl(m[1])))
      }
      return out.join('\n')
    })().catch(() => {
      fontCSS = null // try again next time; the image still renders, in a fallback font
      return ''
    })
  }
  return fontCSS
}

/** Renders a card element (laid out at 9:16) to a 1080×1920 PNG. */
export async function cardToBlob(node: HTMLElement): Promise<Blob> {
  const fontEmbedCSS = await cardFontCSS()
  const width = node.offsetWidth
  const height = node.offsetHeight
  const blob = await toBlob(node, {
    width,
    height,
    pixelRatio: STORY_WIDTH / width,
    fontEmbedCSS: fontEmbedCSS || undefined,
    skipFonts: !fontEmbedCSS,
    style: { transform: 'none', margin: '0' }
  })
  if (!blob) throw new Error('could not draw the card')
  return blob
}

export type ShareResult = 'shared' | 'cancelled' | 'downloaded' | 'needs_tap'

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/**
 * Opens the share sheet with the image. Must run straight from a tap: Safari
 * refuses share() if too much time has passed, which comes back as 'needs_tap'
 * (the image is ready by then, so a second tap works).
 */
export async function shareImage(blob: Blob, filename: string, title: string): Promise<ShareResult> {
  const file = new File([blob], filename, { type: 'image/png' })
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title })
      return 'shared'
    } catch (e) {
      const name = (e as Error)?.name
      if (name === 'AbortError') return 'cancelled'
      if (name === 'NotAllowedError') return 'needs_tap'
      // Some browsers claim support and then fail: fall through to a download.
    }
  }
  download(blob, filename)
  return 'downloaded'
}
