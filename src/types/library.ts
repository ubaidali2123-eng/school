export type LibraryMemberType = 'Student' | 'Teacher' | 'Staff';
export type LibraryCopyStatus = 'Available' | 'Issued' | 'Overdue' | 'Reserved' | 'Lost' | 'Damaged' | 'Withdrawn';
export type LibraryBookCondition = 'New' | 'Good' | 'Fair' | 'Damaged' | 'Lost';
export type LibraryLanguage = 'English' | 'Urdu' | 'Bilingual';
export type LibraryFineResolution = 'None' | 'Paid Now' | 'Added to Voucher' | 'Waived';

export interface LibraryBorrowRule {
  memberType: LibraryMemberType;
  maxBooks: number;
  loanDays: number;
  maxRenewals: number;
  graceDays: number;
}

export interface LibraryDefaults {
  borrowRules: Record<LibraryMemberType, LibraryBorrowRule>;
  finePerDayPKR: number;
  maxFinePerBookPKR: number;
  lostBookProcessingFeePKR: number;
  damagedBookChargePercent: number;
  openTime: string;
  closeTime: string;
  workingDays: string;
  holidays: string; // comma-separated dates or note
  defaultLanguage: LibraryLanguage;
  shelfCodeFormat: string; // e.g., "SHELF-A1"
  accessionNumberFormat: string; // e.g., "LIB-0001"
  updatedAt?: string;
}

export interface LibrarySettings {
  memberCardFormat: 'Standard CR80' | 'Pocket Fold' | 'Digital Only';
  cardIncludePhoto: boolean;
  cardIncludeBarcode: boolean;
  cardIncludeQR: boolean;
  cardPrintLayout: 'Single' | '8 per A4' | '10 per A4';
  labelSize: '50x25mm' | '60x30mm' | '70x35mm';
  labelFields: {
    title: boolean;
    accessionNo: boolean;
    author: boolean;
    shelfCode: boolean;
    category: boolean;
    schoolName: boolean;
  };
  issueReturnRoles: string[]; // e.g., ['Admin', 'Principal', 'Librarian']
  fineWaiveRoles: string[];
  allowReservations: boolean;
  allowReferenceIssue: boolean;
  blockOnPendingLibraryFine: boolean;
  blockOnPendingSchoolFees: boolean;
  overdueReminderChannels: {
    inApp: boolean;
    smsDemo: boolean;
    whatsappDemo: boolean;
  };
  remindOneDayBeforeDue: boolean;
  reminderLanguage: 'English' | 'Urdu' | 'Bilingual';
  fineReceiptHeaderNote: string;
  fineReceiptFooterNote: string;
  showSchoolLogoOnPrint: boolean;
  updatedAt?: string;
}

export interface LibraryCategory {
  id: string;
  name: string;
  code: string;
  parentId?: string;
  shelfRack: string;
  status: 'Active' | 'Inactive';
  order: number;
}

export interface LibraryBookCopy {
  id: string;
  bookId: string;
  accessionNo: string; // LIB-0001
  barcode: string;
  status: LibraryCopyStatus;
  condition: LibraryBookCondition;
  shelfLocation: string;
  purchaseDate: string;
  statusReason?: string;
}

export interface LibraryBook {
  id: string;
  title: string;
  authors: string;
  publisher: string;
  edition: string;
  year: number;
  isbn: string;
  language: LibraryLanguage;
  categoryId: string;
  subCategoryId?: string;
  pricePKR: number;
  purchaseDate: string;
  vendor: string;
  shelfLocation: string;
  pages: number;
  description: string;
  coverUrl?: string;
  coverColor: string;
  condition: LibraryBookCondition;
  isReference?: boolean;
  createdAt: string;
}

export interface LibraryIssueRecord {
  id: string;
  bookId: string;
  copyId: string;
  accessionNo: string;
  bookTitle: string;
  memberType: LibraryMemberType;
  memberId: string;
  memberName: string;
  memberClassOrDept: string;
  memberRollOrCode: string;
  guardianContact?: string;
  issueDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  returnDate?: string; // YYYY-MM-DD
  renewCount: number;
  status: 'Issued' | 'Returned' | 'Overdue' | 'Lost' | 'Damaged';
  returnCondition?: LibraryBookCondition;
  daysLate: number;
  fineAmountPKR: number;
  fineResolution: LibraryFineResolution;
  fineWaiveReason?: string;
  fineReceiptNo?: string;
  issuedBy: string;
  returnedTo?: string;
  notes?: string;
}

export interface LibraryReservation {
  id: string;
  bookId: string;
  bookTitle: string;
  memberType: LibraryMemberType;
  memberId: string;
  memberName: string;
  memberClassOrDept: string;
  reservedAt: string;
  status: 'Waiting' | 'Notified' | 'Fulfilled' | 'Cancelled';
  notifiedAt?: string;
}

export interface LibraryDatabase {
  defaults: LibraryDefaults;
  settings: LibrarySettings;
  categories: LibraryCategory[];
  books: LibraryBook[];
  copies: LibraryBookCopy[];
  issues: LibraryIssueRecord[];
  reservations: LibraryReservation[];
  nextAccessionSeq: number;
}
