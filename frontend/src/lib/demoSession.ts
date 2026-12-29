import type { Session } from './api'

export const DEMO_SESSION_ID = 'demo'

export const DEMO_SESSION: Session = {
  id: DEMO_SESSION_ID,
  title: 'Q4 Product Roadmap Sync',
  created_at: new Date().toISOString(),
  duration_seconds: 1920,
  status: 'done',
  summary: `### Overview
The team aligned on shipping the new MeetingIQ dashboard by the end of the month and keeping v1 focused on reliability and fast transcription.

### Key Outcomes
- **Scope locked**: Live browser recording, video uploads, and full-text search are in scope for launch.
- **Database**: Confirmed PostgreSQL with Alembic migrations and full-text indexing for search.
- **Follow-ups**: Automated email summaries via Resend will ship right after core QA finishes.`,
  tags: ['product', 'engineering', 'roadmap'],
  speakers: {
    'Speaker 1': 'Alice Chen',
    'Speaker 2': 'Priya Nair',
    'Speaker 3': 'Marcus Cole',
  },
  action_item_count: 4,
  completed_action_item_count: 1,
  decision_count: 3,
  open_question_count: 2,
  speaker_count: 3,
  transcript: [
    {
      speaker: 'Speaker 1',
      start: 8,
      text: "Thanks everyone for joining. Let's lock the Q4 dashboard launch date and assign the last few engineering tasks.",
    },
    {
      speaker: 'Speaker 2',
      start: 24,
      text: "The PostgreSQL full-text search migration is tested locally. I'll have the indexing and analytics endpoints deployed by Friday.",
    },
    {
      speaker: 'Speaker 3',
      start: 47,
      text: "Great. I wrapped up the browser MediaRecorder waveform and tested live 10-second chunking in Chrome and Safari.",
    },
    {
      speaker: 'Speaker 1',
      start: 71,
      text: "Let's decide on email summaries now. Should Resend HTML emails be enabled for v1 or behind a feature flag?",
    },
    {
      speaker: 'Speaker 3',
      start: 92,
      text: "If we have RESEND_API_KEY configured on Render, let's enable it cleanly for v1 and keep a clear message if the key is missing.",
    },
    {
      speaker: 'Speaker 2',
      start: 115,
      text: "Agreed. Who is updating the onboarding docs and running the end-to-end QA checklist before release?",
    },
  ],
  action_items: [
    {
      id: 'demo-a1',
      person: 'Speaker 2',
      task: 'Deploy PostgreSQL full-text search index and analytics endpoints',
      deadline: 'Friday',
      quote: "I'll have the indexing and analytics endpoints deployed by Friday.",
      completed: false,
    },
    {
      id: 'demo-a2',
      person: 'Speaker 3',
      task: 'Run cross-browser QA for live recording in Chrome, Firefox, and Safari',
      deadline: 'Thursday',
      quote: 'I wrapped up the browser MediaRecorder waveform and tested live 10-second chunking.',
      completed: true,
    },
    {
      id: 'demo-a3',
      person: 'Speaker 1',
      task: 'Update launch checklist and assign owner for onboarding docs',
      deadline: 'Monday',
      quote: 'Who is updating the onboarding docs and running the end-to-end QA checklist?',
      completed: false,
    },
    {
      id: 'demo-a4',
      person: 'Speaker 3',
      task: 'Configure RESEND_API_KEY environment variable on Render',
      deadline: 'Friday',
      quote: 'If we have RESEND_API_KEY configured on Render, let us enable it cleanly.',
      completed: false,
    },
  ],
  decisions: [
    {
      id: 'demo-d1',
      decision_text: 'Launch the redesigned MeetingIQ dashboard by end of month',
      made_by: 'Speaker 1',
      quote: "Let's lock the Q4 dashboard launch date.",
    },
    {
      id: 'demo-d2',
      decision_text: 'Use PostgreSQL full-text search with Alembic migrations',
      made_by: 'Speaker 2',
      quote: 'The PostgreSQL full-text search migration is tested locally.',
    },
    {
      id: 'demo-d3',
      decision_text: 'Include Resend email summaries in v1 with graceful missing-key handling',
      made_by: 'Speaker 3',
      quote: 'Enable it cleanly for v1 and keep a clear message if the key is missing.',
    },
  ],
  open_questions: [
    {
      id: 'demo-q1',
      question_text: 'Who is owning the onboarding documentation before launch?',
      raised_by: 'Speaker 2',
      resolved: false,
    },
    {
      id: 'demo-q2',
      question_text: 'Should we support custom webhook integrations in v1.1?',
      raised_by: 'Speaker 1',
      resolved: false,
    },
  ],
  chat_messages: [
    {
      id: 'demo-c1',
      role: 'user',
      content: 'What were the key decisions?',
      created_at: new Date().toISOString(),
    },
    {
      id: 'demo-c2',
      role: 'assistant',
      content:
        'The team made three key decisions: launch the redesigned dashboard by end of month, use PostgreSQL full-text search, and include Resend email summaries in v1 with graceful fallback when the API key is missing.',
      created_at: new Date().toISOString(),
    },
  ],
}
