import {
  PaperGenBankQuestion,
  PaperGenDocument,
  PaperGenNotification,
  PaperGenSharedItem,
  PaperGenTemplate,
  PaperQuestionType,
  SchoolDatabase,
  Teacher,
} from '../types/school';
import { todayISO } from '../utils/formatters';

function shiftDays(iso: string, delta: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + delta);
  return d.toISOString().slice(0, 10);
}

const MATH_CHAPTERS = [
  { ch: 'Chapter 1: Operations on Sets', topic: 'Union, Intersection & Venn Diagrams' },
  { ch: 'Chapter 2: Real Numbers & Square Roots', topic: 'Estimation & Prime Factorisation' },
  { ch: 'Chapter 3: Financial Arithmetic', topic: 'Percentage, Profit & Loss, Zakat' },
  { ch: 'Chapter 4: Algebraic Expressions', topic: 'Factorisation & Identities' },
];

const SCIENCE_CHAPTERS = [
  { ch: 'Chapter 1: Human Organ Systems', topic: 'Nervous & Excretory Systems' },
  { ch: 'Chapter 2: Cell Division', topic: 'Mitosis & Meiosis Stages' },
  { ch: 'Chapter 3: Biotechnology', topic: 'DNA & Fermentation Applications' },
  { ch: 'Chapter 4: Pollutants & Environment', topic: 'Greenhouse Effect & Acid Rain' },
];

export function ensurePaperGenSeed(prev: SchoolDatabase, teacher: Teacher): SchoolDatabase {
  const today = todayISO();
  const hasQuestions = (prev.paperGenQuestions || []).length >= 80;
  const hasPapers = (prev.paperGenPapers || []).some((p) => p.teacherId === teacher.id);
  const hasTemplates = (prev.paperGenTemplates || []).length >= 3;
  const hasShared = (prev.paperGenShared || []).length >= 2;

  if (hasQuestions && hasPapers && hasTemplates && hasShared) return prev;

  const targetClass =
    prev.classes.find((c) => c.id === teacher.classTeacherOf) ||
    prev.classes.find((c) => c.name.includes('8')) ||
    prev.classes.find((c) => !c.archived) ||
    prev.classes[0];
  const classId = targetClass?.id || 'cls-8';
  const section = targetClass?.sections[0] || 'A';
  const classLabel = `${targetClass?.name || 'Class 8'} - ${section}`;

  // Build 80 questions across 4 chapters (40 Mathematics + 40 Science)
  let questions: PaperGenBankQuestion[] = prev.paperGenQuestions || [];
  if (!hasQuestions) {
    const generated: PaperGenBankQuestion[] = [];
    const diffs: PaperGenBankQuestion['difficulty'][] = ['Easy', 'Medium', 'Hard'];
    const blooms: PaperGenBankQuestion['bloom'][] = ['Knowledge', 'Understanding', 'Application'];
    const types: PaperQuestionType[] = ['MCQ', 'Short', 'Long', 'FillBlanks', 'TrueFalse', 'Numerical'];

    for (let i = 0; i < 40; i++) {
      const chInfo = MATH_CHAPTERS[i % 4];
      const qType = types[i % types.length];
      const diff = diffs[i % 3];
      const marks = qType === 'MCQ' || qType === 'FillBlanks' || qType === 'TrueFalse' ? 1 : qType === 'Short' ? 3 : qType === 'Numerical' ? 5 : 6;
      const isMcq = qType === 'MCQ';
      generated.push({
        id: `qb-math-${i + 1}`,
        classId,
        subject: 'Mathematics',
        chapter: chInfo.ch,
        topic: chInfo.topic,
        type: qType,
        difficulty: diff,
        bloom: blooms[i % 3],
        marks,
        language: i % 5 === 0 ? 'Bilingual' : 'English',
        text: isMcq
          ? `[M-${i + 1}] Which value correctly solves ${chInfo.topic} problem #${i + 1}?`
          : `[M-${i + 1}] ${qType === 'Long' ? 'Derive and solve with complete steps' : 'Solve and show working'}: ${chInfo.topic} exercise (${i + 1}).`,
        options: isMcq ? [`${i + 2}`, `${i + 4}`, `${i + 6}`, `${i + 8}`] : undefined,
        correctOptionIndex: isMcq ? i % 4 : undefined,
        answerKey: isMcq ? `Option ${String.fromCharCode(65 + (i % 4))}` : `Verified step-by-step solution #${i + 1}`,
        markingScheme: marks >= 5 ? '1 mark formula, 2 marks steps, remaining marks final answer.' : 'Full credit for accurate concise answer.',
        source: i % 4 === 0 ? 'Admin Shared' : i % 3 === 0 ? 'Past Paper' : 'Own Bank',
        sourceYear: i % 3 === 0 ? '2025' : '2026',
        reviewedByHOD: i % 4 === 0,
        usedCount: i % 6,
        lastUsedDate: i % 6 > 0 ? shiftDays(today, -(i * 5 + 10)) : undefined,
        ownerTeacherId: teacher.id,
      });
    }

    for (let i = 0; i < 40; i++) {
      const chInfo = SCIENCE_CHAPTERS[i % 4];
      const qType = types[i % types.length];
      const diff = diffs[(i + 1) % 3];
      const marks = qType === 'MCQ' || qType === 'FillBlanks' || qType === 'TrueFalse' ? 1 : qType === 'Short' ? 3 : qType === 'Numerical' ? 5 : 6;
      const isMcq = qType === 'MCQ';
      generated.push({
        id: `qb-sci-${i + 1}`,
        classId,
        subject: 'Science',
        chapter: chInfo.ch,
        topic: chInfo.topic,
        type: qType,
        difficulty: diff,
        bloom: blooms[(i + 1) % 3],
        marks,
        language: i % 6 === 0 ? 'Bilingual' : 'English',
        text: isMcq
          ? `[S-${i + 1}] Identify the accurate statement about ${chInfo.topic} (#${i + 1}):`
          : `[S-${i + 1}] ${qType === 'Long' ? 'Explain in detail with a neat labeled diagram' : 'Briefly explain'} ${chInfo.topic} (#${i + 1}).`,
        options: isMcq ? ['Primary process', 'Secondary stage', 'Control centre', 'Environmental factor'] : undefined,
        correctOptionIndex: isMcq ? (i + 1) % 4 : undefined,
        answerKey: isMcq ? `Option ${String.fromCharCode(65 + ((i + 1) % 4))}` : `Key biological/environmental points for #${i + 1}`,
        markingScheme: marks >= 5 ? '2 marks diagram/terms, 3+ marks clear explanation.' : 'Award 1 mark per key term.',
        source: i % 5 === 0 ? 'Admin Shared' : i % 3 === 0 ? 'Past Paper' : 'Own Bank',
        sourceYear: i % 3 === 0 ? '2025' : '2026',
        reviewedByHOD: i % 5 === 0,
        usedCount: i % 4,
        lastUsedDate: i % 4 > 0 ? shiftDays(today, -(i * 4 + 7)) : undefined,
        ownerTeacherId: teacher.id,
      });
    }
    questions = [...generated, ...questions];
  }

  // 3 Templates
  const templates: PaperGenTemplate[] = hasTemplates
    ? prev.paperGenTemplates!
    : [
        {
          id: 'pg-tpl-mid50',
          name: 'Class 8 Mid-term 50 marks',
          description: 'Balanced 50-mark paper: 10 MCQs, 5 of 7 Short, 2 of 3 Long questions.',
          examType: 'Mid-term',
          totalMarks: 50,
          timeAllowedMins: 90,
          ownerRole: 'Admin',
          sections: [
            { id: 'sec-a', code: 'A', title: 'Multiple Choice Questions', type: 'MCQ', attemptCount: 10, totalCount: 10, marksPerQuestion: 1, choiceRule: 'All compulsory' },
            { id: 'sec-b', code: 'B', title: 'Short Questions', type: 'Short', attemptCount: 5, totalCount: 7, marksPerQuestion: 4, choiceRule: 'Attempt any 5 of 7' },
            { id: 'sec-c', code: 'C', title: 'Long Questions', type: 'Long', attemptCount: 2, totalCount: 3, marksPerQuestion: 10, choiceRule: 'Attempt any 2 of 3' },
          ],
        },
        {
          id: 'pg-tpl-mo20',
          name: 'Monthly test 20 marks',
          description: 'Compact 45-minute classroom quiz covering 1–2 chapters.',
          examType: 'Monthly test',
          totalMarks: 20,
          timeAllowedMins: 45,
          ownerRole: 'Admin',
          sections: [
            { id: 'sec-a', code: 'A', title: 'Objective MCQs', type: 'MCQ', attemptCount: 5, totalCount: 5, marksPerQuestion: 1, choiceRule: 'All compulsory' },
            { id: 'sec-b', code: 'B', title: 'Short Questions', type: 'Short', attemptCount: 5, totalCount: 6, marksPerQuestion: 3, choiceRule: 'Attempt any 5 of 6' },
          ],
        },
        {
          id: 'pg-tpl-mat75',
          name: 'Matric style 75 marks',
          description: 'Board-pattern 75-mark paper with objective, short parts, and detailed long questions.',
          examType: 'Final term',
          totalMarks: 75,
          timeAllowedMins: 150,
          ownerRole: 'Admin',
          sections: [
            { id: 'sec-a', code: 'A', title: 'Objective MCQs', type: 'MCQ', attemptCount: 15, totalCount: 15, marksPerQuestion: 1, choiceRule: 'All compulsory' },
            { id: 'sec-b', code: 'B', title: 'Short Questions', type: 'Short', attemptCount: 10, totalCount: 14, marksPerQuestion: 3, choiceRule: 'Attempt any 10 of 14' },
            { id: 'sec-c', code: 'C', title: 'Long Questions', type: 'Long', attemptCount: 3, totalCount: 4, marksPerQuestion: 10, choiceRule: 'Attempt any 3 of 4' },
          ],
        },
      ];

  // 6 Papers in different statuses
  let papers: PaperGenDocument[] = prev.paperGenPapers || [];
  if (!hasPapers) {
    const defaultInstructions = [
      'Read all questions carefully before answering.',
      'Attempt neat, labeled diagrams wherever required.',
      'Calculators are not permitted unless stated.',
    ];
    const baseLayout: PaperGenDocument['layout'] = {
      fontSize: 12,
      lineSpacing: 'normal',
      answerSpace: 'lines',
      mcqColumns: 2,
      headerStyle: 'classic',
      watermarkText: 'CONFIDENTIAL',
    };
    const mkSec = (code: string, title: string, type: PaperQuestionType, attempt: number, total: number, mpq: number, qIds: string[]) => ({
      id: `psec-${code}`,
      code,
      title,
      type,
      attemptCount: attempt,
      totalCount: total,
      marksPerQuestion: mpq,
      choiceRule: attempt === total ? 'All compulsory' : `Attempt any ${attempt} of ${total}`,
      questionIds: qIds,
      customQuestions: [],
    });

    const mathIds = questions.filter((q) => q.subject === 'Mathematics').map((q) => q.id);
    const sciIds = questions.filter((q) => q.subject === 'Science').map((q) => q.id);

    papers = [
      {
        id: `pg-doc-1-${teacher.id}`,
        title: 'Class 8 Mathematics — Mid-Term 2026',
        teacherId: teacher.id,
        teacherName: teacher.fullName,
        classId,
        section,
        classLabel,
        subject: 'Mathematics',
        examType: 'Mid-term',
        term: 'Term 2',
        examDate: shiftDays(today, 14),
        timeAllowedMins: 90,
        totalMarks: 50,
        passingMarks: 20,
        medium: 'English',
        instructions: defaultInstructions,
        includeSetB: true,
        sections: [
          mkSec('A', 'Multiple Choice Questions', 'MCQ', 10, 10, 1, mathIds.slice(0, 6)),
          mkSec('B', 'Short Questions', 'Short', 5, 7, 4, mathIds.slice(6, 11)),
          mkSec('C', 'Long Questions', 'Long', 2, 3, 10, mathIds.slice(11, 13)),
        ],
        chapterWeights: [
          { chapter: MATH_CHAPTERS[0].ch, marks: 12 },
          { chapter: MATH_CHAPTERS[1].ch, marks: 13 },
          { chapter: MATH_CHAPTERS[2].ch, marks: 12 },
          { chapter: MATH_CHAPTERS[3].ch, marks: 13 },
        ],
        difficultyMix: { easy: 30, medium: 50, hard: 20 },
        bloomMix: { knowledge: 35, understanding: 40, application: 25 },
        layout: baseLayout,
        status: 'Draft',
        createdAt: shiftDays(today, -3),
        updatedAt: today,
        versions: [
          { version: 1, timestamp: shiftDays(today, -3), actor: teacher.fullName, summary: 'Initial blueprint created', snapshotTotalMarks: 50, snapshotSectionCount: 3 },
        ],
      },
      {
        id: `pg-doc-2-${teacher.id}`,
        title: 'Class 8 Science — Monthly Test (Dec)',
        teacherId: teacher.id,
        teacherName: teacher.fullName,
        classId,
        section,
        classLabel,
        subject: 'Science',
        examType: 'Monthly test',
        term: 'December',
        examDate: shiftDays(today, 7),
        timeAllowedMins: 45,
        totalMarks: 20,
        passingMarks: 8,
        medium: 'English',
        instructions: defaultInstructions,
        includeSetB: false,
        sections: [
          mkSec('A', 'Objective MCQs', 'MCQ', 5, 5, 1, sciIds.slice(0, 5)),
          mkSec('B', 'Short Questions', 'Short', 5, 6, 3, sciIds.slice(5, 10)),
        ],
        chapterWeights: [
          { chapter: SCIENCE_CHAPTERS[0].ch, marks: 10 },
          { chapter: SCIENCE_CHAPTERS[1].ch, marks: 10 },
        ],
        difficultyMix: { easy: 40, medium: 40, hard: 20 },
        bloomMix: { knowledge: 40, understanding: 40, application: 20 },
        layout: baseLayout,
        status: 'Submitted',
        submitNote: 'Ready for HOD & Principal review.',
        createdAt: shiftDays(today, -5),
        updatedAt: shiftDays(today, -1),
        versions: [
          { version: 1, timestamp: shiftDays(today, -5), actor: teacher.fullName, summary: 'Draft created', snapshotTotalMarks: 20, snapshotSectionCount: 2 },
          { version: 2, timestamp: shiftDays(today, -1), actor: teacher.fullName, summary: 'Submitted for approval', snapshotTotalMarks: 20, snapshotSectionCount: 2 },
        ],
      },
      {
        id: `pg-doc-3-${teacher.id}`,
        title: 'Class 8 Mathematics — Unit Quiz (Sets)',
        teacherId: teacher.id,
        teacherName: teacher.fullName,
        classId,
        section,
        classLabel,
        subject: 'Mathematics',
        examType: 'Weekly quiz',
        term: 'Term 2',
        examDate: shiftDays(today, 4),
        timeAllowedMins: 30,
        totalMarks: 20,
        passingMarks: 8,
        medium: 'Bilingual',
        instructions: defaultInstructions,
        includeSetB: false,
        sections: [
          mkSec('A', 'Objective MCQs', 'MCQ', 5, 5, 1, mathIds.slice(14, 19)),
          mkSec('B', 'Short Questions', 'Short', 5, 6, 3, mathIds.slice(19, 24)),
        ],
        chapterWeights: [{ chapter: MATH_CHAPTERS[0].ch, marks: 20 }],
        difficultyMix: { easy: 30, medium: 50, hard: 20 },
        bloomMix: { knowledge: 40, understanding: 35, application: 25 },
        layout: baseLayout,
        status: 'Approved',
        reviewerComment: 'Well-balanced questions. Approved for scheduled quiz.',
        createdAt: shiftDays(today, -8),
        updatedAt: shiftDays(today, -2),
        versions: [
          { version: 1, timestamp: shiftDays(today, -8), actor: teacher.fullName, summary: 'Created quiz', snapshotTotalMarks: 20, snapshotSectionCount: 2 },
        ],
      },
      {
        id: `pg-doc-4-${teacher.id}`,
        title: 'Class 8 Science — Pre-Board Practice Paper',
        teacherId: teacher.id,
        teacherName: teacher.fullName,
        classId,
        section,
        classLabel,
        subject: 'Science',
        examType: 'Pre-board',
        term: 'Term 2',
        examDate: shiftDays(today, 22),
        timeAllowedMins: 120,
        totalMarks: 75,
        passingMarks: 30,
        medium: 'English',
        instructions: defaultInstructions,
        includeSetB: true,
        sections: [
          mkSec('A', 'Objective MCQs', 'MCQ', 15, 15, 1, sciIds.slice(10, 18)),
          mkSec('B', 'Short Questions', 'Short', 10, 14, 3, sciIds.slice(18, 25)),
          mkSec('C', 'Long Questions', 'Long', 3, 4, 10, sciIds.slice(25, 28)),
        ],
        chapterWeights: [
          { chapter: SCIENCE_CHAPTERS[0].ch, marks: 20 },
          { chapter: SCIENCE_CHAPTERS[1].ch, marks: 20 },
          { chapter: SCIENCE_CHAPTERS[2].ch, marks: 18 },
          { chapter: SCIENCE_CHAPTERS[3].ch, marks: 17 },
        ],
        difficultyMix: { easy: 25, medium: 50, hard: 25 },
        bloomMix: { knowledge: 30, understanding: 40, application: 30 },
        layout: baseLayout,
        status: 'Returned',
        reviewerComment: 'Please add one more diagram-based question in Section C and verify total marks.',
        createdAt: shiftDays(today, -10),
        updatedAt: shiftDays(today, -2),
        versions: [
          { version: 1, timestamp: shiftDays(today, -10), actor: teacher.fullName, summary: 'Initial submission', snapshotTotalMarks: 75, snapshotSectionCount: 3 },
        ],
      },
      {
        id: `pg-doc-5-${teacher.id}`,
        title: 'Class 8 Mathematics — Final Term (Confidential)',
        teacherId: teacher.id,
        teacherName: teacher.fullName,
        classId,
        section,
        classLabel,
        subject: 'Mathematics',
        examType: 'Final term',
        term: 'Final 2026',
        examDate: shiftDays(today, 30),
        timeAllowedMins: 150,
        totalMarks: 75,
        passingMarks: 30,
        medium: 'English',
        instructions: defaultInstructions,
        includeSetB: true,
        sections: [
          mkSec('A', 'Objective MCQs', 'MCQ', 15, 15, 1, []),
          mkSec('B', 'Short Questions', 'Short', 10, 14, 3, []),
          mkSec('C', 'Long Questions', 'Long', 3, 4, 10, []),
        ],
        chapterWeights: [
          { chapter: MATH_CHAPTERS[0].ch, marks: 20 },
          { chapter: MATH_CHAPTERS[1].ch, marks: 18 },
          { chapter: MATH_CHAPTERS[2].ch, marks: 18 },
          { chapter: MATH_CHAPTERS[3].ch, marks: 19 },
        ],
        difficultyMix: { easy: 25, medium: 50, hard: 25 },
        bloomMix: { knowledge: 30, understanding: 40, application: 30 },
        layout: baseLayout,
        status: 'Locked',
        createdAt: shiftDays(today, -15),
        updatedAt: shiftDays(today, -6),
        versions: [],
      },
      {
        id: `pg-doc-6-${teacher.id}`,
        title: 'Class 8 Science — Term 1 Official Paper',
        teacherId: teacher.id,
        teacherName: teacher.fullName,
        classId,
        section,
        classLabel,
        subject: 'Science',
        examType: 'Mid-term',
        term: 'Term 1',
        examDate: shiftDays(today, 1),
        timeAllowedMins: 90,
        totalMarks: 50,
        passingMarks: 20,
        medium: 'English',
        instructions: defaultInstructions,
        includeSetB: false,
        sections: [
          mkSec('A', 'Multiple Choice Questions', 'MCQ', 10, 10, 1, sciIds.slice(0, 6)),
          mkSec('B', 'Short Questions', 'Short', 5, 7, 4, sciIds.slice(6, 11)),
          mkSec('C', 'Long Questions', 'Long', 2, 3, 10, sciIds.slice(11, 13)),
        ],
        chapterWeights: [
          { chapter: SCIENCE_CHAPTERS[0].ch, marks: 12 },
          { chapter: SCIENCE_CHAPTERS[1].ch, marks: 13 },
          { chapter: SCIENCE_CHAPTERS[2].ch, marks: 12 },
          { chapter: SCIENCE_CHAPTERS[3].ch, marks: 13 },
        ],
        difficultyMix: { easy: 30, medium: 50, hard: 20 },
        bloomMix: { knowledge: 35, understanding: 40, application: 25 },
        layout: baseLayout,
        status: 'Released for print',
        releaseAt: today,
        createdAt: shiftDays(today, -20),
        updatedAt: shiftDays(today, -1),
        versions: [],
      },
    ];
  }

  // 2 Shared by Admin items
  const shared: PaperGenSharedItem[] = hasShared
    ? prev.paperGenShared!
    : [
        {
          id: 'pg-sh-1',
          title: 'Final Term Paper Submission Deadline',
          kind: 'Deadline',
          subject: 'All Subjects',
          classLabel: 'Class 8 - A',
          dueDate: shiftDays(today, 12),
          description: 'Please submit bilingual Final Term question papers with separate answer keys and marking schemes.',
          sharedBy: 'Exam Controller',
          sharedAt: shiftDays(today, -4),
        },
        {
          id: 'pg-sh-2',
          title: 'Revised Term 2 Syllabus & Past Paper Pack (2025)',
          kind: 'Past Paper',
          subject: 'Mathematics & Science',
          classLabel: 'Class 8',
          description: 'Approved curriculum blueprint, reference equations, and previous year board-style question papers.',
          sharedBy: 'Principal Office',
          sharedAt: shiftDays(today, -7),
        },
      ];

  const notifications: PaperGenNotification[] =
    (prev.paperGenNotifications || []).length > 0
      ? prev.paperGenNotifications!
      : [
          {
            id: 'pg-n-1',
            teacherId: teacher.id,
            title: 'Paper Returned for Changes',
            message: 'Class 8 Science — Pre-Board Practice Paper needs one diagram question in Section C.',
            kind: 'returned',
            createdAt: shiftDays(today, -2),
            read: false,
          },
          {
            id: 'pg-n-2',
            teacherId: teacher.id,
            title: 'Paper Released for Print',
            message: 'Class 8 Science — Term 1 Official Paper is now unlocked for printing.',
            kind: 'released',
            createdAt: shiftDays(today, -1),
            read: false,
          },
        ];

  return {
    ...prev,
    paperGenQuestions: questions,
    paperGenTemplates: templates,
    paperGenPapers: papers,
    paperGenShared: shared,
    paperGenNotifications: notifications,
  };
}
