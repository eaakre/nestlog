import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { useChildren } from '../contexts/ChildContext'
import { useUnit } from '../lib/units'
import BottomNav from '../components/BottomNav'
import NotificationSettings from '../components/NotificationSettings'
import DateInput from '../components/DateInput'
import Toggle from '../components/Toggle'
import { useWakeWindowSetting } from '../lib/wakeWindowPref'
import { formatAge, todayISO } from '../lib/age'
import type { Profile } from '../types'

export default function Settings() {
  const { user, profile, signOut } = useAuth()
  const { activeChild, createInvite, updateBirthDate } = useChildren()
  const { unit, setUnit } = useUnit()
  const [wakeWindows, setWakeWindows] = useWakeWindowSetting()
  const [members, setMembers] = useState<Profile[]>([])
  const [inviteCode, setInviteCode] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [birthError, setBirthError] = useState<string | null>(null)
  const [birthSaved, setBirthSaved] = useState(false)

  useEffect(() => {
    if (!activeChild) return
    supabase
      .from('child_members')
      .select('profiles(*)')
      .eq('child_id', activeChild.id)
      .then(({ data }) => {
        if (data) setMembers(data.map((row: any) => row.profiles).filter(Boolean))
      })
  }, [activeChild])

  const saveBirthDate = async (v: string) => {
    if (!activeChild || v === activeChild.birth_date) return
    setBirthError(null)
    setBirthSaved(false)
    const { error } = await updateBirthDate(activeChild.id, v)
    if (error) setBirthError(error)
    else setBirthSaved(true)
  }

  const invite = async () => {
    if (!activeChild) return
    setError(null)
    const { code, error } = await createInvite(activeChild.id)
    if (error) setError(error)
    else setInviteCode(code)
  }

  return (
    <div className="max-w-lg mx-auto px-4 pb-24 pt-8">
      <div className="flex items-center gap-3 mb-8">
        <Link to="/" className="btn-ghost !px-3 !py-2" aria-label="Back">
          ←
        </Link>
        <h1 className="text-2xl">Settings</h1>
      </div>

      <div className="card mb-4">
        <p className="text-parchment-300 text-sm">Signed in as</p>
        <p className="text-lg">{profile?.display_name ?? user?.email}</p>
        <p className="text-parchment-300 text-sm">{user?.email}</p>
      </div>

      {activeChild && (
        <div className="card mb-4 flex flex-col gap-3">
          <div>
            <p className="text-parchment-100">{activeChild.name}'s birth date</p>
            <p className="text-parchment-300 text-xs">Sets the age used for wake-window suggestions.</p>
          </div>
          <DateInput value={activeChild.birth_date ?? ''} onChange={saveBirthDate} />
          {activeChild.birth_date && (
            <p className="text-parchment-300 text-sm">
              Age: {formatAge(activeChild.birth_date, todayISO()) || 'not born yet'}
              {birthSaved && <span className="text-sage-400"> · Saved</span>}
            </p>
          )}
          {birthError && <p className="text-dusk-500 text-sm">{birthError}</p>}
        </div>
      )}

      {activeChild && (
        <div className="card mb-4 flex flex-col gap-3">
          <p className="text-parchment-300 text-sm">Sharing {activeChild.name} with</p>
          <ul className="flex flex-col gap-1">
            {members.map((m) => (
              <li key={m.id} className="text-parchment-100">
                {m.display_name ?? 'Unnamed'} {m.id === user?.id && <span className="text-parchment-300">(you)</span>}
              </li>
            ))}
          </ul>
          {inviteCode ? (
            <div className="rounded-xl bg-night-950 border border-night-700 p-4 text-center">
              <p className="text-parchment-300 text-xs mb-1">Invite code — share with your partner</p>
              <p className="text-3xl font-display tracking-widest">{inviteCode}</p>
              <p className="text-parchment-300 text-xs mt-1">Expires in 7 days</p>
            </div>
          ) : (
            <button className="btn-secondary" onClick={invite}>
              Invite partner to {activeChild.name}
            </button>
          )}
          {error && <p className="text-dusk-500 text-sm">{error}</p>}
        </div>
      )}

      <div className="card mb-4 flex items-center justify-between">
        <div>
          <span className="text-parchment-100">Units</span>
          <p className="text-parchment-300 text-xs">oz = lb/in for growth, ml = kg/cm</p>
        </div>
        <div className="flex gap-2">
          {(['oz', 'ml'] as const).map((u) => (
            <button key={u} className={unit === u ? 'btn-primary !px-4 !py-2' : 'btn-secondary !px-4 !py-2'} onClick={() => setUnit(u)}>
              {u}
            </button>
          ))}
        </div>
      </div>

      <div className="card mb-4">
        <Toggle label="Wake-window suggestions" checked={wakeWindows} onChange={setWakeWindows} />
        <p className="text-parchment-300 text-xs">
          Show the next nap or bedtime suggestion on the Sleep card. This phone only; nap reminders have their own switch under Notifications.
        </p>
      </div>

      <NotificationSettings />

      <Link to="/wrapped" className="card mb-4 flex items-center justify-between">
        <div>
          <span className="text-parchment-100">Year in review</span>
          <p className="text-parchment-300 text-xs">{activeChild ? `${activeChild.name}’s` : 'The'} year in numbers, as shareable story cards</p>
        </div>
        <span className="text-parchment-300" aria-hidden="true">
          →
        </span>
      </Link>

      <Link to="/onboarding" className="btn-secondary w-full mb-4">
        Add another child
      </Link>

      <button className="btn-ghost w-full" onClick={signOut}>
        Sign out
      </button>
      <BottomNav />
    </div>
  )
}
