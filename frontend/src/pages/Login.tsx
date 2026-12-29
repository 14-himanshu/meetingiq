import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  IconArrowRight,
  IconBrandGithub,
  IconCheck,
  IconFileText,
  IconMail,
  IconMessage,
  IconMicrophone,
  IconSearch,
  IconSparkles,
  IconSquare,
  IconSquareCheck,
  IconStar,
  IconUpload,
  IconVideo,
  IconX,
} from '@tabler/icons-react'
import { useAuth } from '../contexts/AuthContext'
import { ShimmerButton } from '../components/ui/shimmer-button'
import { BorderBeam } from '../components/ui/border-beam'

function GroqLogo() {
  return (
    <div className="inline-flex items-center gap-2 text-zinc-400 hover:text-zinc-200 transition-colors">
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2a7 7 0 0 0-7 7v1a7 7 0 0 0 11.95 4.95l-2.12-2.12A4 4 0 0 1 8 10V9a4 4 0 1 1 8 0v6a4 4 0 0 1-4 4 3.98 3.98 0 0 1-2.83-1.17l-2.12 2.12A7 7 0 0 0 19 15V9a7 7 0 0 0-7-7Z" />
      </svg>
      <span className="text-sm font-medium tracking-tight">Groq</span>
    </div>
  )
}

function LangGraphLogo() {
  return (
    <div className="inline-flex items-center gap-2 text-zinc-400 hover:text-zinc-200 transition-colors">
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <circle cx="6" cy="6" r="2.5" />
        <circle cx="18" cy="6" r="2.5" />
        <circle cx="12" cy="18" r="2.5" />
        <path d="M8.5 6h7M7.2 8.2 10.8 15.8M16.8 8.2l-3.6 7.6" />
      </svg>
      <span className="text-sm font-medium tracking-tight">LangGraph</span>
    </div>
  )
}

function SupabaseLogo() {
  return (
    <div className="inline-flex items-center gap-2 text-zinc-400 hover:text-zinc-200 transition-colors">
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M13.5 21.5c-.6.8-1.9.3-1.9-.7V13H4.8c-.9 0-1.4-1-.8-1.7L10.5 2.5c.6-.8 1.9-.3 1.9.7V11h6.8c.9 0 1.4 1 .8 1.7l-6.5 8.8Z" />
      </svg>
      <span className="text-sm font-medium tracking-tight">Supabase</span>
    </div>
  )
}

function VercelLogo() {
  return (
    <div className="inline-flex items-center gap-2 text-zinc-400 hover:text-zinc-200 transition-colors">
      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 3 22 20H2L12 3Z" />
      </svg>
      <span className="text-sm font-medium tracking-tight">Vercel</span>
    </div>
  )
}

export default function Login() {
  const { signInWithGoogle } = useAuth()
  const [bannerVisible, setBannerVisible] = useState(true)

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 relative">
      {/* Announcement bar */}
      {bannerVisible && (
        <div className="relative z-30 border-b border-zinc-800/80 bg-zinc-950">
          <div className="max-w-6xl mx-auto px-4 h-9 flex items-center justify-center text-xs text-zinc-300 gap-2">
            <span className="text-indigo-400">✦</span>
            <span>Now with live meeting recording</span>
            <button
              onClick={signInWithGoogle}
              className="text-zinc-100 hover:text-indigo-300 font-medium inline-flex items-center gap-1 transition-colors"
            >
              Try it free
              <IconArrowRight className="h-3 w-3" />
            </button>
            <button
              onClick={() => setBannerVisible(false)}
              aria-label="Dismiss announcement"
              className="absolute right-4 text-zinc-500 hover:text-zinc-300 transition-colors"
            >
              <IconX className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Minimal sticky navbar */}
      <nav className="sticky top-0 z-20 border-b border-zinc-800/60 bg-zinc-950/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <a href="#" className="text-[15px] font-semibold tracking-tight text-white">
            MeetingIQ
          </a>

          <div className="hidden md:flex items-center gap-7 text-sm text-zinc-400">
            <a href="#features" className="hover:text-zinc-100 transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-zinc-100 transition-colors">
              How it works
            </a>
            <a
              href="https://github.com/14-himanshu/meetingiq"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-zinc-100 transition-colors"
            >
              <IconBrandGithub className="h-4 w-4" />
              <span>GitHub</span>
              <span className="inline-flex items-center gap-0.5 text-[11px] text-zinc-500 border border-zinc-800 rounded-full px-1.5 py-0">
                <IconStar className="h-2.5 w-2.5" />
                Star
              </span>
            </a>
          </div>

          <button
            onClick={signInWithGoogle}
            className="text-sm font-medium text-zinc-300 hover:text-white px-3 py-1.5 rounded-md hover:bg-zinc-900 transition-colors"
          >
            Sign in
          </button>
        </div>
      </nav>

      {/* Hero with subtle dot-grid background */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="dot-grid dot-grid-mask pointer-events-none absolute inset-x-0 top-0 h-[560px]"
        />

        <div className="relative z-10 max-w-5xl mx-auto px-6 pt-24 pb-16 text-center">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.45 }}
            className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/70 px-3 py-1 text-[11px] font-medium tracking-wider text-zinc-400 uppercase mb-8"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
            Powered by Groq + LangGraph
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-4xl sm:text-6xl lg:text-[72px] font-semibold tracking-[-0.02em] leading-[1.06] text-white"
          >
            Your AI notepad for{' '}
            <span className="accent-gradient-text">meetings</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="mt-6 text-base sm:text-lg text-[#94A3B8] max-w-xl mx-auto leading-relaxed font-normal"
          >
            MeetingIQ joins your meetings, takes notes, and extracts action
            items automatically. No more copy-pasting.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.14 }}
            className="mt-9 flex items-center justify-center gap-4"
          >
            <ShimmerButton onClick={signInWithGoogle}>
              Get started free
              <IconArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </ShimmerButton>
          </motion.div>
        </div>

        {/* Browser chrome mockup showing the real Linear-style session UI */}
        <div className="relative z-10 max-w-5xl mx-auto px-6 pb-20">
          {/* Subtle single indigo glow underneath browser frame */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-10 w-3/4 h-24 rounded-full bg-indigo-500/20 blur-3xl"
          />

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="relative rounded-xl border border-zinc-800 bg-[#0C0C0F] shadow-2xl overflow-hidden"
          >
            <BorderBeam />

            {/* Browser chrome */}
            <div className="h-10 px-4 border-b border-zinc-800/80 bg-zinc-950 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
                <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
                <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
              </div>
              <div className="hidden sm:flex items-center px-3 py-1 rounded-md bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-500 font-mono">
                meetingiq.app/session/roadmap-sync
              </div>
              <div className="text-[11px] text-zinc-500">32m</div>
            </div>

            {/* Session top bar preview */}
            <div className="px-5 py-3 border-b border-zinc-800/80 flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-sm font-medium text-zinc-100 truncate">
                  Q4 Product Roadmap Sync
                </span>
                <span className="text-[11px] px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                  product
                </span>
                <span className="text-[11px] px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                  engineering
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                <span className="px-2 py-1 rounded border border-zinc-800">Export</span>
              </div>
            </div>

            {/* 60 / 40 split preview */}
            <div className="grid md:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-zinc-800/80">
              <div className="md:col-span-3 p-5 space-y-5">
                <div className="border-l-2 border-l-indigo-500 pl-3.5">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-medium text-indigo-300">Alice</span>
                    <span className="text-[11px] text-zinc-600 font-mono">00:12</span>
                  </div>
                  <p className="text-sm text-zinc-300 leading-relaxed">
                    Let&apos;s lock the dashboard launch for the end of this month and cut any non-essential integrations from v1.
                  </p>
                </div>
                <div className="border-l-2 border-l-emerald-500 pl-3.5">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-medium text-emerald-300">Priya</span>
                    <span className="text-[11px] text-zinc-600 font-mono">00:28</span>
                  </div>
                  <p className="text-sm text-zinc-300 leading-relaxed">
                    I&apos;ll finalize the PostgreSQL schema and full-text search index by Friday afternoon.
                  </p>
                </div>
                <div className="border-l-2 border-l-amber-500 pl-3.5">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-medium text-amber-300">Marcus</span>
                    <span className="text-[11px] text-zinc-600 font-mono">00:44</span>
                  </div>
                  <p className="text-sm text-zinc-300 leading-relaxed">
                    Should we send automated email summaries via Resend right after each recording finishes?
                  </p>
                </div>
              </div>

              <div className="md:col-span-2 flex flex-col">
                <div className="px-4 border-b border-zinc-800/80 flex items-center gap-4 text-xs">
                  <span className="py-2.5 text-zinc-100 border-b-2 border-indigo-500 font-medium">
                    Actions
                  </span>
                  <span className="py-2.5 text-zinc-500">Decisions</span>
                  <span className="py-2.5 text-zinc-500">Summary</span>
                  <span className="py-2.5 text-zinc-500">Chat</span>
                </div>
                <div className="p-4 divide-y divide-zinc-800/60">
                  <div className="py-2.5 flex items-start gap-2.5">
                    <IconSquareCheck className="h-4 w-4 text-indigo-400 mt-0.5 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs text-zinc-500 line-through">
                        Confirm PostgreSQL hosting provider
                      </p>
                      <span className="text-[10px] text-zinc-600">Marcus</span>
                    </div>
                  </div>
                  <div className="py-2.5 flex items-start gap-2.5">
                    <IconSquare className="h-4 w-4 text-zinc-600 mt-0.5 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs text-zinc-200">
                        Finalize schema and full-text search index
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] text-zinc-400">Priya</span>
                        <span className="text-[10px] text-zinc-500">Due Fri</span>
                      </div>
                    </div>
                  </div>
                  <div className="py-2.5 flex items-start gap-2.5">
                    <IconSquare className="h-4 w-4 text-zinc-600 mt-0.5 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs text-zinc-200">
                        Decide v1 scope for email summaries
                      </p>
                      <span className="text-[10px] text-zinc-400">Alice</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Social proof / Infrastructure */}
      <section className="border-t border-zinc-800/60 py-14 px-6">
        <div className="max-w-5xl mx-auto text-center">
          <p className="text-xs uppercase tracking-widest text-zinc-500 mb-8">
            Powered by the best infrastructure
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-12 gap-y-6">
            <GroqLogo />
            <LangGraphLogo />
            <SupabaseLogo />
            <VercelLogo />
          </div>
        </div>
      </section>

      {/* Features — Linear-style minimal grid, no colored icon boxes */}
      <section id="features" className="border-t border-zinc-800/60 py-24 px-6">
        <div className="max-w-5xl mx-auto">
          <div className="max-w-xl mb-16">
            <h2 className="text-3xl sm:text-[36px] font-semibold tracking-[-0.02em] text-white">
              Quiet software for busy teams
            </h2>
            <p className="mt-3 text-base text-[#94A3B8]">
              Capture every decision without inviting a clunky bot to disrupt the call.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-x-10 gap-y-12">
            {[
              {
                icon: IconMicrophone,
                title: 'Live recording',
                desc: 'Stream microphone audio straight from your browser with real-time transcripts.',
              },
              {
                icon: IconVideo,
                title: 'Audio & video files',
                desc: 'Drop MP3, WAV, M4A, MP4, MOV, or WEBM. Audio is extracted and transcribed automatically.',
              },
              {
                icon: IconSparkles,
                title: 'Structured extraction',
                desc: 'Parallel agents pull out owners, deadlines, decisions, open questions, and concise summaries.',
              },
              {
                icon: IconMessage,
                title: 'Chat with transcripts',
                desc: 'Ask follow-up questions across any meeting with streamed answers grounded in what was said.',
              },
              {
                icon: IconSearch,
                title: 'Full-text search',
                desc: 'Press ⌘K to search titles, transcripts, summaries, and action items in milliseconds.',
              },
              {
                icon: IconMail,
                title: 'Export & share',
                desc: 'Send HTML summaries by email or export to Markdown, PDF, JSON, or clipboard.',
              },
            ].map((item) => (
              <div key={item.title} className="space-y-2.5">
                <item.icon className="h-5 w-5 text-zinc-300" stroke={1.5} />
                <h3 className="text-[15px] font-semibold text-zinc-100">
                  {item.title}
                </h3>
                <p className="text-sm text-[#94A3B8] leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works — Horizontal Loom-style timeline */}
      <section id="how-it-works" className="border-t border-zinc-800/60 py-24 px-6">
        <div className="max-w-5xl mx-auto">
          <div className="max-w-xl mb-16">
            <h2 className="text-3xl sm:text-[36px] font-semibold tracking-[-0.02em] text-white">
              From call to action in minutes
            </h2>
            <p className="mt-3 text-base text-[#94A3B8]">
              Three steps from raw audio to notes your team actually reads.
            </p>
          </div>

          <div className="relative grid md:grid-cols-3 gap-10">
            <div
              aria-hidden="true"
              className="hidden md:block absolute top-4 left-4 right-4 h-px bg-zinc-800"
            />

            {[
              {
                step: '1',
                title: 'Capture',
                desc: 'Record live in the browser or drop an existing audio or video recording.',
                preview: (
                  <div className="mt-5 rounded-lg border border-zinc-800 bg-zinc-950 p-3 flex items-center gap-3 text-xs text-zinc-400">
                    <IconUpload className="h-4 w-4 text-zinc-300" stroke={1.5} />
                    <span className="truncate">sprint-planning.mp4</span>
                    <span className="ml-auto text-zinc-600 font-mono">14.4m</span>
                  </div>
                ),
              },
              {
                step: '2',
                title: 'Process',
                desc: 'Groq Whisper transcribes while four LangGraph nodes extract notes in parallel.',
                preview: (
                  <div className="mt-5 rounded-lg border border-zinc-800 bg-zinc-950 p-3 space-y-2 text-xs">
                    <div className="flex items-center gap-2 text-zinc-300">
                      <IconCheck className="h-3.5 w-3.5 text-indigo-400" />
                      <span>Transcript aligned</span>
                    </div>
                    <div className="flex items-center gap-2 text-zinc-400">
                      <IconFileText className="h-3.5 w-3.5 text-zinc-500" />
                      <span>3 decisions · 4 actions</span>
                    </div>
                  </div>
                ),
              },
              {
                step: '3',
                title: 'Ship',
                desc: 'Review owners, ask follow-up questions in chat, and email or export notes.',
                preview: (
                  <div className="mt-5 rounded-lg border border-zinc-800 bg-zinc-950 p-3 flex items-center justify-between text-xs text-zinc-400">
                    <span>Summary ready</span>
                    <span className="text-indigo-400 font-medium">Share →</span>
                  </div>
                ),
              },
            ].map((item) => (
              <div key={item.step} className="relative">
                <div className="relative z-10 h-8 w-8 rounded-full border border-zinc-700 bg-zinc-950 text-xs font-medium text-zinc-200 flex items-center justify-center mb-5">
                  {item.step}
                </div>
                <h3 className="text-base font-semibold text-white">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-sm text-[#94A3B8] leading-relaxed">
                  {item.desc}
                </p>
                {item.preview}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="border-t border-zinc-800/60 py-24 px-6 text-center">
        <div className="max-w-xl mx-auto">
          <h2 className="text-3xl sm:text-[36px] font-semibold tracking-[-0.02em] text-white">
            Start taking better notes today
          </h2>
          <p className="mt-3 text-base text-[#94A3B8]">
            Free to start. Sign in with Google and record or upload your first meeting.
          </p>
          <div className="mt-8">
            <ShimmerButton onClick={signInWithGoogle}>
              Continue with Google
              <IconArrowRight className="h-4 w-4" />
            </ShimmerButton>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-zinc-800/60 py-8 px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <span className="font-medium text-zinc-400">MeetingIQ</span>
          <span>© {new Date().getFullYear()} MeetingIQ</span>
        </div>
      </footer>
    </div>
  )
}
