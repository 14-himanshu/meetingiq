import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Plus, Mic, Upload, Trash2, CheckSquare, Circle, HelpCircle, LogOut } from 'lucide-react'
import { Button } from '../components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog'
import { Skeleton } from '../components/ui/skeleton'
import { useAuth } from '../contexts/AuthContext'
import { getSessions, createSession, deleteSession } from '../lib/api'

function formatDuration(created: string): string {
  return new Date(created).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export default function Dashboard() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user, signOut } = useAuth()
  const [showModal, setShowModal] = useState(false)

  const { data: sessions, isLoading } = useQuery({
    queryKey: ['sessions'],
    queryFn: getSessions,
  })

  const createMutation = useMutation({
    mutationFn: (title: string) => createSession(title),
    onSuccess: (session) => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] })
      navigate(`/session/${session.id}`)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteSession,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sessions'] }),
  })

  const handleStart = (type: 'live' | 'upload') => {
    setShowModal(false)
    createMutation.mutate(type === 'live' ? 'Live Meeting' : 'Uploaded Recording')
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">MeetingIQ</h1>
          <p className="text-xs text-muted-foreground">AI Meeting Intelligence</p>
        </div>
        <div className="flex items-center gap-3">
          <Button onClick={() => setShowModal(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            New Meeting
          </Button>
          {user && (
            <div className="flex items-center gap-2 pl-3 border-l">
              {user.user_metadata?.avatar_url ? (
                <img
                  src={user.user_metadata.avatar_url}
                  alt={user.email || 'User'}
                  className="h-8 w-8 rounded-full object-cover"
                />
              ) : (
                <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold">
                  {(user.email || 'U')[0].toUpperCase()}
                </div>
              )}
              <span className="hidden sm:inline text-xs text-muted-foreground max-w-[160px] truncate">
                {user.email}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={signOut}
                className="gap-1.5"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </Button>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8">
        {isLoading && (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-24 w-full rounded-lg" />
            ))}
          </div>
        )}

        {!isLoading && sessions?.length === 0 && (
          <div className="text-center py-24">
            <div className="text-4xl mb-4">🎙️</div>
            <h2 className="text-lg font-semibold mb-2">No meetings yet</h2>
            <p className="text-muted-foreground mb-6">
              Start your first meeting to see AI-powered insights
            </p>
            <Button onClick={() => setShowModal(true)}>Start your first one</Button>
          </div>
        )}

        <div className="space-y-3">
          {sessions?.map((session, i) => (
            <motion.div
              key={session.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              whileHover={{ y: -1 }}
              className="border rounded-lg p-4 cursor-pointer hover:shadow-sm transition-shadow bg-card"
              onClick={() => navigate(`/session/${session.id}`)}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <h3 className="font-medium truncate">
                    {session.title || 'Untitled Meeting'}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {formatDuration(session.created_at)}
                  </p>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    if (confirm('Delete this session?'))
                      deleteMutation.mutate(session.id)
                  }}
                  className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors ml-2"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="flex gap-3 mt-3">
                {session.action_items?.length > 0 && (
                  <span className="flex items-center gap-1 text-xs text-blue-600">
                    <CheckSquare className="h-3 w-3" />
                    {session.action_items.length} action
                    {session.action_items.length !== 1 ? 's' : ''}
                  </span>
                )}
                {session.decisions?.length > 0 && (
                  <span className="flex items-center gap-1 text-xs text-green-600">
                    <Circle className="h-3 w-3" />
                    {session.decisions.length} decision
                    {session.decisions.length !== 1 ? 's' : ''}
                  </span>
                )}
                {session.open_questions?.filter((q) => !q.resolved).length > 0 && (
                  <span className="flex items-center gap-1 text-xs text-amber-600">
                    <HelpCircle className="h-3 w-3" />
                    {session.open_questions.filter((q) => !q.resolved).length}{' '}
                    question
                    {session.open_questions.filter((q) => !q.resolved).length !== 1
                      ? 's'
                      : ''}
                  </span>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      </main>

      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>New Meeting</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3 mt-2">
            <button
              onClick={() => handleStart('live')}
              className="flex flex-col items-center gap-3 p-6 border rounded-lg hover:border-primary hover:bg-primary/5 transition-colors"
            >
              <Mic className="h-8 w-8 text-primary" />
              <div className="text-center">
                <p className="font-medium text-sm">Live Meeting</p>
                <p className="text-xs text-muted-foreground">Use microphone</p>
              </div>
            </button>
            <button
              onClick={() => handleStart('upload')}
              className="flex flex-col items-center gap-3 p-6 border rounded-lg hover:border-primary hover:bg-primary/5 transition-colors"
            >
              <Upload className="h-8 w-8 text-primary" />
              <div className="text-center">
                <p className="font-medium text-sm">Upload Recording</p>
                <p className="text-xs text-muted-foreground">.mp3, .mp4, .wav</p>
              </div>
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
