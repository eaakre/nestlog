import BottomNav from '../components/BottomNav'
import { Link } from 'react-router-dom'
import { useChildren } from '../contexts/ChildContext'
import SleepCard from '../components/SleepCard'
import FeedingCard from '../components/FeedingCard'
import DiaperCard from '../components/DiaperCard'
import PumpingCard from '../components/PumpingCard'
import FirstsCard from '../components/FirstsCard'
import GrowthCard from '../components/GrowthCard'
import { defaultWrappedYear, isWrappedSeason } from '../lib/wrapped'

export default function Dashboard() {
  const { activeChild, children_, setActiveChildId } = useChildren()

  if (!activeChild) return null

  return (
    <div className="max-w-lg mx-auto px-4 pb-24 pt-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <p className="text-parchment-300 text-sm">Tracking</p>
          {children_.length > 1 ? (
            <select
              className="bg-transparent text-2xl font-display -ml-1"
              value={activeChild.id}
              onChange={(e) => setActiveChildId(e.target.value)}
            >
              {children_.map((c) => (
                <option key={c.id} value={c.id} className="bg-night-800">
                  {c.name}
                </option>
              ))}
            </select>
          ) : (
            <h1 className="text-2xl">{activeChild.name}</h1>
          )}
        </div>
        <Link to="/settings" className="btn-ghost !px-3 !py-2 text-xl" aria-label="Settings">
          ⚙️
        </Link>
      </div>

      {isWrappedSeason() && (
        <Link
          to="/wrapped"
          className="group relative mb-4 block overflow-hidden rounded-card border border-night-700 bg-night-800 px-5 py-4 transition-colors hover:border-amber-500/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
        >
          {/* The ring motif from the Wrapped intro card, in the app's own colors */}
          <span aria-hidden="true" className="pointer-events-none absolute -right-9 -top-11 h-32 w-32 rounded-full border-[12px] border-amber-400" />
          <span aria-hidden="true" className="pointer-events-none absolute right-6 top-5 h-9 w-9 rounded-full bg-header-firsts" />
          <span aria-hidden="true" className="pointer-events-none absolute -bottom-5 right-[78px] h-11 w-11 rounded-full border-[6px] border-sage-400" />
          <span className="relative flex flex-col gap-1 pr-[124px]">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-400">Nestlog Wrapped</span>
            <span className="font-display text-xl leading-tight text-parchment-100">
              {activeChild.name}’s {defaultWrappedYear()} is here
            </span>
            <span className="text-sm text-parchment-300">
              See the year in{' '}
              <span className="whitespace-nowrap">
                numbers{' '}
                <span aria-hidden="true" className="inline-block transition-transform group-hover:translate-x-0.5">
                  →
                </span>
              </span>
            </span>
          </span>
        </Link>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <SleepCard childId={activeChild.id} />
        <PumpingCard childId={activeChild.id} />
        <FeedingCard childId={activeChild.id} />
        <DiaperCard childId={activeChild.id} />
        <GrowthCard childId={activeChild.id} />
        <FirstsCard childId={activeChild.id} />
      </div>
      <BottomNav />
    </div>
  )
}
