import { useQuery } from '@tanstack/react-query'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts'
import { Layout } from '../components/Layout'
import { Skeleton } from '../components/ui/skeleton'
import { getAnalytics } from '../lib/api'
import { formatDuration } from '../lib/speakers'

const PIE_COLORS = ['#6366f1', '#27272a']

export default function Analytics() {
  const { data, isLoading } = useQuery({
    queryKey: ['analytics'],
    queryFn: getAnalytics,
  })

  if (isLoading || !data) {
    return (
      <Layout>
        <div className="grid md:grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-64 rounded-lg bg-zinc-900" />
          ))}
        </div>
      </Layout>
    )
  }

  const pieData = [
    { name: 'Completed', value: data.action_items.completed },
    { name: 'Pending', value: data.action_items.pending },
  ]
  const maxWordCount = Math.max(1, ...data.topic_words.map((w) => w.count))

  return (
    <Layout>
      <div className="pb-6 border-b border-zinc-800/70 mb-8">
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">
          Analytics
        </h1>
        <p className="text-sm text-[#94A3B8] mt-1">
          Activity and outcomes across all meetings.
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'This month', value: data.meetings_this_month },
          { label: 'Avg duration', value: formatDuration(data.avg_duration_seconds) },
          {
            label: 'Action items',
            value: `${data.action_items.completed}/${data.action_items.total}`,
          },
          { label: 'Speakers', value: data.top_speakers.length },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-lg border border-zinc-800/80 p-4">
            <p className="text-xs text-zinc-500">{kpi.label}</p>
            <p className="text-2xl font-semibold text-white mt-1 tracking-tight">
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6 mb-6">
        <div className="rounded-lg border border-zinc-800/80 p-5">
          <h2 className="text-sm font-medium text-zinc-200 mb-4">Meetings by week</h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.meetings_by_week}>
                <XAxis dataKey="week" stroke="#52525b" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#52525b" fontSize={11} allowDecimals={false} tickLine={false} axisLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                  contentStyle={{
                    backgroundColor: '#09090b',
                    border: '1px solid #27272a',
                    borderRadius: '8px',
                    color: '#fafafa',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="meetings" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-zinc-800/80 p-5">
          <h2 className="text-sm font-medium text-zinc-200 mb-4">
            Action items created vs completed
          </h2>
          <div className="h-56 flex items-center justify-center">
            {data.action_items.total === 0 ? (
              <p className="text-xs text-zinc-500">No action items yet</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={58}
                    outerRadius={84}
                    paddingAngle={3}
                    stroke="none"
                  >
                    {pieData.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#09090b',
                      border: '1px solid #27272a',
                      borderRadius: '8px',
                      color: '#fafafa',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="flex justify-center gap-6 text-xs text-zinc-400">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-indigo-500" />
              Completed ({data.action_items.completed})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-zinc-800" />
              Pending ({data.action_items.pending})
            </span>
          </div>
        </div>
      </div>

      {/* Heatmap */}
      <div className="rounded-lg border border-zinc-800/80 p-5 mb-6">
        <h2 className="text-sm font-medium text-zinc-200 mb-4">
          Active meeting days (last 90 days)
        </h2>
        <div className="grid grid-cols-[repeat(18,minmax(0,1fr))] gap-1.5">
          {data.heatmap.map((cell) => {
            const bg =
              cell.count === 0
                ? 'bg-zinc-900'
                : cell.count === 1
                ? 'bg-indigo-500/35'
                : cell.count === 2
                ? 'bg-indigo-500/65'
                : 'bg-indigo-500'
            return (
              <div
                key={cell.date}
                title={`${cell.date}: ${cell.count} meeting${cell.count !== 1 ? 's' : ''}`}
                className={`aspect-square rounded-sm ${bg}`}
              />
            )
          })}
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-lg border border-zinc-800/80 p-5">
          <h2 className="text-sm font-medium text-zinc-200 mb-4">Top speakers</h2>
          {data.top_speakers.length === 0 ? (
            <p className="text-xs text-zinc-500">No speaker data yet</p>
          ) : (
            <div className="space-y-3">
              {data.top_speakers.map((s) => {
                const pct = Math.round(
                  (s.lines / Math.max(1, data.top_speakers[0].lines)) * 100
                )
                return (
                  <div key={s.speaker}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-zinc-200">{s.speaker}</span>
                      <span className="text-zinc-500 font-mono">{s.lines}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-zinc-900 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="rounded-lg border border-zinc-800/80 p-5">
          <h2 className="text-sm font-medium text-zinc-200 mb-4">Topics</h2>
          {data.topic_words.length === 0 ? (
            <p className="text-xs text-zinc-500">
              Topics appear after meetings are summarized.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2 items-center">
              {data.topic_words.map((w) => {
                const scale = 0.75 + (w.count / maxWordCount) * 0.45
                return (
                  <span
                    key={w.word}
                    style={{ fontSize: `${scale}rem` }}
                    className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300"
                  >
                    {w.word}
                  </span>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </Layout>
  )
}
