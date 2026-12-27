import { LibraryDatabase } from './library';
import { WhatsAppDatabase } from './whatsapp';

export type PortalRole = 'admin' | 'teacher' | 'student';

export type AdminSubRole =
  | 'Principal'
  | 'Admin'
  | 'Accountant'
  | 'Clerk'
  | 'Librarian';

export type PermissionKey =
  | 'view_home'
  | 'manage_students'
  | 'manage_attendance'
  | 'gate_scan'
  | 'face_enrollment'
  | 'manage_teachers'
  | 'approve_leave'
  | 'manage_fees'
  | 'manage_academics'
  | 'manage_exams'
  | 'manage_communication'
  | 'manage_certificates'
  | 'manage_payroll'
  | 'manage_inventory'
  | 'manage_library'
  | 'manage_whatsapp'
  | 'view_reports'
  | 'manage_social'
  | 'use_ai'
  | 'manage_settings';

export interface RoleUser {
  id: string;
  name: string;
  email: string;
  username: string;
  password: string;
  role: AdminSubRole;
  active: boolean;
  permissions: PermissionKey[];
  photoUrl?: string;
}

export interface AcademicYear {
  id: string;
  name: string; // e.g., "2026-2027"
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

export interface SchoolSettings {
  schoolName: string;
  registrationNumber: string;
  principalName: string;
  principalSignatureText: string;
  principalSignatureImage?: string;
  logoUrl: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  academicSessionLabel: string;
  lowStockThreshold: number;
  currency: 'PKR';
  lateFeePerDay: number;
  graceDaysAfterDue: number;
  privacyConsentText: string;
  askAdmissionFeeOnAdd?: boolean;
}

export interface GateScanSettings {
  lateAfterTime: string; // "08:05"
  absentCutoffTime: string; // "09:00"
  departureAfterTime?: string; // "13:30"
  defaultChannel: 'in-app' | 'SMS' | 'WhatsApp';
  templateLanguage: 'English' | 'Urdu' | 'Roman Urdu';
  arrivalTemplateEn: string;
  arrivalTemplateUr: string;
  arrivalTemplateRoman: string;
  departureTemplateEn?: string;
  departureTemplateUr?: string;
  departureTemplateRoman?: string;
  absentTemplateEn: string;
  absentTemplateUr: string;
  absentTemplateRoman: string;
}

export interface ClassSubjectConfig {
  id: string;
  subjectName: string;
  teacherId: string;
  lecturesPerWeek: number;
}

export interface SchoolClass {
  id: string;
  name: string; // Playgroup, Nursery, KG, Class 1 .. Class 10
  order: number;
  sections: string[];
  section?: string;
  session?: string;
  feeStructureId?: string;
  medium?: 'English' | 'Urdu';
  shift?: 'Morning' | 'Evening';
  capacity: number;
  room: string;
  classTeacherId: string;
  subjects: ClassSubjectConfig[];
  archived: boolean;
  hasHistory: boolean;
  archivedAt?: string;
  imageUrl?: string;
}

export interface ClassSection {
  id: string;
  classId: string;
  name: string; // e.g., "A", "B", "C"
  academicYearId: string;
  academicYearName: string;
  classTeacherId: string;
  room: string;
  capacity: number;
  medium: 'English' | 'Urdu';
  shift?: 'Morning' | 'Evening';
  status: 'Active' | 'Archived';
  archivedAt?: string;
  hasHistory?: boolean;
}

export interface StudentDocument {
  id: string;
  title: string;
  fileName: string;
  uploadedAt: string;
}

export interface Student {
  id: string;
  admissionNo: string;
  rollNo: string;
  classId: string;
  section: string;
  fullName: string;
  fatherName: string;
  gender: 'Male' | 'Female';
  dob: string;
  admissionDate: string;
  contact: string;
  emergencyContact: string;
  address: string;
  photoUrl: string;
  // Login Details (preserved logic)
  loginId: string;
  password: string;
  // New extended fields
  bFormCnic: string;
  previousSchool: string;
  siblingIds: string[];
  siblingDiscountPct: number;
  transportRoute: string; // 'None' | 'Route A' | ...
  hostelOpted: boolean;
  medicalNotes: string;
  documents: StudentDocument[];
  parentConsent: boolean;
  parentConsentDate: string;
  faceDescriptor?: number[]; // numeric descriptor vector only, never photo
  faceEnrolledAt?: string;
  status: 'Active' | 'Graduated' | 'Withdrawn';
  leaveReason?: string;
  leftDate?: string;
  hasWhatsApp?: boolean;
  whatsappConsent?: boolean;
}

export interface Teacher {
  id: string;
  employeeId: string;
  photoUrl: string;
  fullName: string;
  department: string;
  subjectSpecialty: string;
  phone: string;
  email: string;
  designation: string;
  employmentType: 'Full-Time' | 'Part-Time' | 'Contract' | 'Support Staff';
  classTeacherOf: string; // classId or ''
  classTeacherSectionId?: string; // ClassSection.id or ''
  // Login Details (preserved logic)
  loginId: string;
  password: string;
  // New fields
  cnic: string;
  qualification: string;
  joiningDate: string;
  documents: StudentDocument[];
  rating: number;
  periodsPerWeek: number;
  resultsAverage: number;
  studentFeedbackScore: number;
  faceDescriptor?: number[];
  faceEnrolledAt?: string;
  status: 'Active' | 'On Leave' | 'Archived';
  bankName?: string;
  accountNumber?: string;
  paymentMethod?: 'Cash' | 'Bank' | 'JazzCash' | 'Easypaisa';
}

export type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Leave';

export interface StudentAttendanceRecord {
  id: string;
  studentId: string;
  classId: string;
  section: string;
  date: string; // YYYY-MM-DD
  academicYearId: string;
  status: AttendanceStatus;
  source: 'Manual' | 'GateScan' | 'FaceMatch' | 'OnlineClass';
  checkInTime?: string;
  checkOutTime?: string;
}

export interface GateScanLog {
  id: string;
  studentId: string;
  admissionNo: string;
  studentName: string;
  className: string;
  timestamp: string;
  timeDisplay: string;
  direction?: 'Entry' | 'Exit';
  status: 'Present' | 'Late' | 'Departed' | 'Duplicate' | 'Unknown';
  alertSent: boolean;
  channel: 'in-app' | 'SMS' | 'WhatsApp';
}

export interface SafetyFollowUp {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  fatherName: string;
  contact: string;
  date: string;
  cutoffTime: string;
  promptText: string;
  responseStatus: 'Pending' | 'Confirmed Leave' | 'Urgent Call Required' | 'Resolved';
  parentResponseNote?: string;
  respondedAt?: string;
  resolvedAt?: string;
}

export interface TeacherAttendanceRecord {
  id: string;
  teacherId: string;
  date: string;
  academicYearId: string;
  checkInTime: string;
  status: 'Present' | 'Late' | 'On Leave';
  notes?: string;
}

export interface LeavePolicy {
  id: string;
  type: 'Casual' | 'Sick' | 'Annual';
  daysPerYear: number;
  carryForward: boolean;
}

export interface LeaveRequest {
  id: string;
  requesterType: 'Teacher' | 'Parent';
  requesterId: string; // teacherId or studentId
  requesterName: string;
  subLabel: string; // Department or Class-Section
  leaveType: 'Casual' | 'Sick' | 'Annual' | 'Student Chhutti';
  fromDate: string;
  toDate: string;
  days: number;
  reason: string;
  academicYearId: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  adminComment?: string;
  createdAt: string;
}

export interface TeacherMeeting {
  id: string;
  title: string;
  date: string;
  time: string;
  venue: string;
  agenda: string;
  status: 'Scheduled' | 'Completed';
  minutes: string;
  notified: boolean;
}

export interface FeeStructureRow {
  id: string;
  classId: string;
  academicYearId: string;
  tuition: number;
  labExam: number;
  transport: number;
  other: number;
  admissionFee?: number;
  registrationFee?: number;
  securityDeposit?: number;
  annualCharges?: number;
  uniformBooks?: number;
}

export interface FeeRecord {
  id: string;
  voucherNo: string;
  studentId: string;
  classId: string;
  academicYearId: string;
  feeType: 'Monthly Tuition' | 'Exam Fee' | 'Annual Charges' | 'Transport' | 'Admission Fee';
  period: string; // e.g., "December 2026"
  tuition: number;
  labExam: number;
  transport: number;
  other: number;
  discount: number;
  lateFine: number;
  totalAmount: number;
  paidAmount: number;
  dueDate: string;
  paidDate?: string;
  paymentMethod?: 'Cash' | 'Bank' | 'Bank transfer' | 'JazzCash' | 'Easypaisa' | 'Cheque';
  status: 'Paid' | 'Pending' | 'Partial';
  // Admission Fee & Receipt details (optional for backwards compatibility)
  admissionFeeAmount?: number;
  registrationFee?: number;
  securityDeposit?: number;
  annualCharges?: number;
  uniformBooks?: number;
  discountReason?: 'Sibling' | 'Staff child' | 'Scholarship' | 'Other';
  discountMode?: 'amount' | 'percent';
  discountInput?: number;
  referenceNo?: string;
  remarks?: string;
  cancelled?: boolean;
  cancelReason?: string;
  cancelledBy?: string;
  cancelledAt?: string;
}

export interface TimetableSlot {
  id: string;
  classId: string;
  section: string;
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';
  periodNumber: number;
  startTime: string;
  endTime: string;
  subject: string;
  teacherId: string;
  room: string;
}

export interface ExamTypeConfig {
  id: string;
  name: string; // Monthly Test, Mid-Term, Final, Practical, Quiz
  weightagePct: number;
}

export interface ExamAssessment {
  id: string;
  title: string;
  examTypeId: string;
  classId: string;
  academicYearId: string;
  date: string;
  totalMarks: number;
  status: 'Draft' | 'Scheduled' | 'Completed' | 'Published';
}

export interface ExamMark {
  id: string;
  examId: string;
  studentId: string;
  classId: string;
  subject: string;
  obtainedMarks: number;
  totalMarks: number;
  locked: boolean;
  remarks?: string;
}

export type ExamPaperStatus =
  | 'Not Started'
  | 'In Progress'
  | 'Submitted'
  | 'Revision Requested'
  | 'Approved'
  | 'Locked'
  | 'Printed'
  | 'Released'
  | 'Checked'
  | 'Archived'
  | 'Planned'
  | 'Drafted'
  | 'Recheck';

export interface PaperRevision {
  id: string;
  version: number;
  timestamp: string;
  actor: string;
  role: string;
  action: string;
  remarks: string;
}

export interface ExamPaperPlan {
  id: string;
  title: string;
  examType: string;
  academicYearId: string;
  startDate: string;
  endDate: string;
  paperDueDate: string;
  classIds: string[];
  status: 'Active' | 'Completed' | 'Archived';
}

export interface PaperAccessLog {
  id: string;
  paperId: string;
  paperLabel: string;
  actor: string;
  role: string;
  action: 'Viewed' | 'Downloaded' | 'Printed' | 'Unlocked' | 'Released' | 'Created' | 'Updated';
  timestamp: string;
  note?: string;
}

export interface PaperPrintRecord {
  id: string;
  paperId: string;
  classId: string;
  subject: string;
  copiesNeeded: number;
  copiesPrinted: number;
  packetLabel: string;
  printedBy: string;
  printedAt: string;
  status: 'Pending' | 'Printed' | 'Dispatched';
}

export interface ExamSeatingPlan {
  id: string;
  planId: string;
  examDate: string;
  startTime: string;
  endTime: string;
  classId: string;
  subject: string;
  roomName: string;
  rollRange: string;
  capacity: number;
  invigilatorTeacherId: string;
  attendancePresent?: number;
  attendanceAbsent?: number;
  answerSheetsIssued?: number;
  answerSheetsCollected?: number;
}

export interface ExamDayIncident {
  id: string;
  planId: string;
  examDate: string;
  roomName: string;
  studentId?: string;
  studentName?: string;
  severity: 'Low' | 'Medium' | 'High';
  description: string;
  actionTaken: string;
  reportedBy: string;
  reportedAt: string;
}

export interface CheckerAssignment {
  id: string;
  paperId: string;
  classId: string;
  subject: string;
  checkerTeacherId: string;
  assignedAt: string;
  dueDate: string;
  totalScripts: number;
  checkedScripts: number;
  status: 'Assigned' | 'In Progress' | 'Completed' | 'Marks Synced';
}

export interface RecheckRequest {
  id: string;
  examId: string;
  classId: string;
  studentId: string;
  studentName: string;
  subject: string;
  oldMarks: number;
  newMarks?: number;
  totalMarks: number;
  reason: string;
  status: 'Pending' | 'In Review' | 'Updated' | 'No Change';
  reviewerRemarks?: string;
  parentNotified: boolean;
  requestedAt: string;
  resolvedAt?: string;
}

export interface PaperSettings {
  defaultTotalMarks: number;
  defaultDurationMins: number;
  allowSetsABC: boolean;
  requireModerationBeforeLock: boolean;
  autoWatermarkOnPrint: boolean;
  enablePastPapersForStudents: boolean;
  lateSubmissionAlertHours: number;
}

export interface ExamPaperRecord {
  id: string;
  examId: string;
  paperPlanId?: string;
  classId: string;
  subject: string;
  setterTeacherId: string;
  status: ExamPaperStatus;
  setVariant?: 'Set A' | 'Set B' | 'Set C';
  dueDate?: string;
  durationMins?: number;
  totalMarks?: number;
  fileName?: string;
  syllabusChecklistOk?: boolean;
  moderationRemarks?: string;
  lockedBy?: string;
  lockedAt?: string;
  pastPaperReleased?: boolean;
  revisions?: PaperRevision[];
  releaseAt?: string;
  printCount: number;
  questionsText: string;
}

export interface OnlineClassSession {
  id: string;
  title: string;
  classId: string;
  section: string;
  subject: string;
  teacherId: string;
  scheduledDate: string;
  scheduledTime: string;
  roomCode: string;
  status: 'Scheduled' | 'Live' | 'Ended';
  joinedStudentIds: string[];
}

export interface NoticeItem {
  id: string;
  title: string;
  body: string;
  audience: 'All' | 'Teachers' | 'Parents' | string; // or classId
  scheduledFor: string;
  attachmentName?: string;
  readCount: number;
  createdAt: string;
}

export interface CommunicationLog {
  id: string;
  recipientLabel: string;
  channel: 'in-app' | 'SMS' | 'WhatsApp';
  templateName: string;
  message: string;
  sentAt: string;
  status: 'Delivered' | 'Queued';
}

export interface HomeworkDigestItem {
  id: string;
  classId: string;
  section: string;
  date: string;
  entries: { subject: string; task: string }[];
  sentAt6PM: boolean;
}

export type CertificateDesignStyle =
  | 'navy-gold-wave'
  | 'burgundy-arch'
  | 'emerald-wave'
  | 'charcoal-crimson'
  | 'geometric-red-navy'
  | 'vintage-lace'
  | 'cobalt-modern'
  | 'classic-crest'
  | 'royal-sapphire-crest'
  | 'ivory-gold-filigree'
  | 'teal-copper-horizon'
  | 'obsidian-platinum'
  | 'imperial-maroon-gold'
  | 'forest-laurel-classic'
  | 'midnight-starlight'
  | 'rosewood-ivory-diploma'
  | 'azure-ribbon-modern'
  | 'amber-bronze-medallion'
  | 'slate-emerald-minimal'
  | 'pearl-navy-academic';

export interface CertificateTemplate {
  id: string;
  name: string;
  subtitle?: string;
  forRole: 'Students' | 'Teachers';
  layout: 'A4 Portrait' | 'A4 Landscape' | '4x4 Square';
  bodyTemplate: string;
  accentColor: string;
  designStyle?: CertificateDesignStyle;
}

export interface IssuedCertificate {
  id: string;
  serialNo: string;
  templateId: string;
  templateName: string;
  studentId: string;
  studentName: string;
  className: string;
  issuedDate: string;
  remarks: string;
}

export interface TaxSlab {
  id: string;
  label: string;
  minMonthly: number;
  maxMonthly: number;
  pct: number;
}

export interface PayrollSettings {
  incomeTaxPct: number;
  eobiFixed: number;
  latePenaltyPerDay: number;
  freeLateDaysAllowed: number;
  daysInMonth?: number;
  lateToAbsentRatio?: number;
  freeLeavesPerMonth?: number;
  eobiPct?: number;
  pfPct?: number;
  taxSlabs?: TaxSlab[];
  departments?: string[];
}

export interface StaffSalarySetup {
  id: string;
  staffId: string; // teacher.id or extra staff id
  staffName: string;
  role: string;
  department?: string;
  joiningDate?: string;
  employmentType?: string;
  status?: 'Active' | 'On Leave' | 'Left';
  photoUrl?: string;
  basicSalary: number;
  allowances: number;
  houseRent?: number;
  medical?: number;
  transport?: number;
  costOfLiving?: number;
  inchargeAllowance?: number;
  extraDuty?: number;
  deductions: number;
  providentFund?: number;
  otherDeduction?: number;
  advanceLoanInstallment: number;
  salaryType: 'Monthly' | 'Hourly' | 'Contract';
  bankName?: string;
  accountNumber?: string;
  paymentMethod?: 'Cash' | 'Bank' | 'JazzCash' | 'Easypaisa';
  archived: boolean;
  incrementHistory: { date: string; previousNet: number; newNet: number; note: string }[];
}

export interface PayrollRunRow {
  id: string;
  month: string; // "2026-12"
  staffId: string;
  staffName: string;
  role: string;
  basic: number;
  allowances: number;
  houseRent?: number;
  medical?: number;
  transport?: number;
  costOfLiving?: number;
  inchargeAllowance?: number;
  extraDuty?: number;
  attendanceDeduction: number;
  loanDeduction: number;
  taxEobiDeduction: number;
  eobiDeduction?: number;
  pfDeduction?: number;
  taxDeduction?: number;
  otherDeduction?: number;
  presentDays?: number;
  lateDays?: number;
  absentDays?: number;
  leaveDays?: number;
  bonus: number;
  netPayable: number;
  status: 'Draft' | 'Approved' | 'Locked' | 'Paid';
  paidAt?: string;
  paymentMethod?: 'Cash' | 'Bank' | 'JazzCash' | 'Easypaisa';
  unlockReason?: string;
  unlockedBy?: string;
  unlockedAt?: string;
  notes?: string;
}

export interface SalaryAdvanceLoan {
  id: string;
  staffId: string;
  staffName: string;
  type: 'Advance' | 'Loan';
  requestedAmount: number;
  approvedAmount: number;
  monthlyInstallment: number;
  balanceRemaining: number;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Settled';
  requestedAt: string;
  decidedAt?: string;
}

export interface PayrollAdjustment {
  id: string;
  month: string;
  staffId: string;
  staffName: string;
  category: 'Bonus' | 'Increment' | 'Arrears' | 'Overtime';
  amount: number;
  note: string;
  createdAt: string;
}

export interface FinalSettlementRecord {
  id: string;
  staffId: string;
  staffName: string;
  lastWorkingDate: string;
  pendingDaysPay: number;
  noticeDeduction: number;
  loanRecovery: number;
  bonusOrLeaveEncashment: number;
  netSettlement: number;
  status: 'Settled';
  settledAt: string;
  notes: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  sku: string;
  category: 'IT & Lab' | 'Furniture' | 'Books & Library' | 'Sports' | 'Stationery' | 'Transport';
  location: string;
  custodian: string;
  quantity: number;
  unitCost: number;
}

export interface InventoryAllocation {
  id: string;
  itemId: string;
  itemName: string;
  assignedTo: string; // room / teacher / department
  quantity: number;
  allocatedDate: string;
  returnedDate?: string;
  status: 'Allocated' | 'Returned';
}

export interface SupplierPurchase {
  id: string;
  supplierName: string;
  phone: string;
  itemName: string;
  quantity: number;
  totalCost: number;
  date: string;
}

export type SocialFormatId =
  | 'ig-post'
  | 'ig-story'
  | 'fb-post'
  | 'fb-cover'
  | 'yt-thumb'
  | 'print-a4'
  | 'banner-3x1'
  | 'carousel';

export type SocialCategory =
  | 'Admissions'
  | 'Results & Toppers'
  | 'Notices & Holidays'
  | 'Events'
  | 'Special Days'
  | 'Wishes'
  | 'Achievements'
  | 'Hiring'
  | 'Motivational'
  | "Parents' Info";

export type SocialPatternId =
  | 'none'
  | 'geometric-grid'
  | 'arch-crescent'
  | 'campus-waves'
  | 'gold-frame'
  | 'emerald-stripes'
  | 'navy-dots'
  | 'scholar-border';

export interface SocialTemplate {
  id: string;
  name: string;
  category: SocialCategory;
  language: 'English' | 'Urdu' | 'Bilingual';
  format: SocialFormatId;
  size: 'Square' | 'Story' | 'Landscape';
  headline: string;
  subheadline: string;
  bodyText: string;
  urduHeadline?: string;
  urduBody?: string;
  bgGradient: string;
  accentColor: string;
  textColor: string;
  pattern: SocialPatternId;
  badgeText?: string;
}

export interface SocialCarouselSlide {
  id: string;
  slideNumber: number;
  title: string;
  subtitle: string;
  body: string;
  urduTitle?: string;
  urduBody?: string;
  bgGradient: string;
  accentColor: string;
  textColor: string;
}

export interface SocialDesignRecord {
  id: string;
  title: string;
  prompt: string;
  folder: string;
  tags: string[];
  format: SocialFormatId;
  category: SocialCategory;
  language: 'English' | 'Urdu' | 'Bilingual';
  headline: string;
  subheadline: string;
  bodyText: string;
  urduHeadline?: string;
  urduBody?: string;
  badgeText?: string;
  bgGradient: string;
  accentColor: string;
  textColor: string;
  pattern: SocialPatternId;
  bgImageUrl?: string;
  overlayOpacity: number;
  photoUrl?: string;
  photoUrls?: string[];
  collageLayout?: '2-col' | '3-grid' | '4-grid' | 'hero-top';
  includeLogo: boolean;
  includeContactStrip: boolean;
  includeQr: boolean;
  qrUrl?: string;
  logoScale: number;
  logoOffsetX: number;
  logoOffsetY: number;
  photoScale: number;
  photoOffsetX: number;
  photoOffsetY: number;
  headlineSize: number;
  bodySize: number;
  slides?: SocialCarouselSlide[];
  caption: string;
  hashtags: string[];
  whatsappText: string;
  status: 'Draft' | 'Pending Approval' | 'Approved' | 'Scheduled' | 'Posted';
  scheduledDate?: string;
  scheduledTime?: string;
  scheduledChannel?: 'Instagram' | 'Facebook' | 'WhatsApp' | 'YouTube' | 'Noticeboard';
  principalComment?: string;
  approvedBy?: string;
  approvedAt?: string;
  postLink?: string;
  postedDate?: string;
  engagement?: {
    likes: number;
    comments: number;
    shares: number;
  };
  studentIds?: string[];
  eventDate?: string;
  variationLabel?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SocialMediaAsset {
  id: string;
  name: string;
  category: 'Campus' | 'Events' | 'Portraits' | 'Logos' | 'Backgrounds' | 'Other';
  url: string;
  sizeLabel?: string;
  uploadedAt: string;
  tags: string[];
}

export interface SocialCampaignRecord {
  id: string;
  title: string;
  prompt: string;
  category: SocialCategory;
  status: 'Draft' | 'Active' | 'Completed';
  designIds: string[];
  whatsappBroadcast: string;
  reelHook?: string;
  createdAt: string;
}

export interface SocialHistoryItem {
  id: string;
  prompt: string;
  format: SocialFormatId;
  title: string;
  createdAt: string;
  designId?: string;
}

export interface SocialCalendarEntry {
  id: string;
  date: string;
  title: string;
  kind: 'National Day' | 'Religious' | 'School Event' | 'Planned Post';
  category: SocialCategory;
  defaultPrompt: string;
  designId?: string;
  editable?: boolean;
}

export interface SocialBrandKit {
  brandVoice: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  typography: string;
  website: string;
  phone: string;
  address: string;
  featuredTagline?: string;
  brandingSaved?: boolean;
  defaultHashtags: string;
}

export interface SocialAiConfig {
  provider: 'Gemini Server Proxy' | 'Local Template Engine' | 'Anthropic Claude' | 'OpenRouter' | 'Custom AI Gateway';
  providerDisplayName?: string;
  chatModel: string;
  imageProvider?: 'Google Gemini (Free)' | 'Gemini Server Proxy' | 'Local Canvas Renderer';
  imageModel: string;
  endpoint: string;
  imageEndpoint?: string;
  updatedAt: string;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  role: string;
  action: string;
  details: string;
}

export interface SchoolDatabase {
  settings: SchoolSettings;
  gateSettings: GateScanSettings;
  payrollSettings: PayrollSettings;
  academicYears: AcademicYear[];
  roleUsers: RoleUser[];
  classes: SchoolClass[];
  sections: ClassSection[];
  students: Student[];
  teachers: Teacher[];
  studentAttendance: StudentAttendanceRecord[];
  gateScanLogs: GateScanLog[];
  teacherAttendance: TeacherAttendanceRecord[];
  leavePolicies: LeavePolicy[];
  leaveRequests: LeaveRequest[];
  meetings: TeacherMeeting[];
  feeStructures: FeeStructureRow[];
  fees: FeeRecord[];
  timetable: TimetableSlot[];
  examTypes: ExamTypeConfig[];
  exams: ExamAssessment[];
  examMarks: ExamMark[];
  examPapers: ExamPaperRecord[];
  onlineClasses: OnlineClassSession[];
  notices: NoticeItem[];
  commLogs: CommunicationLog[];
  homeworkDigests: HomeworkDigestItem[];
  certificateTemplates: CertificateTemplate[];
  issuedCertificates: IssuedCertificate[];
  salarySetups: StaffSalarySetup[];
  payrollRuns: PayrollRunRow[];
  inventoryItems: InventoryItem[];
  inventoryAllocations: InventoryAllocation[];
  purchases: SupplierPurchase[];
  socialTemplates: SocialTemplate[];
  socialSavedDesigns?: SocialDesignRecord[];
  socialHistory?: SocialHistoryItem[];
  socialCalendar?: SocialCalendarEntry[];
  socialMediaAssets?: SocialMediaAsset[];
  socialCampaigns?: SocialCampaignRecord[];
  socialEmptyInitialized?: boolean;
  socialBrandKit?: SocialBrandKit;
  socialAiConfig?: SocialAiConfig;
  activityLogs: ActivityLogEntry[];
  safetyFollowUps?: SafetyFollowUp[];
  advanceRequests?: SalaryAdvanceLoan[];
  payrollAdjustments?: PayrollAdjustment[];
  finalSettlements?: FinalSettlementRecord[];
  paperPlans?: ExamPaperPlan[];
  paperAccessLogs?: PaperAccessLog[];
  paperPrintRecords?: PaperPrintRecord[];
  examSeatingPlans?: ExamSeatingPlan[];
  examIncidents?: ExamDayIncident[];
  checkerAssignments?: CheckerAssignment[];
  recheckRequests?: RecheckRequest[];
  paperSettings?: PaperSettings;
  // Student Portal shared extensions (optional for backwards compatibility)
  studentAssignments?: StudentAssignment[];
  studentResources?: StudentResourceItem[];
  studentDatesheet?: StudentDatesheetEntry[];
  studentMeetings?: StudentMeetingRequest[];
  studentCertRequests?: StudentCertificateRequest[];
  studentMessages?: StudentMessageItem[];
  studentCorrectionRequests?: StudentCorrectionRequest[];
  studentPortalReadNotices?: Record<string, string[]>;
  studentPortalPrefs?: Record<string, StudentPortalPreferences>;
  studentOnlineAttendance?: Record<string, string[]>;
  // Teacher Portal shared extensions (optional for backwards compatibility)
  teacherLessonPlans?: TeacherLessonPlan[];
  teacherStudentRemarks?: TeacherStudentRemark[];
  teacherMessages?: TeacherMessageItem[];
  teacherCertRecommendations?: Record<string, TeacherCertRecommendation>;
  teacherPortalPrefs?: Record<string, TeacherPortalPreferences>;
  teacherPortalReadNotices?: Record<string, string[]>;
  teacherCorrectionRequests?: TeacherProfileCorrection[];
  teacherReportCardDrafts?: TeacherReportCardDraft[];
  teacherAttendanceRemarks?: Record<string, string>;
  teacherAttendanceSources?: Record<string, 'Scanned' | 'Manual'>;
  teacherOnlineRecordings?: Record<string, string>;
  teacherOnlineAttendees?: Record<string, string[]>;
  teacherTimetableSubstitutions?: Record<string, string>;
  teacherAssignmentMeta?: Record<string, { status?: 'Active' | 'Checked' | 'Overdue'; published?: boolean; notSubmittedIds?: string[]; remindedIds?: string[] }>;
  // Missed Gate Scan Alerts
  missedScanSettings?: MissedScanSettings;
  missedScanAlerts?: MissedScanAlert[];
  // Teacher Paper Generator
  paperGenPapers?: PaperGenDocument[];
  paperGenQuestions?: PaperGenBankQuestion[];
  paperGenTemplates?: PaperGenTemplate[];
  paperGenShared?: PaperGenSharedItem[];
  paperGenNotifications?: PaperGenNotification[];
  paperGenPrintLogs?: PaperGenPrintLog[];
  // Library & WhatsApp Demo Modules
  library?: LibraryDatabase;
  whatsapp?: WhatsAppDatabase;
}

export interface StudentAssignmentSubmission {
  submittedAt: string;
  status: 'Submitted' | 'Late' | 'Graded';
  textAnswer: string;
  fileName?: string;
  fileSizeLabel?: string;
  fileDataUrl?: string;
  marks?: number;
  feedback?: string;
  gradedAt?: string;
}

export interface StudentAssignment {
  id: string;
  classId: string;
  section: string;
  subject: string;
  title: string;
  teacherId: string;
  teacherName: string;
  dueDate: string;
  totalMarks: number;
  instructions: string;
  attachments: { name: string; type: string; sizeLabel: string }[];
  createdAt: string;
  submissions: Record<string, StudentAssignmentSubmission>;
}

export interface StudentResourceItem {
  id: string;
  classId: string;
  section: string;
  subject: string;
  title: string;
  type: 'Notes' | 'Syllabus' | 'Worksheet' | 'Video';
  url: string;
  fileName?: string;
  description: string;
  uploadedBy: string;
  uploadedAt: string;
  sizeLabel?: string;
}

export interface StudentDatesheetEntry {
  id: string;
  examId: string;
  examTitle: string;
  classId: string;
  date: string;
  day: string;
  startTime: string;
  endTime: string;
  subject: string;
  room: string;
  syllabusNote: string;
}

export interface StudentMeetingRequest {
  id: string;
  studentId: string;
  studentName: string;
  classLabel: string;
  teacherId: string;
  teacherName: string;
  date: string;
  timeSlot: string;
  topic: string;
  mode: 'In-Person' | 'Online';
  status: 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled';
  remarks?: string;
  createdAt: string;
}

export interface StudentCertificateRequest {
  id: string;
  studentId: string;
  studentName: string;
  classLabel: string;
  certType: 'Bonafide' | 'Character' | 'Leaving';
  reason: string;
  copies: number;
  status: 'Requested' | 'Approved' | 'Ready' | 'Issued';
  remarks?: string;
  requestedAt: string;
  updatedAt: string;
}

export interface StudentMessageItem {
  id: string;
  studentId: string;
  channel: 'Class Teacher' | 'School Office' | 'Complaint / Suggestion';
  sender: 'student' | 'school';
  senderName: string;
  text: string;
  timestamp: string;
  read: boolean;
}

export interface StudentCorrectionRequest {
  id: string;
  studentId: string;
  studentName: string;
  fieldLabel: string;
  currentValue: string;
  requestedValue: string;
  reason: string;
  status: 'Pending' | 'Reviewed';
  createdAt: string;
}

export interface StudentPortalPreferences {
  inAppAlerts: boolean;
  smsAlerts: boolean;
  whatsappAlerts: boolean;
  bloodGroup?: string;
  lostCardReportedAt?: string;
  activeSessions?: { id: string; device: string; location: string; lastActive: string; current?: boolean }[];
}

export interface TeacherLessonPlan {
  id: string;
  teacherId: string;
  classId: string;
  section: string;
  subject: string;
  weekLabel: string;
  periodType: 'Weekly' | 'Monthly';
  topic: string;
  objectives: string;
  syllabusPct: number;
  status: 'Planned' | 'Done' | 'Delayed';
  approvalStatus: 'Draft' | 'Pending Approval' | 'Approved';
  updatedAt: string;
}

export interface TeacherStudentRemark {
  id: string;
  teacherId: string;
  studentId: string;
  studentName: string;
  classId: string;
  classLabel: string;
  category: 'Discipline' | 'Achievement' | 'Health' | 'Counselling';
  visibility: 'Private' | 'Class teacher only' | 'Admin';
  note: string;
  createdAt: string;
}

export interface TeacherMessageItem {
  id: string;
  teacherId: string;
  threadType: 'Parent' | 'Admin Office';
  studentId?: string;
  recipientLabel: string;
  sender: 'teacher' | 'other';
  senderName: string;
  text: string;
  timestamp: string;
  read: boolean;
}

export interface TeacherCertRecommendation {
  requestId: string;
  teacherId: string;
  teacherName: string;
  note: string;
  recommendedAt: string;
  forwardedToAdmin: boolean;
}

export interface TeacherPortalPreferences {
  inAppAlerts: boolean;
  smsAlerts: boolean;
  whatsappAlerts: boolean;
  leaveAlerts: boolean;
  faceConsent: boolean;
  qrConsent: boolean;
  lostCardReportedAt?: string;
  activeSessions?: { id: string; device: string; location: string; lastActive: string; current?: boolean }[];
}

export interface TeacherProfileCorrection {
  id: string;
  teacherId: string;
  teacherName: string;
  fieldLabel: string;
  currentValue: string;
  requestedValue: string;
  reason: string;
  status: 'Pending' | 'Reviewed';
  createdAt: string;
}

export interface TeacherReportCardDraft {
  id: string;
  examId: string;
  studentId: string;
  classId: string;
  teacherId: string;
  remarks: string;
  behaviorGrade: 'A+' | 'A' | 'B+' | 'B' | 'C';
  status: 'Draft' | 'Submitted to Admin' | 'Published';
  updatedAt: string;
}

// ============================================================================
// MISSED GATE SCAN ALERT TYPES
// ============================================================================
export interface MissedScanSettings {
  enabled: boolean;
  cutoffTime: string; // e.g. "09:00"
  reminderMinutes: number; // default 30
  schoolDays: string[]; // ['Monday'..'Saturday']
  holidays: string[]; // ISO dates
  providerName: 'Mock Simulator' | 'Twilio SMS' | 'WhatsApp Cloud API' | 'Jazz Business SMS';
  providerConnected: boolean;
  providerSenderId: string;
  allowInExports: boolean;
  defaultLanguage: 'English' | 'Urdu';
}

export type MissedScanStatus = 'Awaiting' | 'Leave informed' | 'Emergency' | 'Resolved';

export interface MissedScanAlert {
  id: string;
  studentId: string;
  studentName: string;
  classId: string;
  classLabel: string;
  section: string;
  guardianName: string;
  guardianPhone: string;
  date: string; // YYYY-MM-DD
  cutoffTime: string;
  alertSentAt: string; // display e.g. "09:00 AM"
  reminderSentAt?: string;
  noReplyAfterReminder?: boolean;
  consentStatus: 'Consented' | 'Consent pending' | 'Withdrawn';
  consentSignature?: string;
  consentDate?: string;
  lastGateScan?: string;
  parentReply?: 'Pending' | 'Haan, bimaar hai' | 'Nahi! Gaya tha';
  parentReplyReason?: 'Bimaar' | 'Family kaam' | 'Safar' | 'Other';
  parentReplyNote?: string;
  parentReplyAt?: string;
  medicalNoteName?: string;
  status: MissedScanStatus;
  emergencyStage?: 'Called' | 'Reached parent' | 'Student located' | 'Escalated to principal';
  emergencyNotes?: string;
  arrivedLaterAt?: string;
  teacherRemark?: string;
  resolvedReason?: string;
  resolvedBy?: string;
  resolvedAt?: string;
  resolvedOutcome?: string;
  notes?: string;
  principalNotified?: boolean;
  teacherNotified?: boolean;
}

// ============================================================================
// TEACHER PAPER GENERATOR TYPES
// ============================================================================
export type PaperGenStatus =
  | 'Draft'
  | 'Submitted'
  | 'Approved'
  | 'Returned'
  | 'Locked'
  | 'Released for print'
  | 'Archived';

export type PaperQuestionType =
  | 'MCQ'
  | 'Short'
  | 'Long'
  | 'Diagram'
  | 'FillBlanks'
  | 'TrueFalse'
  | 'Match'
  | 'Numerical'
  | 'Essay'
  | 'Comprehension';

export interface PaperGenBankQuestion {
  id: string;
  classId: string;
  subject: string;
  chapter: string;
  topic: string;
  type: PaperQuestionType;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  bloom: 'Knowledge' | 'Understanding' | 'Application';
  marks: number;
  language: 'English' | 'Urdu' | 'Bilingual';
  text: string;
  options?: string[]; // 4 MCQ choices
  correctOptionIndex?: number;
  answerKey: string;
  markingScheme: string;
  source: 'Own Bank' | 'Admin Shared' | 'Past Paper';
  sourceYear?: string;
  diagramUrl?: string;
  reviewedByHOD?: boolean;
  aiReviewed?: boolean;
  usedCount: number;
  lastUsedDate?: string;
  ownerTeacherId: string;
  deleted?: boolean;
}

export interface PaperGenSection {
  id: string;
  code: string; // A, B, C, D
  title: string;
  type: PaperQuestionType;
  attemptCount: number;
  totalCount: number;
  marksPerQuestion: number;
  choiceRule: string;
  questionIds: string[];
  customQuestions: PaperGenBankQuestion[];
}

export interface PaperGenChapterWeight {
  chapter: string;
  marks: number;
}

export interface PaperGenVersion {
  version: number;
  timestamp: string;
  actor: string;
  summary: string;
  snapshotTotalMarks: number;
  snapshotSectionCount: number;
}

export interface PaperGenLayoutConfig {
  fontSize: number;
  lineSpacing: 'compact' | 'normal' | 'relaxed';
  answerSpace: 'lines' | 'blank' | 'none';
  mcqColumns: 1 | 2;
  headerStyle: 'classic' | 'compact' | 'modern';
  watermarkText: string;
}

export interface PaperGenDocument {
  id: string;
  title: string;
  teacherId: string;
  teacherName: string;
  classId: string;
  section: string;
  classLabel: string;
  subject: string;
  examType: 'Monthly test' | 'Mid-term' | 'Final term' | 'Pre-board' | 'Weekly quiz';
  term: string;
  examDate: string;
  timeAllowedMins: number;
  totalMarks: number;
  passingMarks: number;
  medium: 'English' | 'Urdu' | 'Bilingual';
  instructions: string[];
  includeSetB: boolean;
  sections: PaperGenSection[];
  chapterWeights: PaperGenChapterWeight[];
  difficultyMix: { easy: number; medium: number; hard: number };
  bloomMix: { knowledge: number; understanding: number; application: number };
  layout: PaperGenLayoutConfig;
  status: PaperGenStatus;
  reviewerComment?: string;
  submitNote?: string;
  releaseAt?: string;
  createdAt: string;
  updatedAt: string;
  versions: PaperGenVersion[];
}

export interface PaperGenTemplate {
  id: string;
  name: string;
  description: string;
  examType: PaperGenDocument['examType'];
  totalMarks: number;
  timeAllowedMins: number;
  sections: Omit<PaperGenSection, 'questionIds' | 'customQuestions'>[];
  ownerRole: 'Admin' | 'Teacher';
  ownerTeacherId?: string;
}

export interface PaperGenSharedItem {
  id: string;
  title: string;
  kind: 'Past Paper' | 'Syllabus' | 'Instructions' | 'Deadline';
  subject: string;
  classLabel: string;
  dueDate?: string;
  description: string;
  sharedBy: string;
  sharedAt: string;
}

export interface PaperGenNotification {
  id: string;
  teacherId: string;
  title: string;
  message: string;
  kind: 'approved' | 'returned' | 'deadline' | 'released' | 'unlocked' | 'submitted';
  createdAt: string;
  read: boolean;
}

export interface PaperGenPrintLog {
  id: string;
  paperId: string;
  paperTitle: string;
  user: string;
  date: string;
  copies: number;
  action: 'Print' | 'PDF Download';
}


