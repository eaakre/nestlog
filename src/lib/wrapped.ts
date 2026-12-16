// Nestlog Wrapped: fetches a child's year from the wrapped_stats() database
// function (migration 0013) and turns it into what each story card shows.
// Everything below fetchWrapped is pure, so it can be checked with plain data.
import { supabase } from './supabase'
import type { Unit } from './units'

export type WrappedStats = {
  year: number
  tz: string
  start: string
  end: string
  child: { name: string; birth_date: string | null } | null
  first_event: string | null
  sleep: {
    sessions: number
    total_minutes: number
    longest: { minutes: number; start: string } | null
    first_long_night: { minutes: number; start: string } | null
    months: { month: string; minutes: number; days: number; night_wakes: number }[]
  }
  nights: { up_2_to_4: number }
  feeds: {
    total: number
    breast: number
    bottle: number
    solid: number
    bottle_ml: number
    favorite_slot: { minute_of_day: number; count: number } | null
  }
  diapers: {
    total: number
    wet: number
    dirty: number
    both: number
    record_day: { day: string; count: number } | null
    months: { month: string; count: number; days: number }[]
  }
  pumping: { user_id: string; sessions: number; ml: number; minutes: number }[]
  team: {
    user_id: string
    total: number
    night: number
    diapers: number
    feeds: number
    early_feeds: number
    sleeps: number
  }[]
  firsts: { title: string; on: string; photo_path: string | null }[]
  growth: {
    first: { grams: number; on: string }
    latest: { grams: number; on: string } | null
    doubled_on: string | null
  } | null
}

export type WrappedError = 'missing_function' | 'other'

/** The year to show by default: the current one, or last year in early January. */
export function defaultWrappedYear(now = new Date()): number {
  return now.getMonth() === 0 && now.getDate() < 15 ? now.getFullYear() - 1 : now.getFullYear()
}

/** Wrapped is promoted from December 1 until January 14. */
export function isWrappedSeason(now = new Date()): boolean {
  return now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() < 15)
}

export async function fetchWrapped(
  childId: string,
  year: number
): Promise<{ data: WrappedStats | null; error: WrappedError | null; message?: string }> {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  const { data, error } = await supabase.rpc('wrapped_stats', { p_child: childId, p_year: year, p_tz: tz })
  if (error) {
    // PGRST202: the function isn't in the database yet (migration 0013 not run).
    const missing =
      error.code === 'PGRST202' || (/wrapped_stats/.test(error.message) && /not find|does not exist/i.test(error.message))
    return { data: null, error: missing ? 'missing_function' : 'other', message: error.message }
  }
  return { data: data as WrappedStats, error: null }
}

// ── Formatting ──────────────────────────────────────────────────────────────

const nf = new Intl.NumberFormat('en-US')
export const num = (n: number) => nf.format(Math.round(n))

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** "Mar 18" from "2026-03-18" (a calendar date, no time zone shifts). */
export function shortDate(isoDate: string): string {
  const [, m, d] = isoDate.slice(0, 10).split('-').map(Number)
  return `${MONTHS[m - 1]} ${d}`
}

/** "Mar 18" for a timestamp, in this device's time zone. */
export function shortDateTime(ts: string): string {
  const d = new Date(ts)
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`
}

export const monthLetter = (ym: string) => MONTHS[Number(ym.slice(5, 7)) - 1][0]
export const monthName = (ym: string) => MONTHS_LONG[Number(ym.slice(5, 7)) - 1]

export function hoursMinutes(mins: number): string {
  const h = Math.floor(mins / 60)
  const m = Math.round(mins - h * 60)
  return m ? `${h}h ${String(m).padStart(2, '0')}m` : `${h}h`
}

export function clockTime(minuteOfDay: number): string {
  const h24 = Math.floor(minuteOfDay / 60)
  const m = minuteOfDay % 60
  const h = h24 % 12 === 0 ? 12 : h24 % 12
  // non-breaking space keeps "6:40 AM" on one line
  return `${h}:${String(m).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`
}

/** A big volume, in liters or gallons. */
export function bigVolume(ml: number, unit: Unit): string {
  if (unit === 'oz') {
    const gal = ml / 3785.41
    return gal >= 10 ? `${num(gal)} gallons` : `${gal.toFixed(1)} gallons`
  }
  const l = ml / 1000
  return l >= 10 ? `${num(l)} liters` : `${l.toFixed(1)} liters`
}

export function shortVolume(ml: number, unit: Unit): string {
  if (unit === 'oz') {
    const gal = ml / 3785.41
    return `${gal >= 10 ? num(gal) : gal.toFixed(1)} gal`
  }
  const l = ml / 1000
  return `${l >= 10 ? num(l) : l.toFixed(1)} L`
}

/** Something everyday the size of this much milk, for a sense of scale. */
export function volumeComparison(ml: number): string | null {
  const l = ml / 1000
  if (l >= 280) return `More than a full bathtub of milk.`
  if (l >= 130) return `Almost a full bathtub of milk.`
  if (l >= 40) return `About ${Math.round(l / 19)} office water-cooler jugs.`
  if (l >= 4) return `About ${Math.round(l / 3.785)} gallon jugs of milk.`
  return null
}

// ── Card content ────────────────────────────────────────────────────────────

export type Bar = { label: string; value: number; highlight: boolean }

/** Average hours of sleep a day for each month with sleep logged. */
export function sleepBars(s: WrappedStats): Bar[] {
  const rows = s.sleep.months.filter((m) => m.days >= 3)
  const vals = rows.map((m) => m.minutes / m.days / 60)
  const max = Math.max(...vals, 0)
  return rows.map((m, i) => ({ label: monthLetter(m.month), value: vals[i], highlight: vals[i] === max }))
}

export function diaperBars(s: WrappedStats): Bar[] {
  const rows = s.diapers.months.filter((m) => m.days >= 3)
  const vals = rows.map((m) => m.count / m.days)
  const max = Math.max(...vals, 0)
  return rows.map((m, i) => ({ label: monthLetter(m.month), value: vals[i], highlight: vals[i] === max }))
}

/** Night wake-ups per night in the first and last full-ish months. */
export function nightWakeTrend(s: WrappedStats) {
  const rows = s.sleep.months.filter((m) => m.days >= 7)
  if (rows.length < 2) return null
  const a = rows[0]
  const b = rows[rows.length - 1]
  return {
    from: { month: monthName(a.month), perNight: a.night_wakes / a.days },
    to: { month: monthName(b.month), perNight: b.night_wakes / b.days }
  }
}

export type Award = { title: string; who: string; why: string }

export function teamSummary(s: WrappedStats, names: Record<string, string>) {
  const people = s.team.filter((t) => t.total > 0)
  const total = people.reduce((a, t) => a + t.total, 0)
  const name = (id: string) => names[id] || 'Someone'
  const split = people.map((t) => ({ user_id: t.user_id, name: name(t.user_id), share: total ? t.total / total : 0 }))

  const awards: Award[] = []
  if (people.length >= 2) {
    const nightTotal = people.reduce((a, t) => a + t.night, 0)
    const owl = [...people].sort((a, b) => b.night - a.night)[0]
    if (nightTotal >= 10 && owl.night > 0) {
      awards.push({
        title: 'Night owl',
        who: name(owl.user_id),
        why: `${Math.round((owl.night / nightTotal) * 100)}% of everything logged between 10 PM and 5 AM`
      })
    }
    const bird = [...people].sort((a, b) => b.early_feeds - a.early_feeds)[0]
    if (bird.early_feeds >= 10) {
      awards.push({ title: 'Early bird', who: name(bird.user_id), why: `${num(bird.early_feeds)} feeds between 5 and 8 AM` })
    }
    const diaperTotal = people.reduce((a, t) => a + t.diapers, 0)
    const champ = [...people].sort((a, b) => b.diapers - a.diapers)[0]
    if (diaperTotal >= 10 && champ.diapers > 0) {
      awards.push({
        title: 'Diaper champion',
        who: name(champ.user_id),
        why: `${num(champ.diapers)} changes, ${Math.round((champ.diapers / diaperTotal) * 100)}% of them all`
      })
    }
  }
  return { total, split, awards }
}

export function topPumper(s: WrappedStats, names: Record<string, string>) {
  const p = s.pumping.find((x) => x.ml > 0)
  if (!p) return null
  return { name: names[p.user_id] || 'Pumping', ml: p.ml, sessions: p.sessions, hours: Math.round(p.minutes / 60) }
}

/** Enough logged to be worth a Wrapped? */
export function hasEnoughData(s: WrappedStats): boolean {
  const logs = s.feeds.total + s.diapers.total + s.sleep.sessions
  return logs >= 30
}

export type CardKey = 'intro' | 'sleep' | 'nights' | 'feeds' | 'diapers' | 'team' | 'firsts' | 'summary'

/** Which cards have something to say, in order. */
export function cardsFor(s: WrappedStats): CardKey[] {
  const cards: CardKey[] = ['intro']
  if (s.sleep.total_minutes > 0) cards.push('sleep')
  if (s.sleep.sessions > 0 || s.nights.up_2_to_4 > 0) cards.push('nights')
  if (s.feeds.total > 0 || s.pumping.length > 0) cards.push('feeds')
  if (s.diapers.total > 0) cards.push('diapers')
  if (s.team.some((t) => t.total > 0)) cards.push('team')
  if (s.firsts.length > 0 || (s.growth && s.growth.latest)) cards.push('firsts')
  cards.push('summary')
  return cards
}
