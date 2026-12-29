import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import {
  IconChartBar,
  IconLayoutDashboard,
  IconLogout,
  IconPlus,
  IconSearch,
  IconSettings,
} from '@tabler/icons-react'
import { useAuth } from '../contexts/AuthContext'
import { SearchModal } from './SearchModal'
import { NewMeetingModal } from './NewMeetingModal'

interface Props {
  children: React.ReactNode
  onNewMeeting?: (tab?: 'upload' | 'record') => void
}

export function Layout({ children, onNewMeeting }: Props) {
  const { user, signOut } = useAuth()
  const [searchOpen, setSearchOpen] = useState(false)
  const [newModalOpen, setNewModalOpen] = useState(false)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const triggerNewMeeting = () => {
    if (onNewMeeting) onNewMeeting('upload')
    else setNewModalOpen(true)
  }

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex">
      {/* Persistent 240px Left Sidebar */}
      <aside className="hidden md:flex w-[240px] flex-col border-r border-zinc-800/70 bg-[#09090B] fixed inset-y-0 left-0 z-20">
        <div className="px-5 h-14 flex items-center gap-2.5 border-b border-zinc-800/60">
          <div className="h-6 w-6 rounded-md bg-indigo-600 flex items-center justify-center flex-shrink-0">
            <span className="h-2 w-2 rounded-full bg-white" />
          </div>
          <span className="font-semibold text-[15px] tracking-tight text-white">
            MeetingIQ
          </span>
        </div>

        <nav className="px-3 py-4 space-y-0.5">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2 rounded-md text-[13px] font-medium transition-colors ${
                isActive
                  ? 'bg-zinc-900 text-white'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
              }`
            }
          >
            <IconLayoutDashboard className="h-4 w-4" stroke={1.6} />
            Meetings
          </NavLink>

          <NavLink
            to="/analytics"
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2 rounded-md text-[13px] font-medium transition-colors ${
                isActive
                  ? 'bg-zinc-900 text-white'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
              }`
            }
          >
            <IconChartBar className="h-4 w-4" stroke={1.6} />
            Analytics
          </NavLink>

          <button
            onClick={() => setSearchOpen(true)}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-[13px] font-medium text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04] transition-colors"
          >
            <IconSearch className="h-4 w-4" stroke={1.6} />
            <span className="flex-1 text-left">Search</span>
            <kbd className="text-[10px] text-zinc-500 bg-zinc-900 border border-zinc-800 rounded px-1.5 py-0 font-mono">
              ⌘K
            </kbd>
          </button>

          <NavLink
            to="/settings"
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2 rounded-md text-[13px] font-medium transition-colors ${
                isActive
                  ? 'bg-zinc-900 text-white'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
              }`
            }
          >
            <IconSettings className="h-4 w-4" stroke={1.6} />
            Settings
          </NavLink>
        </nav>

        {/* Middle full-width indigo New Meeting CTA */}
        <div className="px-3 mt-2">
          <button
            onClick={triggerNewMeeting}
            className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-md bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white transition-colors"
          >
            <IconPlus className="h-3.5 w-3.5" stroke={2} />
            New Meeting
          </button>
        </div>

        <div className="flex-1" />

        {/* Bottom user profile */}
        <div className="p-3 border-t border-zinc-800/60">
          {user && (
            <div className="flex items-center gap-2.5 px-2 py-1.5 rounded-md hover:bg-white/[0.04] transition-colors">
              {user.user_metadata?.avatar_url ? (
                <img
                  src={user.user_metadata.avatar_url}
                  alt={user.email || 'User'}
                  className="h-7 w-7 rounded-full object-cover flex-shrink-0"
                />
              ) : (
                <div className="h-7 w-7 rounded-full bg-zinc-800 text-zinc-200 flex items-center justify-center text-xs font-medium flex-shrink-0">
                  {(user.user_metadata?.full_name || user.email || 'U')[0].toUpperCase()}
                </div>
              )}
              <span className="flex-1 min-w-0 text-xs text-zinc-300 truncate">
                {user.email}
              </span>
              <button
                onClick={signOut}
                title="Sign out"
                className="p-1 rounded text-zinc-500 hover:text-zinc-200 transition-colors"
              >
                <IconLogout className="h-4 w-4" stroke={1.6} />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 md:pl-[240px] flex flex-col min-w-0 pb-16 md:pb-0">
        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-8 py-6">
          {children}
        </main>
      </div>

      {/* Mobile bottom tab bar (< 768px) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 border-t border-zinc-800 bg-zinc-950/95 backdrop-blur-md grid grid-cols-4">
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 text-[10px] ${
              isActive ? 'text-indigo-400' : 'text-zinc-500'
            }`
          }
        >
          <IconLayoutDashboard className="h-4 w-4" stroke={1.6} />
          Meetings
        </NavLink>
        <NavLink
          to="/analytics"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 text-[10px] ${
              isActive ? 'text-indigo-400' : 'text-zinc-500'
            }`
          }
        >
          <IconChartBar className="h-4 w-4" stroke={1.6} />
          Analytics
        </NavLink>
        <button
          onClick={() => setSearchOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 text-[10px] text-zinc-500"
        >
          <IconSearch className="h-4 w-4" stroke={1.6} />
          Search
        </button>
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 text-[10px] ${
              isActive ? 'text-indigo-400' : 'text-zinc-500'
            }`
          }
        >
          <IconSettings className="h-4 w-4" stroke={1.6} />
          Settings
        </NavLink>
      </nav>

      <SearchModal open={searchOpen} onOpenChange={setSearchOpen} />
      <NewMeetingModal open={newModalOpen} onOpenChange={setNewModalOpen} />
    </div>
  )
}
