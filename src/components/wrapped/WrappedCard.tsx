// One Wrapped story card, laid out at a fixed 360×640 (9:16) so the screen and
// the shared 1080×1920 image match exactly. Colors are inline on purpose: the
// image renderer copies computed styles, and each card has its own palette.
import { forwardRef, type CSSProperties, type ReactNode } from 'react'
import type { Unit } from '../../lib/units'
import { formatWeight } from '../../lib/growth'
import {
  type Bar,
  type CardKey,
  type WrappedStats,
  bigVolume,
  clockTime,
  diaperBars,
  hoursMinutes,
  nightWakeTrend,
  num,
  shortDate,
  shortDateTime,
  shortVolume,
  sleepBars,
  teamSummary,
  topPumper,
  volumeComparison
} from '../../lib/wrapped'

export const CARD_W = 360
export const CARD_H = 640

type Props = {
  card: CardKey
  stats: WrappedStats
  names: Record<string, string>
  unit: Unit
  hideName: boolean
  photoUrl: string | null
}

type Palette = { bg: string; accent: string; panel: string; muted: string; text2: string; bar: string }

export const PALETTES: Record<CardKey, Palette> = {
  intro: { bg: '#121311', accent: '#E0A458', panel: '#1E1F1C', muted: '#A3A196', text2: '#C9C7BE', bar: '#3A3B35' },
  sleep: { bg: '#16152A', accent: '#A9A7E0', panel: '#222040', muted: '#B9B7D9', text2: '#C9C7DE', bar: '#4A4880' },
  nights: { bg: '#0E0E14', accent: '#E08A7E', panel: '#1C1B24', muted: '#A9A7BC', text2: '#C9C7D2', bar: '#2E2D38' },
  feeds: { bg: '#1F1910', accent: '#E8B46A', panel: '#2B2317', muted: '#BDB3A2', text2: '#D3CBBC', bar: '#8C6A3E' },
  diapers: { bg: '#102019', accent: '#8CC4A6', panel: '#1A2D24', muted: '#A7BAAF', text2: '#C6D3CB', bar: '#3E6352' },
  team: { bg: '#221413', accent: '#E8968A', panel: '#2F1E1C', muted: '#BFA9A5', text2: '#D8C6C3', bar: '#3F2B29' },
  firsts: { bg: '#121311', accent: '#E0A458', panel: '#1E1F1C', muted: '#A3A196', text2: '#C9C7BE', bar: '#3A3B35' },
  summary: { bg: '#121311', accent: '#E0A458', panel: '#1E1F1C', muted: '#A3A196', text2: '#C9C7BE', bar: '#3A3B35' }
}

const INK = '#ECEAE4'
const DISPLAY = "'Space Grotesk', 'DM Sans', system-ui, sans-serif"
const BODY = "'DM Sans', system-ui, sans-serif"

const s = {
  eyebrow: (p: Palette): CSSProperties => ({
    fontSize: 12,
    fontWeight: 600,
    letterSpacing: '0.12em',
    textTransform: 'uppercase',
    color: p.accent
  }),
  big: (p: Palette): CSSProperties => ({
    margin: 0,
    fontFamily: DISPLAY,
    fontSize: 72,
    lineHeight: 0.95,
    fontWeight: 700,
    letterSpacing: '-0.03em',
    color: p.accent
  }),
  lead: (p: Palette): CSSProperties => ({ margin: 0, fontSize: 17, lineHeight: 1.4, color: p.text2 }),
  panel: (p: Palette): CSSProperties => ({
    borderRadius: 16,
    background: p.panel,
    padding: '14px 16px',
    display: 'flex',
    flexDirection: 'column',
    gap: 4
  }),
  small: (p: Palette): CSSProperties => ({ fontSize: 12, color: p.muted }),
  mid: { fontFamily: DISPLAY, fontSize: 26, fontWeight: 700, color: INK } as CSSProperties
}

function Footer({ p, year }: { p: Palette; year: number }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: p.muted, paddingTop: 14, flexShrink: 0 }}>
      <span style={{ fontWeight: 600, letterSpacing: '0.04em' }}>nestlog wrapped</span>
      <span>{year}</span>
    </div>
  )
}

function Bars({ bars, p, height, caption }: { bars: Bar[]; p: Palette; height: number; caption: string }) {
  if (bars.length < 2) return null
  const max = Math.max(...bars.map((b) => b.value))
  const min = Math.min(...bars.map((b) => b.value))
  // Start the scale a little below the smallest month so changes are visible.
  const floor = Math.max(0, min - (max - min) * 0.6)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <span style={s.small(p)}>{caption}</span>
      <div style={{ height, display: 'flex', alignItems: 'flex-end', gap: 5 }} aria-hidden="true">
        {bars.map((b, i) => (
          <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
            <span
              style={{
                width: '100%',
                height: Math.max(8, ((b.value - floor) / (max - floor || 1)) * (height - 20)),
                borderRadius: '5px 5px 2px 2px',
                background: b.highlight ? p.accent : p.bar
              }}
            />
            <span style={{ fontSize: 9, color: p.muted }}>{b.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function Intro({ p, stats, name }: { p: Palette; stats: WrappedStats; name: string }) {
  return (
    <>
      <div aria-hidden="true" style={{ position: 'absolute', right: -84, top: 70, width: 290, height: 290, borderRadius: 145, border: `26px solid ${p.accent}` }} />
      <div aria-hidden="true" style={{ position: 'absolute', right: 40, top: 186, width: 80, height: 80, borderRadius: 40, background: '#8C8AC4' }} />
      <div aria-hidden="true" style={{ position: 'absolute', left: -36, top: 250, width: 126, height: 126, borderRadius: 63, border: '16px solid #7FB59A' }} />
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 14, position: 'relative' }}>
        <span style={s.eyebrow(p)}>Nestlog Wrapped</span>
        <h1 style={{ ...s.big(p), color: INK, fontSize: name.length > 9 ? 44 : 54, lineHeight: 1 }}>
          {name}’s {stats.year}
        </h1>
        <p style={s.lead(p)}>The naps, the bottles, the 3 AM shifts. Here’s the year you logged together.</p>
      </div>
    </>
  )
}

function Sleep({ p, stats, name }: { p: Palette; stats: WrappedStats; name: string }) {
  const hours = stats.sleep.total_minutes / 60
  const longest = stats.sleep.longest
  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
        <span style={s.eyebrow(p)}>Sleep</span>
        <p style={s.lead(p)}>This year {name} slept</p>
        <h2 style={s.big(p)}>{num(hours)}</h2>
        <p style={s.lead(p)}>hours. That’s {num(hours / 24)} whole days of dreaming.</p>
      </div>
      {longest && (
        <div style={{ ...s.panel(p), marginTop: 20 }}>
          <span style={s.small(p)}>Longest stretch</span>
          <span style={s.mid}>{hoursMinutes(longest.minutes)}</span>
          <span style={{ fontSize: 13, color: p.muted }}>Starting the night of {shortDateTime(longest.start)}.</span>
        </div>
      )}
      <div style={{ marginTop: 'auto' }}>
        <Bars bars={sleepBars(stats)} p={p} height={150} caption="Hours of sleep a day, by month" />
      </div>
    </>
  )
}

function Nights({ p, stats }: { p: Palette; stats: WrappedStats }) {
  const n = stats.nights.up_2_to_4
  const trend = nightWakeTrend(stats)
  const firstNight = stats.sleep.first_long_night
  const cols = n > 180 ? 24 : 18
  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
        <span style={s.eyebrow(p)}>The 3 AM club</span>
        <h2 style={s.big(p)}>{num(n)}</h2>
        <p style={s.lead(p)}>
          {n === 0
            ? 'nights anyone was up between 2 and 4 AM. Truly a legendary sleeper.'
            : `night${n === 1 ? '' : 's'} one of you was up between 2 and 4 AM. Every dot is one of them.`}
        </p>
      </div>
      {n > 0 && (
        <div aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: cols === 24 ? 4 : 5, marginTop: 18 }}>
          {Array.from({ length: Math.min(n, 366) }, (_, i) => (
            <span key={i} style={{ aspectRatio: '1 / 1', borderRadius: '50%', background: p.accent }} />
          ))}
        </div>
      )}
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {trend && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
            {[trend.from, trend.to].map((t, i) => (
              <div key={i} style={s.panel(p)}>
                <span style={s.small(p)}>{t.month}</span>
                <span style={{ ...s.mid, color: i === 1 ? '#8CC4A6' : INK }}>{t.perNight.toFixed(1)}</span>
                <span style={s.small(p)}>wake-ups a night</span>
              </div>
            ))}
          </div>
        )}
        {firstNight && (
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.45, color: p.text2 }}>
            First 6-hour night: <strong style={{ color: INK }}>{shortDateTime(firstNight.start)}</strong>. You both remember it.
          </p>
        )}
      </div>
    </>
  )
}

function Feeds({ p, stats, names, unit }: { p: Palette; stats: WrappedStats; names: Record<string, string>; unit: Unit }) {
  const f = stats.feeds
  const pumper = topPumper(stats, names)
  const parts = [
    { label: 'Breast', n: f.breast, color: p.accent },
    { label: 'Bottle', n: f.bottle, color: p.bar },
    { label: 'Solids', n: f.solid, color: '#5E4A2E' }
  ].filter((x) => x.n > 0)
  const compare = volumeComparison(f.bottle_ml)
  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
        <span style={s.eyebrow(p)}>Feeds</span>
        <h2 style={s.big(p)}>{num(f.total)}</h2>
        <p style={s.lead(p)}>
          feeds this year.
          {f.favorite_slot && f.favorite_slot.count >= 10 ? ` The favorite time? ${clockTime(f.favorite_slot.minute_of_day)}.` : ''}
        </p>
      </div>
      {parts.length > 1 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 18 }}>
          <div style={{ display: 'flex', height: 16, borderRadius: 8, overflow: 'hidden', gap: 3 }} aria-hidden="true">
            {parts.map((x) => (
              <span key={x.label} style={{ flex: x.n, background: x.color }} />
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: p.text2 }}>
            {parts.map((x) => (
              <span key={x.label}>
                {x.label} · {num(x.n)}
              </span>
            ))}
          </div>
        </div>
      )}
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {f.bottle_ml > 0 && (
          <div style={s.panel(p)}>
            <span style={s.small(p)}>From the bottles alone</span>
            <span style={s.mid}>{bigVolume(f.bottle_ml, unit)}</span>
            {compare && <span style={{ fontSize: 13, color: p.muted }}>{compare}</span>}
          </div>
        )}
        {pumper && (
          <div style={{ ...s.panel(p), background: 'transparent', border: `1.5px solid ${p.accent}` }}>
            <span style={s.small(p)}>Pumping MVP</span>
            <span style={{ ...s.mid, color: p.accent }}>
              {pumper.name} · {shortVolume(pumper.ml, unit)}
            </span>
            <span style={{ fontSize: 13, color: p.muted }}>
              {num(pumper.sessions)} sessions{pumper.hours >= 2 ? `, about ${num(pumper.hours)} hours hooked up to a pump` : ''}.
            </span>
          </div>
        )}
      </div>
    </>
  )
}

function Diapers({ p, stats, unit }: { p: Palette; stats: WrappedStats; unit: Unit }) {
  const d = stats.diapers
  // A newborn-to-toddler diaper is roughly 40 cm long, unfolded.
  const meters = d.total * 0.4
  const length = unit === 'oz' ? `${num(meters * 3.281)} feet` : `${num(meters)} meters`
  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
        <span style={s.eyebrow(p)}>Diapers</span>
        <h2 style={s.big(p)}>{num(d.total)}</h2>
        <p style={s.lead(p)}>diapers changed. Laid end to end, that’s about {length} of diaper.</p>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, marginTop: 18 }}>
        {[
          ['Wet', d.wet],
          ['Dirty', d.dirty],
          ['Both', d.both]
        ].map(([label, n]) => (
          <div key={label} style={s.panel(p)}>
            <span style={s.small(p)}>{label}</span>
            <span style={{ ...s.mid, fontSize: 21 }}>{num(n as number)}</span>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <Bars bars={diaperBars(stats)} p={p} height={130} caption="Diapers a day, by month" />
        {d.record_day && d.record_day.count >= 8 && (
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.45, color: p.text2 }}>
            Record day: <strong style={{ color: INK }}>{d.record_day.count} on {shortDate(d.record_day.day)}</strong>. We don’t talk about{' '}
            {shortDate(d.record_day.day)}.
          </p>
        )}
      </div>
    </>
  )
}

function Team({ p, stats, names }: { p: Palette; stats: WrappedStats; names: Record<string, string> }) {
  const t = teamSummary(stats, names)
  const colors = [p.accent, '#A9A7E0', '#8CC4A6', '#E0A458']
  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
        <span style={s.eyebrow(p)}>{t.split.length > 1 ? 'Tag team' : 'Solo act'}</span>
        <h2 style={s.big(p)}>{num(t.total)}</h2>
        <p style={s.lead(p)}>
          {t.split.length > 1
            ? 'things logged between you. Nobody kept score. Nestlog did.'
            : `things logged, every one of them by ${t.split[0]?.name ?? 'you'}. Legend.`}
        </p>
      </div>
      {t.split.length > 1 && (
        <div style={{ display: 'flex', height: 80, borderRadius: 14, overflow: 'hidden', gap: 3, marginTop: 18 }}>
          {t.split.slice(0, 4).map((x, i) => (
            <span
              key={x.user_id}
              style={{
                flex: Math.max(x.share, 0.12),
                background: colors[i],
                color: '#1A1412',
                fontWeight: 700,
                fontSize: 15,
                display: 'flex',
                alignItems: 'center',
                padding: '0 12px',
                overflow: 'hidden',
                whiteSpace: 'nowrap'
              }}
            >
              {x.name} {Math.round(x.share * 100)}%
            </span>
          ))}
        </div>
      )}
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {t.awards.map((a) => (
          <div key={a.title} style={s.panel(p)}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
              <span style={s.small(p)}>{a.title}</span>
              <span style={{ fontFamily: DISPLAY, fontSize: 18, fontWeight: 700, color: INK }}>{a.who}</span>
            </div>
            <span style={{ fontSize: 13, color: p.text2 }}>{a.why}</span>
          </div>
        ))}
      </div>
    </>
  )
}

function Firsts({ p, stats, unit, photoUrl }: { p: Palette; stats: WrappedStats; unit: Unit; photoUrl: string | null }) {
  const firsts = stats.firsts.slice(-6)
  const g = stats.growth
  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
        <span style={s.eyebrow(p)}>Firsts</span>
        <h2 style={{ ...s.big(p), color: INK, fontSize: 34, lineHeight: 1.05, letterSpacing: '-0.02em' }}>
          A year of brand-new things
        </h2>
      </div>
      {photoUrl && (
        <img
          src={photoUrl}
          alt=""
          style={{ width: '100%', height: firsts.length > 4 ? 140 : 170, objectFit: 'cover', borderRadius: 16, marginTop: 16 }}
        />
      )}
      {firsts.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 12 }}>
          {firsts.map((f, i) => (
            <div
              key={i}
              style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 34, borderBottom: '1px solid #2A2B27' }}
            >
              <span style={{ width: 8, height: 8, borderRadius: 4, background: p.accent, flexShrink: 0 }} />
              <span style={{ fontSize: 14, flex: 1, color: INK, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {f.title}
              </span>
              <span style={{ fontSize: 12, color: p.muted }}>{shortDate(f.on)}</span>
            </div>
          ))}
        </div>
      )}
      {g && g.latest && g.latest.grams > g.first.grams && (
        <div style={{ ...s.panel(p), marginTop: 'auto' }}>
          <span style={s.small(p)}>{g.doubled_on ? `Birth weight doubled by ${shortDate(g.doubled_on)}` : 'Growing strong'}</span>
          <span style={{ ...s.mid, fontSize: 21 }}>
            {formatWeight(g.first.grams, unit)} → {formatWeight(g.latest.grams, unit)}
          </span>
        </div>
      )}
    </>
  )
}

function Summary({ p, stats, name, unit }: { p: Palette; stats: WrappedStats; name: string; unit: Unit }) {
  const items: [string, string][] = []
  if (stats.sleep.total_minutes) items.push([num(stats.sleep.total_minutes / 60), 'hours of sleep'])
  if (stats.feeds.total) items.push([num(stats.feeds.total), 'feeds'])
  if (stats.diapers.total) items.push([num(stats.diapers.total), 'diapers'])
  items.push([num(stats.nights.up_2_to_4), '2–4 AM wake-ups'])
  const pumped = stats.pumping.reduce((a, x) => a + x.ml, 0)
  if (pumped) items.push([shortVolume(pumped, unit), 'pumped'])
  if (stats.firsts.length) items.push([String(stats.firsts.length), stats.firsts.length === 1 ? 'big first' : 'big firsts'])
  return (
    <div
      style={{
        borderRadius: 22,
        background: p.accent,
        color: '#1A1510',
        padding: '22px 20px',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        margin: 'auto 0'
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 600 }}>
        <span style={{ letterSpacing: '0.12em', textTransform: 'uppercase' }}>Nestlog Wrapped</span>
        <span>{stats.year}</span>
      </div>
      <h2 style={{ margin: 0, fontFamily: DISPLAY, fontSize: name.length > 9 ? 32 : 38, lineHeight: 1, fontWeight: 700, letterSpacing: '-0.02em', color: '#1A1510' }}>
        {name}’s {stats.year}, in numbers
      </h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '14px 12px' }}>
        {items.slice(0, 6).map(([n, label]) => (
          <div key={label} style={{ display: 'flex', flexDirection: 'column', gap: 2, borderTop: '2px solid #1A1510', paddingTop: 8 }}>
            <span style={{ fontFamily: DISPLAY, fontSize: 25, fontWeight: 700 }}>{n}</span>
            <span style={{ fontSize: 12, fontWeight: 500 }}>{label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

const WrappedCard = forwardRef<HTMLDivElement, Props>(function WrappedCard(
  { card, stats, names, unit, hideName, photoUrl },
  ref
) {
  const p = PALETTES[card]
  const name = hideName || !stats.child?.name ? 'Baby' : stats.child.name
  let body: ReactNode
  switch (card) {
    case 'intro':
      body = <Intro p={p} stats={stats} name={name} />
      break
    case 'sleep':
      body = <Sleep p={p} stats={stats} name={name} />
      break
    case 'nights':
      body = <Nights p={p} stats={stats} />
      break
    case 'feeds':
      body = <Feeds p={p} stats={stats} names={names} unit={unit} />
      break
    case 'diapers':
      body = <Diapers p={p} stats={stats} unit={unit} />
      break
    case 'team':
      body = <Team p={p} stats={stats} names={names} />
      break
    case 'firsts':
      body = <Firsts p={p} stats={stats} unit={unit} photoUrl={hideName ? null : photoUrl} />
      break
    case 'summary':
      body = <Summary p={p} stats={stats} name={name} unit={unit} />
      break
  }
  return (
    <div
      ref={ref}
      style={{
        width: CARD_W,
        height: CARD_H,
        boxSizing: 'border-box',
        background: p.bg,
        color: INK,
        fontFamily: BODY,
        padding: '28px 24px 20px',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        overflow: 'hidden'
      }}
    >
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>{body}</div>
      <Footer p={p} year={stats.year} />
    </div>
  )
})

export default WrappedCard
