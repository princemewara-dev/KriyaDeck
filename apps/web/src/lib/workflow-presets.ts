export type PresetCategory =
  | 'Phone Alerts'
  | 'Social & Creator'
  | 'Study & Career'
  | 'Productivity'
  | 'Finance'
  | 'Dev & Ops'
  | 'Security';

export interface WorkflowPresetNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: {
    id: string;
    type: string;
    name: string;
    category: 'trigger' | 'logic' | 'ai' | 'data' | 'browser' | 'communication';
    parameters: Record<string, any>;
  };
}

export interface WorkflowPreset {
  id: string;
  name: string;
  category: PresetCategory;
  description: string;
  complexity: 'Beginner' | 'Intermediate' | 'Advanced';
  highlight: string;
  standaloneCapable: boolean;
  defaultActive: boolean;
  samplePrompt: string;
  workflowData: {
    name: string;
    description: string;
    nodes: WorkflowPresetNode[];
    connections: { id: string; source: string; target: string }[];
  };
}

function makeChain(
  prefix: string,
  steps: Array<{
    key: string;
    type: string;
    name: string;
    category: WorkflowPresetNode['data']['category'];
    parameters: Record<string, any>;
  }>
) {
  const nodes: WorkflowPresetNode[] = steps.map((s, idx) => ({
    id: `${prefix}_${s.key}`,
    type: 'custom',
    position: { x: 80 + idx * 330, y: 160 },
    data: {
      id: `${prefix}_${s.key}`,
      type: s.type,
      name: s.name,
      category: s.category,
      parameters: s.parameters,
    },
  }));
  const connections = steps.slice(0, -1).map((s, idx) => ({
    id: `${prefix}_c${idx + 1}`,
    source: `${prefix}_${s.key}`,
    target: `${prefix}_${steps[idx + 1].key}`,
  }));
  return { nodes, connections };
}

export const WORKFLOW_CATEGORIES: Array<'All' | PresetCategory> = [
  'All',
  'Phone Alerts',
  'Social & Creator',
  'Study & Career',
  'Productivity',
  'Finance',
  'Dev & Ops',
  'Security',
];

export const WORKFLOW_PRESETS: WorkflowPreset[] = [
  {
    id: 'sms-spam-filter-alert',
    name: 'SMS Spam Filter and Alert',
    category: 'Security',
    description:
      'Watches incoming SMS notifications for fake money earning offers, lottery scams, KYC phishing, and spam links, then raises a high-priority Human Approval alert so you can Block & Report Spam in Google Messages.',
    complexity: 'Beginner',
    highlight: 'Standalone Phone',
    standaloneCapable: true,
    defaultActive: true,
    samplePrompt:
      'Analyze this SMS: "Congratulations! Earn Rs 5000 daily from home, click link to complete KYC". Return spam risk (0-10), category, and 1 action reminder.',
    workflowData: {
      name: 'SMS Spam Filter and Alert',
      description: '4-node connected pipeline to flag fake earning & phishing SMS alerts',
      ...makeChain('smsspam', [
        { key: 'trig', type: 'trigger.webhook', name: 'SMS Notifications Trigger', category: 'trigger', parameters: { source: 'google_messages_notifications' } },
        { key: 'ai', type: 'ai.router', name: 'Spam and Scam AI Router', category: 'ai', parameters: { provider: 'groq', model: 'llama-3.3-70b-versatile', prompt: 'Classify incoming SMS as SAFE or SPAM (fake money earning, lottery, KYC phishing, scam links).' } },
        { key: 'cond', type: 'logic.if', name: 'Is Fake Money or Spam', category: 'logic', parameters: { value1: 'message_text', operator: 'contains', value2: 'earn money,lottery,kyc,winner,spam' } },
        { key: 'alert', type: 'logic.approval', name: 'Alert Block and Report Spam', category: 'logic', parameters: { requiresApproval: true, note: 'Android 10-16 restricts silent SMS blocking to Google Messages; tap notification to Block & Report Spam.' } },
      ]),
    },
  },
  {
    id: 'morning-priority-digest',
    name: 'Morning Priority Digest',
    category: 'Phone Alerts',
    description:
      'Every morning at 8 AM, collects unread Gmail, WhatsApp & Instagram alerts, summarizes the Top 3 urgent items using free Groq/OpenRouter/Gemini AI, and posts one clean phone alert.',
    complexity: 'Beginner',
    highlight: 'Standalone Phone',
    standaloneCapable: true,
    defaultActive: true,
    samplePrompt:
      'Create a concise morning priority digest of 3 bullet points from urgent emails, college notices, and important WhatsApp messages.',
    workflowData: {
      name: 'Morning Priority Digest',
      description: 'Daily 8 AM Top 3 urgent summary sent as one clean phone notification',
      ...makeChain('digest', [
        { key: 'cron', type: 'trigger.schedule', name: 'Daily 8:00 AM', category: 'trigger', parameters: { cron: '0 8 * * *' } },
        { key: 'filter', type: 'logic.code', name: 'Keep Urgent & Work', category: 'logic', parameters: { code: 'return items.filter(m => ["URGENT","WORK","IMPORTANT"].includes(m.category));' } },
        { key: 'ai', type: 'ai.llm', name: 'Summarize Top 3 (Groq)', category: 'ai', parameters: { provider: 'groq', model: 'llama-3.3-70b-versatile', prompt: 'Summarize into 3 crisp priority bullets with next action.' } },
        { key: 'alert', type: 'comm.slack', name: 'Direct Phone Alert', category: 'communication', parameters: { channel: 'on_device_notification' } },
      ]),
    },
  },
  {
    id: 'security-otp-login-watch',
    name: 'Bank, OTP & Login Security Watch',
    category: 'Security',
    description:
      'Watches for suspicious sign-in alerts, new device logins, password resets, and high-value debit notifications, pushing immediate high-priority phone alerts while ignoring promos.',
    complexity: 'Beginner',
    highlight: 'Standalone Phone',
    standaloneCapable: true,
    defaultActive: true,
    samplePrompt:
      'Classify a simulated login alert email and output urgency level, risk summary, and 2 immediate safety steps.',
    workflowData: {
      name: 'Bank, OTP & Login Security Watch',
      description: 'Instant alert for new login, account protection, and suspicious debit events',
      ...makeChain('sec', [
        { key: 'trig', type: 'trigger.email', name: 'Watch Security Alerts', category: 'trigger', parameters: { source: 'notifications', keywords: 'new login,suspicious,otp,debited,reset password' } },
        { key: 'filter', type: 'logic.if', name: 'Exclude Promo Spam', category: 'logic', parameters: { value1: '{{$json.category}}', operator: 'equals', value2: 'URGENT' } },
        { key: 'alert', type: 'comm.slack', name: 'Instant High Alert', category: 'communication', parameters: { channel: 'on_device_urgent' } },
      ]),
    },
  },
  {
    id: 'college-exam-notice-catcher',
    name: 'College Exam & Timetable Catcher',
    category: 'Study & Career',
    description:
      'Automatically captures notices containing exam, weekly test, seating plan, proctor code, lab manual, absent, or timetable keywords and flags them as WORK.',
    complexity: 'Beginner',
    highlight: 'Standalone Phone',
    standaloneCapable: true,
    defaultActive: true,
    samplePrompt:
      'Summarize a college exam timetable notice into date, subject, room/seating note, and one preparation checklist item.',
    workflowData: {
      name: 'College Exam & Timetable Catcher',
      description: 'Never miss exam dates, proctor codes, seating plans, or lab submissions',
      ...makeChain('exam', [
        { key: 'trig', type: 'trigger.email', name: 'College Mail & WhatsApp', category: 'trigger', parameters: { source: 'gmail,whatsapp', keywords: 'exam,weekly test,seating plan,timetable,proctor code,lab manual' } },
        { key: 'extract', type: 'ai.llm', name: 'Extract Dates & Action', category: 'ai', parameters: { provider: 'groq', model: 'llama-3.3-70b-versatile', prompt: 'Extract exam/submission date, subject, room/code, and action required.' } },
        { key: 'alert', type: 'comm.slack', name: 'Pin Study Alert', category: 'communication', parameters: { channel: 'on_device_notification' } },
      ]),
    },
  },
  {
    id: 'job-internship-tracker',
    name: 'Job Offer & Placement Tracker (Cyber + Fresher Fit)',
    category: 'Study & Career',
    description:
      'Checks whether each company matches Cybersecurity / InfoSec / SOC / AppSec (or related tech), verifies basic legitimacy red flags (fake fees/bonds), evaluates beginner/fresher eligibility (0–1 yr / internship), gives a 0–10 Fit Score + Verdict (Apply / Maybe / Skip), and drafts a concise reply for approval.',
    complexity: 'Intermediate',
    highlight: 'Cyber + Fresher AI',
    standaloneCapable: true,
    defaultActive: true,
    samplePrompt:
      'Evaluate this job/placement notice for a beginner aiming at Cybersecurity: (1) Domain match (Cyber/InfoSec/SOC/Tech vs unrelated), (2) Company credibility & scam/paid-training red flags, (3) Fresher/internship eligibility (0-1 yr), (4) Fit Score out of 10 + Apply/Maybe/Skip verdict, and (5) 4-line polite reply draft.',
    workflowData: {
      name: 'Job Offer & Placement Tracker (Cyber + Fresher Fit)',
      description: 'Score companies for Cybersecurity domain match, legitimacy, and beginner/fresher hiring fit',
      ...makeChain('job', [
        { key: 'trig', type: 'trigger.email', name: 'HR & Placement Watch', category: 'trigger', parameters: { keywords: 'interview,job offer,offer letter,placement,shortlisted,assessment,cyber,cybersecurity,infosec,soc,security analyst,internship,fresher,trainee' } },
        { key: 'research', type: 'ai.llm', name: 'Cyber Fit & Company Check', category: 'ai', parameters: { provider: 'groq', model: 'llama-3.3-70b-versatile', prompt: 'Check: 1) Is it relevant to Cybersecurity/InfoSec/SOC/AppSec/Tech? 2) Company reputation & scam red flags (upfront fee, fake stipend, vague role). 3) Does it hire beginners/freshers (0-1 yr/internship)? Output Fit Score (0-10) and Verdict: Apply / Maybe / Skip.' } },
        { key: 'filter', type: 'logic.if', name: 'Fit Score >= 6?', category: 'logic', parameters: { value1: '{{$json.fitScore}}', operator: 'greater_than', value2: '5' } },
        { key: 'ai', type: 'ai.llm', name: 'Draft Reply & Checklist', category: 'ai', parameters: { provider: 'groq', model: 'llama-3.3-70b-versatile', prompt: 'Summarize role, required beginner skills, application deadline, 2 quick prep tips, and draft a crisp 4-line reply.' } },
        { key: 'gate', type: 'logic.approval', name: 'Review Before Sending', category: 'logic', parameters: { requiresApproval: true } },
        { key: 'alert', type: 'comm.slack', name: 'Notify Fit Report on Phone', category: 'communication', parameters: { channel: 'on_device_notification' } },
      ]),
    },
  },
  {
    id: 'whatsapp-important-digest',
    name: 'WhatsApp Priority Message Recap',
    category: 'Phone Alerts',
    description:
      'Skips "Checking for new messages" noise and groups, filters key WhatsApp senders/keywords, and builds a short evening summary with suggested quick replies.',
    complexity: 'Beginner',
    highlight: 'Standalone Phone',
    standaloneCapable: true,
    defaultActive: true,
    samplePrompt:
      'Summarize 3 sample WhatsApp messages (urgent family errand, group project deadline, casual hi) and suggest 1-line replies for the important ones.',
    workflowData: {
      name: 'WhatsApp Priority Message Recap',
      description: 'Turn busy WhatsApp notifications into a calm, actionable summary',
      ...makeChain('wa', [
        { key: 'trig', type: 'trigger.email', name: 'WhatsApp Notification Feed', category: 'trigger', parameters: { source: 'whatsapp', skipNoise: true } },
        { key: 'filter', type: 'logic.code', name: 'Rank Important Chats', category: 'logic', parameters: { code: 'return items.filter(m => m.category !== "NORMAL");' } },
        { key: 'ai', type: 'ai.llm', name: 'Draft Quick Replies', category: 'ai', parameters: { provider: 'groq', model: 'llama-3.3-70b-versatile', prompt: 'Group by sender and propose crisp 1-line replies.' } },
        { key: 'alert', type: 'comm.slack', name: 'Deliver Recap Alert', category: 'communication', parameters: { channel: 'on_device_notification' } },
      ]),
    },
  },
  {
    id: 'instagram-dm-priority',
    name: 'Instagram DM & Collab Alert Filter',
    category: 'Social & Creator',
    description:
      'Highlights real Instagram DMs, collaboration inquiries, and important mentions while filtering spam and likes noise straight through Android Notification Access.',
    complexity: 'Beginner',
    highlight: 'Standalone Phone',
    standaloneCapable: true,
    defaultActive: true,
    samplePrompt:
      'Classify an Instagram DM asking about collaborating on an Android app reel and draft a friendly, concise reply.',
    workflowData: {
      name: 'Instagram DM & Collab Alert Filter',
      description: 'Catch real DMs and collaboration leads without doom-scrolling',
      ...makeChain('igdm', [
        { key: 'trig', type: 'trigger.email', name: 'Instagram Alert Stream', category: 'trigger', parameters: { source: 'instagram', keywords: 'dm,sent a message,collab,project,mentioned' } },
        { key: 'filter', type: 'logic.code', name: 'Drop Likes/Spam Noise', category: 'logic', parameters: { code: 'return items.filter(m => !/liked your|started following/i.test(m.message));' } },
        { key: 'ai', type: 'ai.llm', name: 'Tag Intent & Draft Reply', category: 'ai', parameters: { provider: 'groq', model: 'llama-3.3-70b-versatile', prompt: 'Tag as Collab / Friend / Spam and suggest a brief reply.' } },
        { key: 'alert', type: 'comm.slack', name: 'Phone Priority Alert', category: 'communication', parameters: { channel: 'on_device_notification' } },
      ]),
    },
  },
  {
    id: 'instagram-story-reel-planner',
    name: 'Instagram Story & Reel Draft Planner',
    category: 'Social & Creator',
    description:
      'Generates weekly Instagram Story frames, Reel hooks, captions, and hashtag sets from your app updates. Pauses at a Human Approval Gate (personal accounts cannot auto-post stories without Meta Business OAuth).',
    complexity: 'Beginner',
    highlight: 'Draft + Approval',
    standaloneCapable: true,
    defaultActive: false,
    samplePrompt:
      'Write a 3-slide Instagram Story plan + 1 short Reel hook & 5 hashtags showcasing a newly built Android automation app.',
    workflowData: {
      name: 'Instagram Story & Reel Draft Planner',
      description: 'AI Story/Reel hooks, captions & hashtags ready for 1-tap manual review',
      ...makeChain('igpost', [
        { key: 'cron', type: 'trigger.schedule', name: 'Every Tue & Fri 6 PM', category: 'trigger', parameters: { cron: '0 18 * * 2,5' } },
        { key: 'ai', type: 'ai.llm', name: 'Draft Story & Reel Script', category: 'ai', parameters: { provider: 'groq', model: 'llama-3.3-70b-versatile', prompt: 'Create 3 crisp Story slides, 1 Reel hook, caption, and 5 niche hashtags.' } },
        { key: 'gate', type: 'logic.approval', name: 'Approve Before Posting', category: 'logic', parameters: { requiresApproval: true, note: 'Instagram Story publishing needs official Meta Business OAuth or manual upload' } },
        { key: 'alert', type: 'comm.slack', name: 'Send Draft to Phone', category: 'communication', parameters: { channel: 'on_device_notification' } },
      ]),
    },
  },
  {
    id: 'instagram-comment-reply-helper',
    name: 'Instagram Comment Reply Assistant',
    category: 'Social & Creator',
    description:
      'Turns incoming Instagram comment questions into helpful, non-spammy reply drafts ready for manual approval.',
    complexity: 'Beginner',
    highlight: 'Draft + Approval',
    standaloneCapable: true,
    defaultActive: false,
    samplePrompt:
      'Draft 3 short, friendly replies to Instagram comments asking "Link?" / "Source code?" / "How did you build this?".',
    workflowData: {
      name: 'Instagram Comment Reply Assistant',
      description: 'Quick AI reply drafts for viewer questions on Reels and posts',
      ...makeChain('igcmt', [
        { key: 'trig', type: 'trigger.email', name: 'Comment Notification', category: 'trigger', parameters: { source: 'instagram', keywords: 'commented,replied' } },
        { key: 'ai', type: 'ai.llm', name: 'Draft Friendly Replies', category: 'ai', parameters: { provider: 'groq', model: 'llama-3.3-70b-versatile', prompt: 'Write a 1-sentence natural reply matching the comment tone.' } },
        { key: 'gate', type: 'logic.approval', name: 'Human Review Gate', category: 'logic', parameters: { requiresApproval: true } },
      ]),
    },
  },
  {
    id: 'linkedin-profile-maintenance',
    name: 'LinkedIn Profile & Post Maintenance',
    category: 'Social & Creator',
    description:
      'Weekly scheduled workflow that drafts LinkedIn posts & headline polish from your shipped milestones, pausing at a Human Approval Gate before any official API publish.',
    complexity: 'Beginner',
    highlight: 'HITL Safe',
    standaloneCapable: true,
    defaultActive: false,
    samplePrompt:
      'Draft 1 authentic LinkedIn post (max 120 words) about testing and fixing an Android app ecosystem + 1 clean headline update.',
    workflowData: {
      name: 'LinkedIn Profile & Post Maintenance',
      description: 'Draft weekly LinkedIn posts and profile updates with human approval',
      ...makeChain('li', [
        { key: 'cron', type: 'trigger.schedule', name: 'Weekly Monday 9 AM', category: 'trigger', parameters: { cron: '0 9 * * 1' } },
        { key: 'ai', type: 'ai.llm', name: 'Draft Post & Headline', category: 'ai', parameters: { provider: 'groq', model: 'llama-3.3-70b-versatile', prompt: 'Draft 1 concise LinkedIn post from shipped milestone + 1 headline option.' } },
        { key: 'gate', type: 'logic.approval', name: 'Human Approval Gate', category: 'logic', parameters: { requiresApproval: true } },
        { key: 'api', type: 'data.http', name: 'LinkedIn UGC API', category: 'data', parameters: { method: 'POST', url: 'https://api.linkedin.com/v2/ugcPosts' } },
      ]),
    },
  },
  {
    id: 'daily-upi-expense-recap',
    name: 'Daily Expense & UPI Spend Recap',
    category: 'Finance',
    description:
      'Collects transactional debit/credit alerts (skipping promo F&O spam), totals daily spend, and alerts you every night at 9:30 PM.',
    complexity: 'Beginner',
    highlight: 'Standalone Phone',
    standaloneCapable: true,
    defaultActive: true,
    samplePrompt:
      'Parse 3 sample UPI alerts (₹120 food, ₹450 travel, ₹2500 freelance credit) into total spent, total received, and net balance change.',
    workflowData: {
      name: 'Daily Expense & UPI Spend Recap',
      description: 'Clean nightly summary of debits, credits, and net spend',
      ...makeChain('upi', [
        { key: 'cron', type: 'trigger.schedule', name: 'Nightly 9:30 PM', category: 'trigger', parameters: { cron: '30 21 * * *' } },
        { key: 'filter', type: 'logic.code', name: 'Match Txn Alerts Only', category: 'logic', parameters: { code: 'return items.filter(m => /debited|credited|upi|paid rs|inr/i.test(m.message) && !/f&o|brokerage|offer/i.test(m.message));' } },
        { key: 'ai', type: 'ai.llm', name: 'Calculate Spend Totals', category: 'ai', parameters: { provider: 'groq', model: 'llama-3.3-70b-versatile', prompt: 'List Spent, Received, Net, and top category in 4 short lines.' } },
        { key: 'alert', type: 'comm.slack', name: 'Nightly Spend Alert', category: 'communication', parameters: { channel: 'on_device_notification' } },
      ]),
    },
  },
  {
    id: 'gmail-zero-inbox-triage',
    name: 'Gmail Smart Inbox Triage',
    category: 'Productivity',
    description:
      'Classifies incoming emails into Reply Now, Read Later, or Promo Noise, generating polite reply drafts for urgent items.',
    complexity: 'Intermediate',
    highlight: 'AI Triage',
    standaloneCapable: true,
    defaultActive: false,
    samplePrompt:
      'Classify 3 sample emails (professor deadline, newsletter promo, client quote request) into Reply Now / Read Later / Skip.',
    workflowData: {
      name: 'Gmail Smart Inbox Triage',
      description: 'Auto-sort unread emails and draft concise replies for urgent threads',
      ...makeChain('gmail', [
        { key: 'in', type: 'trigger.email', name: 'Gmail Unread Feed', category: 'trigger', parameters: { label: 'INBOX', unreadOnly: true } },
        { key: 'ai', type: 'ai.llm', name: 'Classify & Draft Reply', category: 'ai', parameters: { provider: 'groq', model: 'llama-3.3-70b-versatile', prompt: 'Sort into Reply Now / Read Later / Archive and draft replies for Reply Now.' } },
        { key: 'draft', type: 'comm.gmail', name: 'Save Reply Draft', category: 'communication', parameters: { action: 'create_draft' } },
        { key: 'alert', type: 'comm.slack', name: 'Notify Phone', category: 'communication', parameters: { channel: 'on_device_notification' } },
      ]),
    },
  },
  {
    id: 'meeting-notes-action-items',
    name: 'Notes → Action Items & Deadlines',
    category: 'Productivity',
    description:
      'Paste rough voice/meeting notes and turn them into a crisp checklist with owner, deadline, and priority order.',
    complexity: 'Beginner',
    highlight: '1-Tap AI Tool',
    standaloneCapable: true,
    defaultActive: false,
    samplePrompt:
      'Convert rough notes into a clean checklist with Action Item, Owner, and Deadline: "Fix CallShield icon, test busy mode on Jio SIM, push APK Friday".',
    workflowData: {
      name: 'Notes → Action Items & Deadlines',
      description: 'Turn messy thoughts or call notes into structured checklists',
      ...makeChain('notes', [
        { key: 'trig', type: 'trigger.webhook', name: 'Input Notes Text', category: 'trigger', parameters: { method: 'POST' } },
        { key: 'ai', type: 'ai.llm', name: 'Extract Tasks & Due Dates', category: 'ai', parameters: { provider: 'groq', model: 'llama-3.3-70b-versatile', prompt: 'Return prioritized bullet checklist with owner and due date.' } },
        { key: 'alert', type: 'comm.slack', name: 'Send Summary Alert', category: 'communication', parameters: { channel: 'on_device_notification' } },
      ]),
    },
  },
  {
    id: 'study-flashcard-generator',
    name: 'Study Flashcard & Quiz Generator',
    category: 'Study & Career',
    description:
      'Paste any syllabus topic or chapter notes to generate 5 rapid-fire exam flashcards and 2 likely viva questions via free AI.',
    complexity: 'Beginner',
    highlight: 'Study AI',
    standaloneCapable: true,
    defaultActive: false,
    samplePrompt:
      'Create 5 crisp Q&A exam flashcards on Android CallScreeningService and Activity lifecycle.',
    workflowData: {
      name: 'Study Flashcard & Quiz Generator',
      description: 'Generate exam flashcards and quick quiz questions from any topic',
      ...makeChain('study', [
        { key: 'trig', type: 'trigger.webhook', name: 'Paste Topic / Notes', category: 'trigger', parameters: { method: 'POST' } },
        { key: 'ai', type: 'ai.llm', name: 'Build 5 Q&A Flashcards', category: 'ai', parameters: { provider: 'groq', model: 'llama-3.3-70b-versatile', prompt: 'Generate 5 short exam Q&A flashcards + 2 likely viva questions.' } },
        { key: 'out', type: 'comm.slack', name: 'Deliver Study Sheet', category: 'communication', parameters: { channel: 'on_device_notification' } },
      ]),
    },
  },
  {
    id: 'focus-mode-quiet-digest',
    name: 'Focus Mode Quiet-Hours Digest',
    category: 'Phone Alerts',
    description:
      'Holds non-urgent notifications during deep study/coding hours and delivers one tidy catch-up digest at 7 PM.',
    complexity: 'Beginner',
    highlight: 'Standalone Phone',
    standaloneCapable: true,
    defaultActive: false,
    samplePrompt:
      'Produce a calm 7 PM catch-up digest grouping muted messages into Important, Follow Up Tomorrow, and Ignored.',
    workflowData: {
      name: 'Focus Mode Quiet-Hours Digest',
      description: 'Batch non-urgent pings into one calm evening summary',
      ...makeChain('focus', [
        { key: 'cron', type: 'trigger.schedule', name: 'Daily 7:00 PM Recap', category: 'trigger', parameters: { cron: '0 19 * * *' } },
        { key: 'filter', type: 'logic.code', name: 'Skip Urgent (Already Sent)', category: 'logic', parameters: { code: 'return items.filter(m => m.category === "IMPORTANT" || m.category === "WORK");' } },
        { key: 'ai', type: 'ai.llm', name: 'Group Evening Recap', category: 'ai', parameters: { provider: 'groq', model: 'llama-3.3-70b-versatile', prompt: 'Create a calm 4-line recap of what arrived during focus mode.' } },
        { key: 'alert', type: 'comm.slack', name: 'Evening Recap Alert', category: 'communication', parameters: { channel: 'on_device_notification' } },
      ]),
    },
  },
  {
    id: 'friday-weekly-review',
    name: 'Friday Weekly Review & Next Goals',
    category: 'Productivity',
    description:
      'Every Friday at 6 PM, reviews saved important events, completed tasks, and asks AI to propose your Top 3 focus goals for next week.',
    complexity: 'Beginner',
    highlight: 'Weekly Reset',
    standaloneCapable: true,
    defaultActive: true,
    samplePrompt:
      'Generate a crisp Friday weekly review template: 3 Wins, 1 Blocker, and Top 3 Priorities for next week.',
    workflowData: {
      name: 'Friday Weekly Review & Next Goals',
      description: 'Weekly Friday reset summary of your wins, tasks, and next goals',
      ...makeChain('fri', [
        { key: 'cron', type: 'trigger.schedule', name: 'Fridays 6:00 PM', category: 'trigger', parameters: { cron: '0 18 * * 5' } },
        { key: 'ai', type: 'ai.llm', name: 'Build Weekly Review', category: 'ai', parameters: { provider: 'groq', model: 'llama-3.3-70b-versatile', prompt: 'Summarize wins, unresolved items, and Top 3 goals for next week.' } },
        { key: 'alert', type: 'comm.slack', name: 'Weekly Review Alert', category: 'communication', parameters: { channel: 'on_device_notification' } },
      ]),
    },
  },
  {
    id: 'github-pr-release-watcher',
    name: 'GitHub PR & Release Update Watcher',
    category: 'Dev & Ops',
    description:
      'Receives GitHub webhook payloads, flags risky file changes or failing checks, and sends a crisp 3-line changelog summary.',
    complexity: 'Intermediate',
    highlight: 'Webhook + AI',
    standaloneCapable: false,
    defaultActive: false,
    samplePrompt:
      'Summarize a pull request that fixed CallScreeningService timing and updated the launcher icon into a crisp 3-line release note.',
    workflowData: {
      name: 'GitHub PR & Release Update Watcher',
      description: 'Auto-summarize incoming GitHub PRs and release tags',
      ...makeChain('gh', [
        { key: 'hook', type: 'trigger.webhook', name: 'GitHub Webhook', category: 'trigger', parameters: { method: 'POST', path: '/github-pr' } },
        { key: 'ai', type: 'ai.llm', name: 'Changelog Summary', category: 'ai', parameters: { provider: 'groq', model: 'llama-3.3-70b-versatile', prompt: 'Summarize diff intent, risk level, and test reminder in 3 lines.' } },
        { key: 'alert', type: 'comm.slack', name: 'Notify Dev Channel', category: 'communication', parameters: { channel: 'on_device_notification' } },
      ]),
    },
  },
  {
    id: 'website-uptime-price-monitor',
    name: 'Website Uptime & Price Drop Monitor',
    category: 'Dev & Ops',
    description:
      'Checks your portfolio/app API or product URL every 6 hours, compares status/price threshold, and sends an alert when action is needed.',
    complexity: 'Advanced',
    highlight: 'Playwright / HTTP',
    standaloneCapable: false,
    defaultActive: false,
    samplePrompt:
      'Write a concise uptime alert message explaining HTTP 503 downtime on princemewara.com and 3 quick checks to run first.',
    workflowData: {
      name: 'Website Uptime & Price Drop Monitor',
      description: 'Detect site downtime or price drops automatically',
      ...makeChain('web', [
        { key: 'cron', type: 'trigger.schedule', name: 'Every 6 Hours', category: 'trigger', parameters: { cron: '0 */6 * * *' } },
        { key: 'req', type: 'data.http', name: 'Check Target URL', category: 'data', parameters: { method: 'GET', url: 'https://princemewara.com' } },
        { key: 'cond', type: 'logic.if', name: 'Status != 200 or Drop', category: 'logic', parameters: { value1: '{{$json.status}}', operator: 'not_equals', value2: '200' } },
        { key: 'alert', type: 'comm.slack', name: 'Alert Phone / Team', category: 'communication', parameters: { channel: 'on_device_urgent' } },
      ]),
    },
  },
  {
    id: 'local-file-log-digest',
    name: 'Local Log Aggregator & Error Summary',
    category: 'Dev & Ops',
    description:
      'Reads sandboxed app logs on PC/backend, summarizes recurring warnings/errors cleanly, and writes a Markdown digest report.',
    complexity: 'Intermediate',
    highlight: 'PC / Backend',
    standaloneCapable: false,
    defaultActive: false,
    samplePrompt:
      'Summarize 3 sample Android logcat warnings (ClassMapper, CallScreening timeout, Firebase indexOn) into root cause + fix priority.',
    workflowData: {
      name: 'Local Log Aggregator & Error Summary',
      description: 'Nightly error log digest saved to reports/daily_digest.md',
      ...makeChain('logs', [
        { key: 'cron', type: 'trigger.schedule', name: 'Daily at Midnight', category: 'trigger', parameters: { cron: '0 0 * * *' } },
        { key: 'read', type: 'data.fs', name: 'Read Error Logs', category: 'data', parameters: { action: 'read', filePath: 'logs/app.log' } },
        { key: 'ai', type: 'ai.llm', name: 'Summarize Errors', category: 'ai', parameters: { provider: 'groq', model: 'llama-3.3-70b-versatile', prompt: 'Group repeated stack traces and rank top 3 fixes.' } },
        { key: 'save', type: 'data.fs', name: 'Save Digest Report', category: 'data', parameters: { action: 'write', filePath: 'reports/daily_digest.md' } },
      ]),
    },
  },
];

export const LOCAL_WORKFLOWS_KEY = 'autopilot_local_workflows';
export const PRESET_SEED_VERSION_KEY = 'autopilot_seeded_presets_v2';

export function buildSeededLocalWorkflows() {
  const now = new Date().toISOString();
  return WORKFLOW_PRESETS.map((preset) => ({
    id: `local_${preset.id}`,
    name: preset.name,
    description: preset.description,
    category: preset.category,
    highlight: preset.highlight,
    standaloneCapable: preset.standaloneCapable,
    samplePrompt: preset.samplePrompt,
    active: preset.defaultActive,
    version: 1,
    updatedAt: now,
    isLocal: true,
    nodes: preset.workflowData.nodes,
    edges: preset.workflowData.connections.map((c) => ({
      id: c.id,
      source: c.source,
      target: c.target,
      animated: true,
      style: { stroke: '#0d9488', strokeWidth: 2 },
    })),
    _count: { executions: 0 },
  }));
}
