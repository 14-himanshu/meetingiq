import { IconLogout } from '@tabler/icons-react'
import { Layout } from '../components/Layout'
import { useAuth } from '../contexts/AuthContext'

export default function Settings() {
  const { user, signOut } = useAuth()

  return (
    <Layout>
      <div className="pb-6 border-b border-zinc-800/70 mb-8">
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">
          Settings
        </h1>
        <p className="text-sm text-[#94A3B8] mt-1">
          Account details and connected services.
        </p>
      </div>

      <div className="space-y-8 max-w-2xl">
        <section className="space-y-4">
          <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            Account
          </h2>
          <div className="flex items-center gap-4 py-4 border-y border-zinc-800/70">
            {user?.user_metadata?.avatar_url ? (
              <img
                src={user.user_metadata.avatar_url}
                alt={user.email || 'User'}
                className="h-11 w-11 rounded-full object-cover"
              />
            ) : (
              <div className="h-11 w-11 rounded-full bg-zinc-800 text-zinc-200 flex items-center justify-center text-sm font-medium">
                {(user?.email || 'U')[0].toUpperCase()}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate">
                {user?.user_metadata?.full_name || 'MeetingIQ User'}
              </p>
              <p className="text-xs text-zinc-400 truncate">{user?.email}</p>
            </div>
            <button
              onClick={signOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-zinc-800 hover:bg-zinc-900 text-xs text-zinc-300 transition-colors"
            >
              <IconLogout className="h-3.5 w-3.5" stroke={1.6} />
              Sign out
            </button>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            Infrastructure
          </h2>
          <div className="divide-y divide-zinc-800/60 border-y border-zinc-800/70">
            {[
              { name: 'Authentication', value: 'Supabase Google OAuth' },
              { name: 'Transcription', value: 'Groq Whisper large-v3' },
              { name: 'Intelligence', value: 'LangGraph parallel agents' },
              { name: 'Search', value: 'PostgreSQL full-text search (⌘K)' },
              { name: 'Email delivery', value: 'Resend API (RESEND_API_KEY)' },
            ].map((row) => (
              <div key={row.name} className="flex items-center justify-between py-3 text-sm">
                <span className="text-zinc-400">{row.name}</span>
                <span className="text-zinc-200">{row.value}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </Layout>
  )
}
