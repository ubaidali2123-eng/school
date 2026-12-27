import React, { useState, useEffect } from 'react';
import { AlertTriangle, UserPlus, FileText, Trash2 } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { Student, StudentDocument, FeeRecord } from '../../types/school';
import { formatPKR, todayISO } from '../../utils/formatters';
import { ProfilePhotoPicker } from '../../components/ProfilePhotoPicker';
import {
  formatClassSection,
  getActiveSectionsForClass,
  getSectionStudents,
} from '../../utils/sections';
import {
  AdmissionFeeCard,
  AdmissionFeeDraft,
  AdmissionFeeReceiptModal,
  AdmissionFeeSuccessBanner,
  buildAdmissionFeeRecord,
  computeAdmissionFeeTotals,
  createDefaultAdmissionFeeDraft,
  validateAdmissionFeeDraft,
} from '../../components/AdmissionFeeCard';

export const AddStudentPage: React.FC = () => {
  const { db, setDb, session, currentAcademicYear, logActivity } = useSchool();
  const canCollectFee =
    session?.portal === 'admin' &&
    ['Admin', 'Principal', 'Accountant'].includes(session.subRoleLabel);
  const showAdmissionFeeCard = canCollectFee && db.settings.askAdmissionFeeOnAdd !== false;
  const activeClasses = db.classes
    .filter((c) => !c.archived)
    .slice()
    .sort((a, b) => a.order - b.order);

  const defaultClassId = activeClasses.find((c) => c.id === 'cls-8')?.id || activeClasses[0]?.id || '';
  const [classId, setClassId] = useState(defaultClassId);
  const selectedClass = db.classes.find((c) => c.id === classId);
  const classSections = getActiveSectionsForClass(db, classId, currentAcademicYear?.id);
  const [section, setSection] = useState(() => classSections[0]?.name || '');
  const [rollNo, setRollNo] = useState('17');
  const [formError, setFormError] = useState('');
  const [fullName, setFullName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female'>('Male');
  const [dob, setDob] = useState('2012-05-15');
  const [admissionDate, setAdmissionDate] = useState(todayISO());
  const [contact, setContact] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [address, setAddress] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');

  // Login Details (preserved existing logic)
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [loginManual, setLoginManual] = useState(false);

  // Extended fields
  const [bFormCnic, setBFormCnic] = useState('');
  const [previousSchool, setPreviousSchool] = useState('');
  const [siblingId, setSiblingId] = useState('');
  const [siblingDiscountPct, setSiblingDiscountPct] = useState(0);
  const [transportRoute, setTransportRoute] = useState('None');
  const [hostelOpted, setHostelOpted] = useState(false);
  const [medicalNotes, setMedicalNotes] = useState('');
  const [documents, setDocuments] = useState<StudentDocument[]>([]);
  const [parentConsent, setParentConsent] = useState(false);
  const [parentConsentDate, setParentConsentDate] = useState(todayISO());
  const [successInfo, setSuccessInfo] = useState('');
  const [admissionFeeDraft, setAdmissionFeeDraft] = useState<AdmissionFeeDraft>(() =>
    createDefaultAdmissionFeeDraft(db.feeStructures, defaultClassId, false)
  );
  const [feeError, setFeeError] = useState('');
  const [lastSavedFee, setLastSavedFee] = useState<FeeRecord | null>(null);
  const [lastSavedStudent, setLastSavedStudent] = useState<{
    name: string;
    admissionNo: string;
    classLabel: string;
  } | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  // Auto-generate Login ID & Password unless manually overridden (existing logic preserved)
  useEffect(() => {
    if (loginManual) return;
    const cleanFirst = fullName.trim().split(/\s+/)[0]?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'student';
    const num = db.students.length + 1001;
    setLoginId(`stu.${cleanFirst}${num}`);
    setPassword(`Stu@${num}`);
  }, [fullName, db.students.length, loginManual]);


  const handleDocAdd = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDocuments((prev) => [
      ...prev,
      {
        id: `doc-${Date.now()}`,
        title: file.name.split('.')[0] || 'Student Document',
        fileName: file.name,
        uploadedAt: todayISO(),
      },
    ]);
  };

  const selectedSectionObj = classSections.find((s) => s.name === section) || null;
  const currentEnrolledCount = selectedSectionObj
    ? getSectionStudents(db, classId, selectedSectionObj.name).length
    : 0;
  const seatsLeft = selectedSectionObj
    ? Math.max(0, selectedSectionObj.capacity - currentEnrolledCount)
    : 0;

  useEffect(() => {
    if (classSections.length === 0) {
      setSection('');
      return;
    }
    if (!classSections.some((s) => s.name === section)) {
      const first = classSections[0].name;
      setSection(first);
      const count = getSectionStudents(db, classId, first).length;
      setRollNo(String(count + 1).padStart(2, '0'));
    }
  }, [classId, classSections, section, db]);

  const detectedSibling = (() => {
    if (siblingId) {
      const s = db.students.find((x) => x.id === siblingId);
      return s ? { name: s.fullName, discountPct: Number(siblingDiscountPct) || 15 } : null;
    }
    const cleanFather = fatherName.trim().toLowerCase();
    if (cleanFather.length >= 4) {
      const match = db.students.find(
        (x) => x.status === 'Active' && x.fatherName.trim().toLowerCase() === cleanFather
      );
      if (match) {
        return { name: match.fullName, discountPct: 15 };
      }
    }
    return null;
  })();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFeeError('');
    if (!classId || !selectedClass || !section || !selectedSectionObj) {
      setFormError('Please select a valid Class and active Section before admitting the student.');
      return;
    }
    if (seatsLeft <= 0) {
      setFormError(
        `${formatClassSection(selectedClass.name, section)} has no seats left (${currentEnrolledCount}/${selectedSectionObj.capacity}). Expand section capacity or pick another section.`
      );
      return;
    }
    if (!parentConsent) {
      setFormError('Parent consent confirmation is required.');
      return;
    }

    const shouldCollectFee = showAdmissionFeeCard && admissionFeeDraft.enabled;
    if (shouldCollectFee) {
      const validationMsg = validateAdmissionFeeDraft(admissionFeeDraft);
      if (validationMsg) {
        setFeeError(validationMsg);
        setFormError(validationMsg);
        return;
      }
    }

    const seq = 1001 + db.students.length;
    const admissionNo = `ADM-2026-${seq}`;
    const newStudent: Student = {
      id: `stu-${Date.now()}`,
      admissionNo,
      rollNo: rollNo.trim() || String(currentEnrolledCount + 1).padStart(2, '0'),
      classId,
      section,
      fullName: fullName.trim(),
      fatherName: fatherName.trim(),
      gender,
      dob,
      admissionDate,
      contact: contact.trim(),
      emergencyContact: emergencyContact.trim(),
      address: address.trim(),
      photoUrl,
      loginId: loginId.trim(),
      password: password.trim(),
      bFormCnic: bFormCnic.trim(),
      previousSchool: previousSchool.trim(),
      siblingIds: siblingId ? [siblingId] : [],
      siblingDiscountPct: siblingId ? Number(siblingDiscountPct) || 15 : 0,
      transportRoute,
      hostelOpted,
      medicalNotes: medicalNotes.trim() || 'None',
      documents,
      parentConsent,
      parentConsentDate,
      status: 'Active',
    };

    const secLabel = formatClassSection(selectedClass?.name, section);

    // Step 1: Save student immediately (never lose the student record even if fee creation fails)
    setDb((prev) => ({
      ...prev,
      students: [newStudent, ...prev.students],
    }));
    logActivity('Student Admitted', `Admitted ${newStudent.fullName} (${admissionNo}) to ${secLabel}`);

    // Step 2: Optionally create admission fee record safely
    let createdFee: FeeRecord | null = null;
    if (shouldCollectFee) {
      try {
        const totals = computeAdmissionFeeTotals(admissionFeeDraft);
        createdFee = buildAdmissionFeeRecord({
          studentId: newStudent.id,
          classId,
          academicYearId: currentAcademicYear?.id || 'ay-2026',
          draft: admissionFeeDraft,
        });
        setDb((prev) => ({
          ...prev,
          fees: [createdFee!, ...prev.fees],
        }));
        logActivity(
          'Admission Fee Created',
          `Created Admission Fee ${createdFee.voucherNo} for ${newStudent.fullName} (${formatPKR(createdFee.totalAmount)}, ${createdFee.status})`
        );
        if (totals.discountAmount > 0) {
          logActivity(
            'Admission Fee Discount Applied',
            `Applied ${formatPKR(totals.discountAmount)} (${admissionFeeDraft.discountReason}) concession on ${createdFee.voucherNo}`
          );
        }
        if (createdFee.paidAmount > 0) {
          logActivity(
            'Admission Fee Collected',
            `Collected ${formatPKR(createdFee.paidAmount)} via ${createdFee.paymentMethod || 'Cash'} for ${newStudent.fullName} (${createdFee.voucherNo})`
          );
        }
        setSuccessInfo(
          `Student added. Admission fee ${formatPKR(createdFee.totalAmount)} - ${createdFee.status}`
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unable to save admission fee record.';
        setFeeError(
          `Student ${newStudent.fullName} was saved, but admission fee failed: ${message}. You can add it later from Student Profile > Fees.`
        );
        setSuccessInfo(
          `Admitted ${newStudent.fullName} · ${secLabel} · Admission #${admissionNo} · Login ID: ${newStudent.loginId}`
        );
      }
    } else {
      setSuccessInfo(
        `Admitted ${newStudent.fullName} · ${secLabel} · Admission #${admissionNo} · Login ID: ${newStudent.loginId}`
      );
    }

    setLastSavedFee(createdFee);
    setLastSavedStudent({
      name: newStudent.fullName,
      admissionNo,
      classLabel: secLabel,
    });

    // Reset basic fields
    setFullName('');
    setFatherName('');
    setPhotoUrl('');
    setBFormCnic('');
    setPreviousSchool('');
    setSiblingId('');
    setSiblingDiscountPct(0);
    setMedicalNotes('');
    setDocuments([]);
    setParentConsent(false);
    setLoginManual(false);
    setAdmissionFeeDraft(createDefaultAdmissionFeeDraft(db.feeStructures, classId, false));
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {successInfo && (
        <AdmissionFeeSuccessBanner
          message={successInfo}
          fee={lastSavedFee}
          onPrint={() => setReceiptOpen(true)}
          onAddAnother={() => {
            setSuccessInfo('');
            setLastSavedFee(null);
            setLastSavedStudent(null);
            setFeeError('');
            setFormError('');
          }}
        />
      )}

      <form onSubmit={handleSubmit} className="surface-card p-6 space-y-6">
        <div className="border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <h2 className="section-title">
            New Student Admission
          </h2>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Standard enrollment form with B-Form/CNIC, sibling fee link, transport, documents, and parent consent.
          </p>
        </div>

        <ProfilePhotoPicker
          name={fullName || 'New Student'}
          photoUrl={photoUrl}
          label="Student Profile Photo"
          sampleCategory="student"
          variant="form"
          onChange={setPhotoUrl}
        />

        {formError && (
          <div
            className="rounded-xl border p-3.5 flex items-center gap-2 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--status-danger-soft)',
              borderColor: '#F2B8B5',
              color: 'var(--status-danger)',
            }}
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        {/* Academic Placement */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Class *</label>
            <select
              required
              value={classId}
              onChange={(e) => {
                const nextClsId = e.target.value;
                setClassId(nextClsId);
                setFormError('');
                const nextSecs = getActiveSectionsForClass(db, nextClsId, currentAcademicYear?.id);
                const nextSecName = nextSecs[0]?.name || '';
                setSection(nextSecName);
                if (nextSecName) {
                  const cnt = getSectionStudents(db, nextClsId, nextSecName).length;
                  setRollNo(String(cnt + 1).padStart(2, '0'));
                }
              }}
              className="themed-input w-full px-3 py-2 text-sm"
            >
              {activeClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Section *</label>
            <select
              required
              value={section}
              onChange={(e) => {
                const nextSec = e.target.value;
                setSection(nextSec);
                setFormError('');
                const cnt = getSectionStudents(db, classId, nextSec).length;
                setRollNo(String(cnt + 1).padStart(2, '0'));
              }}
              className="themed-input w-full px-3 py-2 text-sm"
            >
              {classSections.length === 0 ? (
                <option value="">No active sections available</option>
              ) : (
                classSections.map((sec) => {
                  const left = Math.max(0, sec.capacity - getSectionStudents(db, classId, sec.name).length);
                  return (
                    <option key={sec.id} value={sec.name}>
                      {formatClassSection(selectedClass?.name, sec.name)} ({left} seats left)
                    </option>
                  );
                })
              )}
            </select>
            {classSections.length === 0 && (
              <p className="text-[11px] mt-1 font-medium" style={{ color: 'var(--status-danger)' }}>
                No sections in {selectedClass?.name}. Add a section in Classes first.
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Roll No. *</label>
            <input
              required
              value={rollNo}
              onChange={(e) => setRollNo(e.target.value)}
              className="themed-input w-full px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Admission Date *</label>
            <input
              type="date"
              required
              value={admissionDate}
              onChange={(e) => setAdmissionDate(e.target.value)}
              className="themed-input w-full px-3 py-2 text-sm"
            />
          </div>
        </div>

        {/* Personal & Guardian Info */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Full Name *</label>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Hamza Tariq"
              className="themed-input w-full px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Father / Guardian Name *</label>
            <input
              required
              value={fatherName}
              onChange={(e) => setFatherName(e.target.value)}
              placeholder="e.g. Tariq Mehmood"
              className="themed-input w-full px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">B-Form / CNIC Number *</label>
            <input
              required
              value={bFormCnic}
              onChange={(e) => setBFormCnic(e.target.value)}
              placeholder="35202-1234567-1"
              className="themed-input w-full px-3 py-2 text-sm font-mono-num"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Gender *</label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value as 'Male' | 'Female')}
              className="themed-input w-full px-3 py-2 text-sm"
            >
              <option value="Male">Male</option>
              <option value="Female">Female</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Date of Birth *</label>
            <input
              type="date"
              required
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              className="themed-input w-full px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Previous School</label>
            <input
              value={previousSchool}
              onChange={(e) => setPreviousSchool(e.target.value)}
              placeholder="Optional"
              className="themed-input w-full px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Contact Number *</label>
            <input
              required
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="0300-1234567"
              className="themed-input w-full px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Emergency Contact *</label>
            <input
              required
              value={emergencyContact}
              onChange={(e) => setEmergencyContact(e.target.value)}
              placeholder="0321-7654321"
              className="themed-input w-full px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Address *</label>
            <input
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="House / Street / City"
              className="themed-input w-full px-3 py-2 text-sm"
            />
          </div>
        </div>

        {/* Sibling Discount, Transport, Hostel, Medical */}
        <div
          className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-3 border-t"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <label className="block text-xs font-semibold mb-1">Link Sibling (Fee Discount)</label>
            <select
              value={siblingId}
              onChange={(e) => {
                setSiblingId(e.target.value);
                if (e.target.value && siblingDiscountPct === 0) setSiblingDiscountPct(15);
              }}
              className="themed-input w-full px-3 py-2 text-sm"
            >
              <option value="">No sibling linked</option>
              {db.students.slice(0, 25).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.admissionNo})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Sibling Discount (%)</label>
            <input
              type="number"
              min={0}
              max={50}
              disabled={!siblingId}
              value={siblingDiscountPct}
              onChange={(e) => setSiblingDiscountPct(Number(e.target.value))}
              className="themed-input w-full px-3 py-2 text-sm disabled:bg-[#F3F3F0]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Transport Choice</label>
            <select
              value={transportRoute}
              onChange={(e) => setTransportRoute(e.target.value)}
              className="themed-input w-full px-3 py-2 text-sm"
            >
              <option value="None">None (Self Drop-off)</option>
              <option value="Route A (Model Town)">Route A (Model Town · PKR 2,500)</option>
              <option value="Route B (Johar Town)">Route B (Johar Town · PKR 2,500)</option>
              <option value="Route C (DHA / Cantt)">Route C (DHA / Cantt · PKR 3,000)</option>
            </select>
          </div>
          <div className="flex items-end pb-2">
            <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={hostelOpted}
                onChange={(e) => setHostelOpted(e.target.checked)}
              />
              <span>Hostel Accommodation Opted</span>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Medical Notes / Allergies</label>
            <textarea
              rows={2}
              value={medicalNotes}
              onChange={(e) => setMedicalNotes(e.target.value)}
              placeholder="Asthma inhaler, food allergies, or None"
              className="themed-input w-full px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Document Uploads (B-Form / Leaving Cert)</label>
            <label
              className="flex items-center justify-center gap-2 px-4 py-3 rounded-[10px] border border-dashed text-xs font-semibold cursor-pointer"
              style={{
                borderColor: 'var(--border-control)',
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--portal-accent)',
              }}
            >
              <FileText className="w-4 h-4" />
              Attach Student Document
              <input type="file" onChange={handleDocAdd} className="hidden" />
            </label>
            {documents.length > 0 && (
              <div className="mt-2 space-y-1">
                {documents.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between text-xs px-2.5 py-1 rounded"
                    style={{ backgroundColor: 'var(--bg-subtle)' }}
                  >
                    <span className="truncate">{d.fileName}</span>
                    <button
                      type="button"
                      onClick={() => setDocuments((prev) => prev.filter((x) => x.id !== d.id))}
                      style={{ color: 'var(--status-danger)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Preserved Login Details Section */}
        <div
          className="p-4 rounded-xl border space-y-3"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between">
            <h3 className="section-title">
              Login Details (Student &amp; Parent Portal)
            </h3>
            <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Auto-generated · Editable
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Login ID *</label>
              <input
                required
                value={loginId}
                onChange={(e) => {
                  setLoginManual(true);
                  setLoginId(e.target.value);
                }}
                className="themed-input w-full px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Portal Password *</label>
              <input
                required
                value={password}
                onChange={(e) => {
                  setLoginManual(true);
                  setPassword(e.target.value);
                }}
                className="themed-input w-full px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>
        </div>

        {/* Required Parent Consent Checkbox */}
        <div
          className="p-4 rounded-xl border space-y-3"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
        >
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              required
              checked={parentConsent}
              onChange={(e) => setParentConsent(e.target.checked)}
              className="mt-1"
            />
            <span className="text-xs leading-relaxed" style={{ color: 'var(--text-main)' }}>
              <strong>Parent Consent Required:</strong> I authorize {db.settings.schoolName} to store student
              academic records, ID photographs, and use QR Gate Scan / Face Attendance internally. Data is never
              shared outside the school.
            </span>
          </label>
          <div className="flex items-center gap-3 pl-6">
            <label className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Consent Date:
            </label>
            <input
              type="date"
              required
              value={parentConsentDate}
              onChange={(e) => setParentConsentDate(e.target.value)}
              className="themed-input px-2.5 py-1 text-xs"
            />
          </div>
        </div>

        {/* Optional Admission Fee Card (Admin / Principal / Accountant only, OFF by default) */}
        {showAdmissionFeeCard && (
          <AdmissionFeeCard
            classId={classId}
            feeStructures={db.feeStructures}
            draft={admissionFeeDraft}
            onChange={(next) => {
              setAdmissionFeeDraft(next);
              if (feeError) setFeeError('');
            }}
            siblingDetected={detectedSibling}
            errorMsg={feeError}
          />
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!parentConsent}
            className="btn-primary px-5 py-2.5 text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50"
          >
            <UserPlus className="w-4 h-4" />
            Save Student &amp; Generate Login
          </button>
        </div>
      </form>

      <AdmissionFeeReceiptModal
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        school={db.settings}
        fee={lastSavedFee}
        studentName={lastSavedStudent?.name || 'Student'}
        admissionNo={lastSavedStudent?.admissionNo}
        classLabel={lastSavedStudent?.classLabel || ''}
      />
    </div>
  );
};
