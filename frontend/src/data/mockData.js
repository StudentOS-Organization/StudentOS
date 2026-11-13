/**
 * TEMPORARY UI-ONLY DATA
 * -------------------------------------------------------------
 * Note: These objects are strictly mock data for frontend UI layout,
 * prototyping, and visual presentation during Phase 2.
 * They are intentionally decoupled from real backend services.
 * -------------------------------------------------------------
 */

export const MOCK_STUDENT_PROFILE = {
  name: 'Alex Rivera',
  major: 'Computer Science & Cognitive Systems',
  semester: 'Fall Semester 2026',
  termWeek: 'Week 9',
  stats: {
    activeCourses: 4,
    savedDocuments: 18,
    studyHoursThisWeek: 24.5,
    pendingDeadlines: 3,
  },
};

export const MOCK_DOCUMENTS = [
  {
    id: 'doc-1',
    title: 'Distributed Systems: Consensus Protocols (Raft & Paxos)',
    course: 'CS 401',
    type: 'PDF',
    size: '3.4 MB',
    pages: 32,
    updatedAt: '2 hours ago',
    category: 'Lecture Notes',
  },
  {
    id: 'doc-2',
    title: 'Neural Computation: Backpropagation & Optimization proof',
    course: 'COG 320',
    type: 'PDF',
    size: '1.8 MB',
    pages: 18,
    updatedAt: 'Yesterday',
    category: 'Research Paper',
  },
  {
    id: 'doc-3',
    title: 'Linear Algebra II - Eigenvalues & Spectral Theorem',
    course: 'MATH 240',
    type: 'DOCX',
    size: '850 KB',
    pages: 12,
    updatedAt: 'Oct 30, 2026',
    category: 'Problem Set',
  },
  {
    id: 'doc-4',
    title: 'Ethics in Autonomous Systems: Fall Term Syllabus',
    course: 'PHIL 215',
    type: 'PDF',
    size: '420 KB',
    pages: 6,
    updatedAt: 'Oct 24, 2026',
    category: 'Syllabus',
  },
  {
    id: 'doc-5',
    title: 'Microservices vs Monoliths Architecture Case Study',
    course: 'CS 401',
    type: 'MD',
    size: '180 KB',
    pages: 8,
    updatedAt: 'Oct 20, 2026',
    category: 'Study Guide',
  },
];

export const MOCK_ACTIVITIES = [
  {
    id: 'act-1',
    action: 'Analyzed paper methodology',
    target: 'Distributed Systems: Consensus Protocols',
    course: 'CS 401',
    time: '24 mins ago',
    type: 'analysis',
  },
  {
    id: 'act-2',
    action: 'Extracted key definitions & formulas',
    target: 'Neural Computation: Backpropagation',
    course: 'COG 320',
    time: '3 hours ago',
    type: 'summary',
  },
  {
    id: 'act-3',
    action: 'Generated practice exam questions',
    target: 'Linear Algebra II Problem Set',
    course: 'MATH 240',
    time: 'Yesterday',
    type: 'practice',
  },
  {
    id: 'act-4',
    action: 'Document uploaded to library',
    target: 'Microservices vs Monoliths Case Study',
    course: 'CS 401',
    time: '2 days ago',
    type: 'upload',
  },
];

export const MOCK_UTILITIES = [
  {
    id: 'util-summarizer',
    title: 'Lecture Summarizer',
    description: 'Transform lengthy lecture transcripts and readings into concise, bulleted key takeaways.',
    iconName: 'FileText',
    badge: 'Popular',
    category: 'Comprehension',
  },
  {
    id: 'util-citation',
    title: 'Citation Generator',
    description: 'Instantly format academic citations in APA 7th, MLA 9th, Chicago, and IEEE styles.',
    iconName: 'BookmarkCheck',
    badge: 'Academic',
    category: 'Writing',
  },
  {
    id: 'util-exam-prep',
    title: 'Exam Cram Planner',
    description: 'Build an optimized spaced repetition schedule based on your course syllabus and exam dates.',
    iconName: 'CalendarClock',
    badge: 'Productivity',
    category: 'Planning',
  },
  {
    id: 'util-formula',
    title: 'Formula Explainer',
    description: 'Step-by-step mathematical proofs and conceptual breakdowns of complex equations.',
    iconName: 'Sigma',
    badge: 'STEM',
    category: 'Problem Solving',
  },
  {
    id: 'util-outline',
    title: 'Essay Outline Architect',
    description: 'Structure academic theses, counterarguments, and citation evidence before writing.',
    iconName: 'ListTree',
    badge: 'Writing',
    category: 'Writing',
  },
  {
    id: 'util-flashcards',
    title: 'Concept Flashcard Creator',
    description: 'Extract core definitions and formulas from readings into active-recall flashcard decks.',
    iconName: 'Layers',
    badge: 'Study Tool',
    category: 'Comprehension',
  },
];

export const MOCK_SUGGESTED_QUESTIONS = [
  {
    id: 'q-1',
    category: 'Analysis',
    question: 'Summarize the core differences between Raft and Paxos consensus protocols.',
  },
  {
    id: 'q-2',
    category: 'Explanation',
    question: 'Explain how backpropagation handles the vanishing gradient problem conceptually.',
  },
  {
    id: 'q-3',
    category: 'Study Aid',
    question: 'Generate 5 challenging multiple-choice practice questions on Eigenvalues.',
  },
  {
    id: 'q-4',
    category: 'Writing',
    question: 'Help me draft a strong academic thesis statement on algorithmic accountability.',
  },
];

