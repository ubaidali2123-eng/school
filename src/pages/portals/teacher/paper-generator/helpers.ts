import {
  PaperGenBankQuestion,
  PaperGenDocument,
  PaperGenSection,
  PaperGenStatus,
  PaperQuestionType,
  Teacher,
} from '../../../../types/school';
import { todayISO } from '../../../../utils/formatters';

export const QUESTION_TYPES: PaperQuestionType[] = [
  'MCQ',
  'Short',
  'Long',
  'Diagram',
  'FillBlanks',
  'TrueFalse',
  'Match',
  'Numerical',
  'Essay',
  'Comprehension',
];

export const EXAM_TYPES: PaperGenDocument['examType'][] = [
  'Monthly test',
  'Mid-term',
  'Final term',
  'Pre-board',
  'Weekly quiz',
];

export function getPaperStatusStyle(status: PaperGenStatus): string {
  switch (status) {
    case 'Draft':
      return 'bg-[#F1F5F9] text-[#4B5875] border border-[#CBD5E1]';
    case 'Submitted':
      return 'bg-[#EAF1FC] text-[#2B5AA8] border border-[#BBD0F2]';
    case 'Approved':
      return 'bg-[#E6F6EE] text-[#1E754E] border border-[#BCE5D1]';
    case 'Returned':
      return 'bg-[#FDF3E3] text-[#9A6216] border border-[#F0D3A1]';
    case 'Locked':
      return 'bg-[#1B2140] text-white border border-[#1B2140]';
    case 'Released for print':
      return 'bg-[#EEF0FB] text-[#4A55B5] border border-[#C7CCF0]';
    default:
      return 'bg-[#F1F5F9] text-[#64748B] border border-[#E3E8EE]';
  }
}

export function computeSectionMarks(section: PaperGenSection): number {
  return section.attemptCount * section.marksPerQuestion;
}

export function computeBlueprintTotal(sections: PaperGenSection[]): number {
  return sections.reduce((sum, s) => sum + computeSectionMarks(s), 0);
}

export function resolveSectionQuestions(
  section: PaperGenSection,
  bank: PaperGenBankQuestion[]
): PaperGenBankQuestion[] {
  const map = new Map(bank.map((q) => [q.id, q]));
  const picked = section.questionIds
    .map((id) => map.get(id))
    .filter((q): q is PaperGenBankQuestion => Boolean(q));
  return [...picked, ...(section.customQuestions || [])];
}

export function shuffleForSetB<T>(items: T[], seed = 17): T[] {
  const arr = [...items];
  let s = seed;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function daysUntil(isoDate?: string): number | null {
  if (!isoDate) return null;
  const target = new Date(`${isoDate}T00:00:00`).getTime();
  const now = new Date(`${todayISO()}T00:00:00`).getTime();
  return Math.ceil((target - now) / (1000 * 60 * 60 * 24));
}

export function createBlankPaper(
  teacher: Teacher,
  classId: string,
  section: string,
  classLabel: string,
  subject: string
): PaperGenDocument {
  const today = todayISO();
  return {
    id: `pg-paper-${Date.now()}`,
    title: `${classLabel} ${subject} — Mid-term Paper`,
    teacherId: teacher.id,
    teacherName: teacher.fullName,
    classId,
    section,
    classLabel,
    subject,
    examType: 'Mid-term',
    term: 'Term 2 · 2026',
    examDate: today,
    timeAllowedMins: 120,
    totalMarks: 50,
    passingMarks: 20,
    medium: 'Bilingual',
    instructions: [
      'Read each question carefully before answering.',
      'Write neatly and show complete steps where required.',
      'Do not write anything on the question paper except Name and Roll Number.',
    ],
    includeSetB: true,
    sections: [
      {
        id: `sec-a-${Date.now()}`,
        code: 'A',
        title: 'Multiple Choice Questions',
        type: 'MCQ',
        attemptCount: 10,
        totalCount: 10,
        marksPerQuestion: 1,
        choiceRule: 'Attempt all questions',
        questionIds: [],
        customQuestions: [],
      },
      {
        id: `sec-b-${Date.now() + 1}`,
        code: 'B',
        title: 'Short Answer Questions',
        type: 'Short',
        attemptCount: 5,
        totalCount: 7,
        marksPerQuestion: 4,
        choiceRule: 'Attempt any 5 out of 7',
        questionIds: [],
        customQuestions: [],
      },
      {
        id: `sec-c-${Date.now() + 2}`,
        code: 'C',
        title: 'Long / Numerical Questions',
        type: 'Long',
        attemptCount: 2,
        totalCount: 3,
        marksPerQuestion: 10,
        choiceRule: 'Attempt any 2 out of 3',
        questionIds: [],
        customQuestions: [],
      },
    ],
    chapterWeights: [
      { chapter: 'Chapter 1', marks: 15 },
      { chapter: 'Chapter 2', marks: 15 },
      { chapter: 'Chapter 3', marks: 10 },
      { chapter: 'Chapter 4', marks: 10 },
    ],
    difficultyMix: { easy: 40, medium: 40, hard: 20 },
    bloomMix: { knowledge: 35, understanding: 40, application: 25 },
    layout: {
      fontSize: 12,
      lineSpacing: 'normal',
      answerSpace: 'lines',
      mcqColumns: 2,
      headerStyle: 'classic',
      watermarkText: 'DRAFT - NOT FOR PRINT',
    },
    status: 'Draft',
    createdAt: today,
    updatedAt: today,
    versions: [
      {
        version: 1,
        timestamp: `${today} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
        actor: teacher.fullName,
        summary: 'Initial draft created',
        snapshotTotalMarks: 50,
        snapshotSectionCount: 3,
      },
    ],
  };
}
