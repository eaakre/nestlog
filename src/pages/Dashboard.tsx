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
          className="mb-4 flex items-center justify-between gap-3 rounded-card border border-[#E0A458]/50 bg-[#1F1910] px-5 py-4"
        >
          <span className="flex flex-col">
            <span className="text-xs font-semibold uppercase tracking-widest text-[#E0A458]">Nestlog Wrapped</span>
            <span className="text-parchment-100">
              {activeChild.name}’s {defaultWrappedYear()} is ready
            </span>
          </span>
          <span className="text-[#E0A458] text-xl" aria-hidden="true">
            →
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
