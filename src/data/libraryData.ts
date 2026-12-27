import { SchoolDatabase } from '../types/school';
import {
  LibraryBook,
  LibraryBookCopy,
  LibraryCategory,
  LibraryDatabase,
  LibraryDefaults,
  LibraryIssueRecord,
  LibraryLanguage,
  LibraryReservation,
  LibrarySettings,
} from '../types/library';
import { formatClassSection } from '../utils/sections';

export const DEFAULT_LIBRARY_DEFAULTS: LibraryDefaults = {
  borrowRules: {
    Student: { memberType: 'Student', maxBooks: 2, loanDays: 7, maxRenewals: 1, graceDays: 1 },
    Teacher: { memberType: 'Teacher', maxBooks: 5, loanDays: 14, maxRenewals: 2, graceDays: 2 },
    Staff: { memberType: 'Staff', maxBooks: 3, loanDays: 14, maxRenewals: 1, graceDays: 2 },
  },
  finePerDayPKR: 20,
  maxFinePerBookPKR: 500,
  lostBookProcessingFeePKR: 250,
  damagedBookChargePercent: 40,
  openTime: '08:00',
  closeTime: '14:30',
  workingDays: 'Mon – Sat',
  holidays: 'Sundays, Eid-ul-Fitr, Eid-ul-Adha, 14 Aug, 23 Mar',
  defaultLanguage: 'English',
  shelfCodeFormat: 'SHELF-A1',
  accessionNumberFormat: 'LIB-0001',
};

export const DEFAULT_LIBRARY_SETTINGS: LibrarySettings = {
  memberCardFormat: 'Standard CR80',
  cardIncludePhoto: true,
  cardIncludeBarcode: true,
  cardIncludeQR: true,
  cardPrintLayout: '8 per A4',
  labelSize: '50x25mm',
  labelFields: {
    title: true,
    accessionNo: true,
    author: true,
    shelfCode: true,
    category: true,
    schoolName: true,
  },
  issueReturnRoles: ['Admin', 'Principal', 'Librarian'],
  fineWaiveRoles: ['Admin', 'Principal'],
  allowReservations: true,
  allowReferenceIssue: false,
  blockOnPendingLibraryFine: true,
  blockOnPendingSchoolFees: false,
  overdueReminderChannels: {
    inApp: true,
    smsDemo: true,
    whatsappDemo: true,
  },
  remindOneDayBeforeDue: true,
  reminderLanguage: 'Bilingual',
  fineReceiptHeaderNote: 'School Library · Official Fine & Replacement Receipt',
  fineReceiptFooterNote: 'Please keep books clean and return on or before the due date.',
  showSchoolLogoOnPrint: true,
};

export const DEFAULT_LIBRARY_CATEGORIES: LibraryCategory[] = [
  { id: 'cat-ur', name: 'Urdu', code: 'UR', shelfRack: 'A-1', status: 'Active', order: 1 },
  { id: 'cat-en', name: 'English', code: 'EN', shelfRack: 'A-2', status: 'Active', order: 2 },
  { id: 'cat-ma', name: 'Mathematics', code: 'MA', shelfRack: 'B-1', status: 'Active', order: 3 },
  { id: 'cat-sc', name: 'Science', code: 'SC', shelfRack: 'B-2', status: 'Active', order: 4 },
  { id: 'cat-is', name: 'Islamiat', code: 'IS', shelfRack: 'C-1', status: 'Active', order: 5 },
  { id: 'cat-ss', name: 'Social Studies', code: 'SS', shelfRack: 'C-2', status: 'Active', order: 6 },
  { id: 'cat-cs', name: 'Computer', code: 'CS', shelfRack: 'D-1', status: 'Active', order: 7 },
  { id: 'cat-sb', name: 'Story Books', code: 'SB', shelfRack: 'D-2', status: 'Active', order: 8 },
  { id: 'cat-nv', name: 'Novels', code: 'NV', shelfRack: 'E-1', status: 'Active', order: 9 },
  { id: 'cat-rf', name: 'Reference', code: 'RF', shelfRack: 'E-2', status: 'Active', order: 10 },
  { id: 'cat-mg', name: 'Magazines and Newspapers', code: 'MG', shelfRack: 'F-1', status: 'Active', order: 11 },
  { id: 'cat-pp', name: 'Past Papers', code: 'PP', shelfRack: 'F-2', status: 'Active', order: 12 },
];

const BOOK_COVER_PALETTE = [
  '#0F1F3D',
  '#1D4ED8',
  '#139A8A',
  '#4A55B5',
  '#2E7D60',
  '#355070',
  '#0E7490',
  '#7C5229',
  '#3B5998',
  '#1F4E5F',
];

const TITLE_BANK: Record<string, { titles: string[]; authors: string[]; lang: LibraryLanguage; publisher: string; basePrice: number }> = {
  'cat-ur': {
    titles: [
      'Urdu Adab Ki Tareekh', 'Bang-e-Dra', 'Bal-e-Jibril', 'Zarb-e-Kaleem', 'Kulliyat-e-Iqbal',
      'Kulliyat-e-Ghalib', 'Urdu Grammar aur Insha', 'Aasaan Urdu Qawaid', 'Urdu Nasr Ke Mimar',
      'Mazameen-e-Patras', 'Alif Laila Ki Kahaniyan', 'Dastan-e-Urdu', 'Sher-ul-Ajam', 'Naqsh-e-Faryadi', 'Gul-e-Naghma',
    ],
    authors: ['Allama Muhammad Iqbal', 'Mirza Ghalib', 'Patras Bokhari', 'Maulvi Abdul Haq', 'Deputy Nazir Ahmad'],
    lang: 'Urdu',
    publisher: 'Sang-e-Meel Publications',
    basePrice: 650,
  },
  'cat-en': {
    titles: [
      'Essential English Grammar', 'Wren & Martin Composition', 'Practical English Usage', 'Oxford Reading Circle 6',
      'Oxford Reading Circle 8', 'English Essays for Matric', 'Academic Writing Essentials', 'Active Reading Skills',
      'Mastering Comprehension', 'Everyday Spoken English', 'Treasury of Classic Poems', 'Modern Short Stories',
      'Vocabulary Builder Grade 9', 'English Literature Companion', 'Punctuation & Style Guide',
    ],
    authors: ['Wren & Martin', 'Michael Swan', 'Raymond Murphy', 'R.K. Narayan', 'Charles Dickens'],
    lang: 'English',
    publisher: 'Oxford University Press',
    basePrice: 920,
  },
  'cat-ma': {
    titles: [
      'Algebra & Trigonometry', 'Calculus Made Simple', 'Geometry Fundamentals', 'Matric Mathematics 9',
      'Matric Mathematics 10', 'Olympiad Problem Solving', 'Probability & Statistics', 'Linear Equations Workbook',
      'Coordinate Geometry', 'Number Theory Intro', 'Mental Maths Mastery', 'Applied Maths for Teens',
      'Trigonometric Identities', 'Discrete Mathematics', 'Analytical Geometry',
    ],
    authors: ['Dr. Abdus Salam', 'Prof. M. Yusuf', 'Silvanus Thompson', 'G.B. Thomas', 'H.S. Hall'],
    lang: 'English',
    publisher: 'Ilmi Kitab Khana',
    basePrice: 880,
  },
  'cat-sc': {
    titles: [
      'Physics Concepts Grade 9', 'Chemistry in Daily Life', 'Biology Essentials 10', 'Organic Chemistry Primer',
      'Human Body Atlas', 'Exploring Astronomy', 'Electricity & Magnetism', 'Genetics Simplified',
      'Environmental Science', 'Force, Motion & Energy', 'Laboratory Experiments Guide', 'Atomic Structure',
      'Botany Field Handbook', 'Microbiology Basics', 'Optics & Waves',
    ],
    authors: ['Prof. Tahir Hussain', 'Neil Campbell', 'Paul Hewitt', 'Raymond Chang', 'Stephen Hawking'],
    lang: 'English',
    publisher: 'Punjab Textbook Board',
    basePrice: 980,
  },
  'cat-is': {
    titles: [
      'Seerat-un-Nabi (PBUH)', 'Ar-Raheeq Al-Makhtum', 'Tafheem-ul-Quran Selection', 'Riyad-us-Saliheen',
      'Islamiat Compulsory 9', 'Islamiat Compulsory 10', 'Islamic History Atlas', 'Akhlaqiyat aur Zindagi',
      'Stories of the Prophets', 'Fiqh Simplified', 'Mutala-e-Quran', 'Hadees Nabvi Muntakhib',
      'Khulafa-e-Rashideen', 'Tareekh-e-Islam Vol 1', 'Tareekh-e-Islam Vol 2',
    ],
    authors: ['Allama Shibli Nomani', 'Maulana Safi-ur-Rahman', 'Syed Abul Ala Maududi', 'Imam Nawawi', 'Ibn Kathir'],
    lang: 'Urdu',
    publisher: 'Darussalam Publishers',
    basePrice: 780,
  },
  'cat-ss': {
    titles: [
      'Pakistan Studies 9', 'Pakistan Studies 10', 'World Geography Atlas', 'Ancient Civilizations',
      'Modern South Asia', 'Civic Life & Citizenship', 'Economics for Beginners', 'Indus Valley Heritage',
      'Constitution of Pakistan', 'Global Climate & Maps', 'Famous Explorers', 'History of Science',
      'World Wars Overview', 'Cultural Geography', 'Silk Road Chronicles',
    ],
    authors: ['I.H. Qureshi', 'K.K. Aziz', 'Stanley Wolpert', 'Prof. M. Ikram', 'Ayesha Jalal'],
    lang: 'Bilingual',
    publisher: 'Ferozsons Press',
    basePrice: 720,
  },
  'cat-cs': {
    titles: [
      'Computer Science Grade 9', 'Computer Science Grade 10', 'Python for Young Coders', 'HTML & CSS Workbook',
      'Algorithms Unplugged', 'Database Systems Intro', 'Networking Fundamentals', 'Cyber Safety for Schools',
      'Logic Gates & Circuits', 'Excel Formulas Handbook', 'Scratch Game Coding', 'JavaScript Foundations',
      'Digital Literacy 7', 'Artificial Intelligence Primer', 'Problem Solving with C++',
    ],
    authors: ['Eric Matthes', 'Jon Duckett', 'Thomas Cormen', 'Dr. Tariq Javed', 'Andrew Tanenbaum'],
    lang: 'English',
    publisher: 'Caravan Book House',
    basePrice: 1150,
  },
  'cat-sb': {
    titles: [
      'Tota Aur Maina', 'Sheikh Chilli Ke Latifay', 'Hatim Tai Ki Dastan', 'Panchatantra Tales',
      'Aesop Fables Illustrated', 'The Jungle Book', 'Heidi of the Alps', 'Pinocchio Adventures',
      'Black Beauty', 'Peter Pan Classic', 'Sinbad the Sailor', 'Robin Hood Tales',
      'Alice in Wonderland', 'Gulliver Travels', 'Treasure Island',
    ],
    authors: ['Rudyard Kipling', 'Johanna Spyri', 'Anna Sewell', 'R.L. Stevenson', 'Lewis Carroll'],
    lang: 'Bilingual',
    publisher: 'Paramount Books',
    basePrice: 540,
  },
  'cat-nv': {
    titles: [
      'Raja Gidh', 'Aangan', 'Zavia', 'Udas Naslein', 'Umrao Jaan Ada',
      'The Alchemist', 'To Kill a Mockingbird', 'Little Women', 'Oliver Twist', 'Great Expectations',
      'Pride and Prejudice', 'Jane Eyre', 'The Secret Garden', 'Call of the Wild', 'Anne of Green Gables',
    ],
    authors: ['Bano Qudsia', 'Ashfaq Ahmed', 'Abdullah Hussain', 'Paulo Coelho', 'Jane Austen'],
    lang: 'Bilingual',
    publisher: 'Al-Faisal Nashran',
    basePrice: 820,
  },
  'cat-rf': {
    titles: [
      'Oxford English Dictionary', 'Feroz-ul-Lughat Urdu', 'World Atlas Deluxe', 'Science Encyclopedia Vol 1',
      'Science Encyclopedia Vol 2', 'History of Pakistan Reference', 'Concise Thesaurus', 'Medical First Aid Guide',
      'Junior Encyclopedia Britannica', 'Urdu-English Pocket Dictionary', 'Quotations & Proverbs', 'Careers Handbook',
      'School Lab Safety Manual', 'World Almanac 2026', 'Math Formula Compendium',
    ],
    authors: ['Oxford Editorial Board', 'Ferozsons Board', 'Britannica Kids', 'Dr. Naveed Malik', 'National Book Foundation'],
    lang: 'English',
    publisher: 'National Book Foundation',
    basePrice: 1850,
  },
};

function parseISODateUTC(iso: string): number {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return Date.UTC(y || 2026, (m || 1) - 1, d || 1);
}

export function addDaysISO(baseISO: string, days: number): string {
  const d = new Date(parseISODateUTC(baseISO));
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function diffDaysISO(fromISO: string, toISO: string): number {
  return Math.floor((parseISODateUTC(toISO) - parseISODateUTC(fromISO)) / (24 * 60 * 60 * 1000));
}

export function cloneLibraryDefaults(src: LibraryDefaults = DEFAULT_LIBRARY_DEFAULTS): LibraryDefaults {
  return {
    ...src,
    borrowRules: {
      Student: { ...src.borrowRules.Student },
      Teacher: { ...src.borrowRules.Teacher },
      Staff: { ...src.borrowRules.Staff },
    },
  };
}

export function cloneLibrarySettings(src: LibrarySettings = DEFAULT_LIBRARY_SETTINGS): LibrarySettings {
  return {
    ...src,
    labelFields: { ...src.labelFields },
    overdueReminderChannels: { ...src.overdueReminderChannels },
    issueReturnRoles: [...src.issueReturnRoles],
    fineWaiveRoles: [...src.fineWaiveRoles],
  };
}

export function formatAccessionNo(seq: number, format = 'LIB-0001'): string {
  const match = format.match(/^(.*?)(\d+)$/);
  if (!match) return `LIB-${String(seq).padStart(4, '0')}`;
  const prefix = match[1];
  const width = match[2].length;
  return `${prefix}${String(seq).padStart(width, '0')}`;
}

export function createLibrarySeed(db: SchoolDatabase): LibraryDatabase {
  const today = new Date().toISOString().slice(0, 10);
  const categories = DEFAULT_LIBRARY_CATEGORIES.map((c) => ({ ...c }));
  const catIds = Object.keys(TITLE_BANK); // 10 categories × 15 books = 150 books!

  const books: LibraryBook[] = [];
  const copies: LibraryBookCopy[] = [];
  let seq = 1;

  catIds.forEach((catId, cIdx) => {
    const bank = TITLE_BANK[catId];
    const cat = categories.find((c) => c.id === catId)!;
    bank.titles.forEach((title, tIdx) => {
      const bookId = `book-${String(cIdx * 15 + tIdx + 1).padStart(3, '0')}`;
      const pricePKR = bank.basePrice + ((cIdx * 37 + tIdx * 53) % 450);
      const copyCount = (cIdx + tIdx) % 3 === 0 ? 3 : (cIdx + tIdx) % 5 === 0 ? 4 : 2;
      const year = 2016 + ((cIdx + tIdx) % 10);
      const isbn = `978-969-${String(100 + cIdx * 7 + tIdx).padStart(3, '0')}-${String(1000 + tIdx * 19 + cIdx * 31).padStart(4, '0')}-${(cIdx + tIdx) % 10}`;
      const purchaseDate = addDaysISO(today, -(60 + ((cIdx * 17 + tIdx * 11) % 320)));

      books.push({
        id: bookId,
        title,
        authors: bank.authors[(cIdx + tIdx) % bank.authors.length],
        publisher: bank.publisher,
        edition: `${1 + ((cIdx + tIdx) % 4)}th Edition`,
        year,
        isbn,
        language: bank.lang,
        categoryId: catId,
        pricePKR,
        purchaseDate,
        vendor: tIdx % 2 === 0 ? 'Lahore Book Depot' : 'Model Town Publishers',
        shelfLocation: `${cat.shelfRack}-S${1 + (tIdx % 3)}`,
        pages: 140 + ((cIdx * 23 + tIdx * 41) % 280),
        description: `Curriculum-aligned edition of ${title} cataloged for ${cat.name} section at ${db.settings.schoolName}.`,
        coverColor: BOOK_COVER_PALETTE[(cIdx + tIdx) % BOOK_COVER_PALETTE.length],
        condition: tIdx % 7 === 0 ? 'New' : 'Good',
        isReference: catId === 'cat-rf',
        createdAt: purchaseDate,
      });

      for (let k = 0; k < copyCount; k++) {
        const accessionNo = formatAccessionNo(seq, 'LIB-0001');
        copies.push({
          id: `copy-${String(seq).padStart(4, '0')}`,
          bookId,
          accessionNo,
          barcode: `890${String(seq).padStart(9, '0')}`,
          status: 'Available',
          condition: k === 0 && tIdx % 7 === 0 ? 'New' : 'Good',
          shelfLocation: `${cat.shelfRack}-S${1 + (tIdx % 3)}`,
          purchaseDate,
        });
        seq++;
      }
    });
  });

  // Build pool of 40 members (prefer real students & teachers, pad with realistic school members)
  interface MemberRef {
    type: 'Student' | 'Teacher' | 'Staff';
    id: string;
    name: string;
    classOrDept: string;
    rollOrCode: string;
    phone: string;
  }

  const memberPool: MemberRef[] = [];
  db.students.filter((s) => s.status === 'Active').forEach((s) => {
    const cls = db.classes.find((c) => c.id === s.classId);
    memberPool.push({
      type: 'Student',
      id: s.id,
      name: s.fullName,
      classOrDept: formatClassSection(cls?.name, s.section),
      rollOrCode: s.rollNo,
      phone: s.contact || '+923001234567',
    });
  });
  db.teachers.filter((t) => t.status !== 'Archived').forEach((t) => {
    memberPool.push({
      type: 'Teacher',
      id: t.id,
      name: t.fullName,
      classOrDept: t.department,
      rollOrCode: t.employeeId,
      phone: t.phone || '+923005551234',
    });
  });
  const padNames = [
    'Hamza Tariq', 'Ayesha Siddiqui', 'Bilal Mahmood', 'Fatima Zahra', 'Usman Farooq',
    'Sana Iqbal', 'Hassan Raza', 'Zainab Akram', 'Imran Malik', 'Hira Nadeem',
    'Faisal Qureshi', 'Maryam Khalid', 'Tariq Aziz', 'Nadia Hussain', 'Kamran Ali',
    'Amna Saeed', 'Adnan Bashir', 'Sadia Perveen', 'Waqas Ahmed', 'Rabia Noor',
    'Shahzad Anwar', 'Kiran Javed', 'Saadullah Khan', 'Mahnoor Aslam', 'Rizwan Gill',
  ];
  let padIdx = 0;
  while (memberPool.length < 40) {
    const n = padNames[padIdx % padNames.length];
    const isStaff = padIdx % 5 === 4;
    memberPool.push({
      type: isStaff ? 'Staff' : 'Student',
      id: isStaff ? `stf-lib-${padIdx + 1}` : `stu-lib-${padIdx + 1}`,
      name: n,
      classOrDept: isStaff ? 'Administration' : `Class ${6 + (padIdx % 5)} - A`,
      rollOrCode: isStaff ? `STF-${200 + padIdx}` : `R-${110 + padIdx}`,
      phone: `+9230${padIdx % 9}${String(1234567 + padIdx * 313).slice(0, 7)}`,
    });
    padIdx++;
  }

  const issues: LibraryIssueRecord[] = [];
  const reservations: LibraryReservation[] = [];

  // Mark 2 lost copies
  [12, 87].forEach((copyIdx, i) => {
    const copy = copies[copyIdx];
    const bk = books.find((b) => b.id === copy.bookId)!;
    const mem = memberPool[(i + 5) % memberPool.length];
    copy.status = 'Lost';
    copy.condition = 'Lost';
    copy.statusReason = i === 0 ? 'Misplaced during term break' : 'Lost by borrower (replacement billed)';
    issues.push({
      id: `iss-lost-${i + 1}`,
      bookId: bk.id,
      copyId: copy.id,
      accessionNo: copy.accessionNo,
      bookTitle: bk.title,
      memberType: mem.type,
      memberId: mem.id,
      memberName: mem.name,
      memberClassOrDept: mem.classOrDept,
      memberRollOrCode: mem.rollOrCode,
      guardianContact: mem.phone,
      issueDate: addDaysISO(today, -45),
      dueDate: addDaysISO(today, -38),
      renewCount: 0,
      status: 'Lost',
      returnCondition: 'Lost',
      daysLate: 0,
      fineAmountPKR: bk.pricePKR + DEFAULT_LIBRARY_DEFAULTS.lostBookProcessingFeePKR,
      fineResolution: 'Added to Voucher',
      issuedBy: 'Librarian',
      notes: copy.statusReason,
    });
  });

  // 8 Overdue issues (pick guaranteed Available copies so no copy collides with Lost)
  let overdueCreated = 0;
  for (let i = 0; i < copies.length && overdueCreated < 8; i++) {
    const candidateIdx = i * 5 + 2;
    const copy = copies[candidateIdx];
    if (!copy || copy.status !== 'Available') continue;
    const bk = books.find((b) => b.id === copy.bookId);
    if (!bk) continue;
    const mem = memberPool[overdueCreated % memberPool.length];
    const daysAgo = 14 + (overdueCreated % 9);
    const loanDays = mem.type === 'Student' ? 7 : 14;
    const issueDate = addDaysISO(today, -daysAgo);
    const dueDate = addDaysISO(issueDate, loanDays);
    const late = Math.max(2, diffDaysISO(dueDate, today));
    const fine = Math.min(
      DEFAULT_LIBRARY_DEFAULTS.maxFinePerBookPKR,
      late * DEFAULT_LIBRARY_DEFAULTS.finePerDayPKR
    );
    copy.status = 'Overdue';
    overdueCreated++;
    issues.push({
      id: `iss-od-${overdueCreated}`,
      bookId: bk.id,
      copyId: copy.id,
      accessionNo: copy.accessionNo,
      bookTitle: bk.title,
      memberType: mem.type,
      memberId: mem.id,
      memberName: mem.name,
      memberClassOrDept: mem.classOrDept,
      memberRollOrCode: mem.rollOrCode,
      guardianContact: mem.phone,
      issueDate,
      dueDate,
      renewCount: overdueCreated % 2,
      status: 'Overdue',
      daysLate: late,
      fineAmountPKR: fine,
      fineResolution: 'None',
      issuedBy: 'Librarian',
    });
  }

  // 32 Active (non-overdue) issues across remaining members up to 40 total members with issues
  for (let i = 8; i < 40; i++) {
    const copy = copies[i * 5 + 1];
    if (!copy || copy.status !== 'Available') continue;
    const bk = books.find((b) => b.id === copy.bookId)!;
    const mem = memberPool[i];
    const loanDays = mem.type === 'Student' ? 7 : 14;
    const issueDate = addDaysISO(today, -(i % 5));
    const dueDate = addDaysISO(issueDate, loanDays);
    copy.status = 'Issued';
    issues.push({
      id: `iss-act-${i + 1}`,
      bookId: bk.id,
      copyId: copy.id,
      accessionNo: copy.accessionNo,
      bookTitle: bk.title,
      memberType: mem.type,
      memberId: mem.id,
      memberName: mem.name,
      memberClassOrDept: mem.classOrDept,
      memberRollOrCode: mem.rollOrCode,
      guardianContact: mem.phone,
      issueDate,
      dueDate,
      renewCount: 0,
      status: 'Issued',
      daysLate: 0,
      fineAmountPKR: 0,
      fineResolution: 'None',
      issuedBy: 'Librarian',
    });
  }

  // 14 Returned history entries (some with paid fines)
  for (let i = 0; i < 14; i++) {
    const copy = copies[200 + i * 3];
    if (!copy || copy.status !== 'Available') continue;
    const bk = books.find((b) => b.id === copy.bookId)!;
    const mem = memberPool[i % memberPool.length];
    const issueDate = addDaysISO(today, -(30 + i * 2));
    const dueDate = addDaysISO(issueDate, 7);
    const returnDate = addDaysISO(dueDate, i % 4 === 0 ? 3 : -1);
    const late = Math.max(0, diffDaysISO(dueDate, returnDate));
    const fine = late * DEFAULT_LIBRARY_DEFAULTS.finePerDayPKR;
    issues.push({
      id: `iss-ret-${i + 1}`,
      bookId: bk.id,
      copyId: copy.id,
      accessionNo: copy.accessionNo,
      bookTitle: bk.title,
      memberType: mem.type,
      memberId: mem.id,
      memberName: mem.name,
      memberClassOrDept: mem.classOrDept,
      memberRollOrCode: mem.rollOrCode,
      guardianContact: mem.phone,
      issueDate,
      dueDate,
      returnDate,
      renewCount: 0,
      status: 'Returned',
      returnCondition: 'Good',
      daysLate: late,
      fineAmountPKR: fine,
      fineResolution: fine > 0 ? 'Paid Now' : 'None',
      fineReceiptNo: fine > 0 ? `LFR-${1001 + i}` : undefined,
      issuedBy: 'Librarian',
      returnedTo: 'Librarian',
    });
  }

  // 3 Reservations
  [0, 1, 2].forEach((idx) => {
    const bk = books[idx * 10];
    const mem = memberPool[(idx + 12) % memberPool.length];
    const copy = copies.find((c) => c.bookId === bk.id && c.status === 'Available');
    if (copy && idx === 0) copy.status = 'Reserved';
    reservations.push({
      id: `res-${idx + 1}`,
      bookId: bk.id,
      bookTitle: bk.title,
      memberType: mem.type,
      memberId: mem.id,
      memberName: mem.name,
      memberClassOrDept: mem.classOrDept,
      reservedAt: addDaysISO(today, -(idx + 1)),
      status: idx === 0 ? 'Notified' : 'Waiting',
      notifiedAt: idx === 0 ? today : undefined,
    });
  });

  return {
    defaults: cloneLibraryDefaults(DEFAULT_LIBRARY_DEFAULTS),
    settings: cloneLibrarySettings(DEFAULT_LIBRARY_SETTINGS),
    categories,
    books,
    copies,
    issues,
    reservations,
    nextAccessionSeq: seq,
  };
}

export function ensureLibrarySeed(prev: SchoolDatabase): SchoolDatabase {
  if (
    prev.library &&
    Array.isArray(prev.library.books) &&
    prev.library.books.length > 0 &&
    Array.isArray(prev.library.categories) &&
    Array.isArray(prev.library.copies) &&
    Array.isArray(prev.library.issues) &&
    Array.isArray(prev.library.reservations) &&
    prev.library.defaults &&
    prev.library.settings
  ) {
    return prev;
  }
  return { ...prev, library: createLibrarySeed(prev) };
}
