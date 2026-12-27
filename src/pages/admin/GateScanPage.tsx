import React, { useState, useRef, useEffect, useCallback } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Send,
  Settings2,
  Upload,
  UserCheck,
  LogIn,
  LogOut,
  PhoneCall,
  ShieldCheck,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { GateScanLog, SafetyFollowUp } from '../../types/school';
import { todayISO } from '../../utils/formatters';
import { StatusLabel, Modal } from '../../components/CommonUI';
import { ensureMissedScanSeed } from '../../data/missedScanData';
import { MissedScanAdminPanel } from '../../shared/missed-scan/MissedScanModule';

export const GateScanPage: React.FC = () => {
  const { db, setDb, currentAcademicYear, logActivity } = useSchool();
  const today = todayISO();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const [scanMode, setScanMode] = useState<'Entry' | 'Exit'>('Entry');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [lastScanResult, setLastScanResult] = useState<{
    tone: 'success' | 'warning' | 'danger';
    title: string;
    subtitle: string;
    photoUrl?: string;
    alertPreview?: string;
  } | null>(null);

  const [manualInput, setManualInput] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [cutoffMsg, setCutoffMsg] = useState('');
  const [activeView, setActiveView] = useState<'scanner' | 'missed-alerts'>('scanner');

  useEffect(() => {
    setDb((prev) => ensureMissedScanSeed(prev));
  }, [setDb]);

  const activeStudents = db.students.filter((s) => s.status === 'Active');
  const consentedCount = activeStudents.filter((s) => s.parentConsent).length;
  const followUps = (db.safetyFollowUps || []).filter((f) => f.date === today);
  const urgentFollowUps = followUps.filter((f) => f.responseStatus === 'Urgent Call Required');
  const pendingFollowUps = followUps.filter((f) => f.responseStatus === 'Pending');
  const missedToday = (db.missedScanAlerts || []).filter((a) => a.date === today);
  const missedEmergencyCount = missedToday.filter((a) => a.status === 'Emergency').length;

  const formatAlertMessage = (
    studentName: string,
    timeDisplay: string,
    kind: 'arrival' | 'departure' | 'absent'
  ) => {
    const gs = db.gateSettings;
    if (kind === 'absent') {
      const tpl =
        gs.templateLanguage === 'Urdu'
          ? gs.absentTemplateUr
          : gs.templateLanguage === 'Roman Urdu'
          ? gs.absentTemplateRoman
          : gs.absentTemplateEn;
      return tpl.replaceAll('{student}', studentName).replaceAll('{cutoff}', gs.absentCutoffTime);
    }
    if (kind === 'departure') {
      const tpl =
        gs.templateLanguage === 'Urdu'
          ? gs.departureTemplateUr || '{student} اسکول سے نکل گئے ہیں — {time}۔'
          : gs.templateLanguage === 'Roman Urdu'
          ? gs.departureTemplateRoman || '{student} school se nikal gaya — {time}.'
          : gs.departureTemplateEn || '{student} has departed from school at {time} (Chhutti scan).';
      return tpl.replaceAll('{student}', studentName).replaceAll('{time}', timeDisplay);
    }
    const tpl =
      gs.templateLanguage === 'Urdu'
        ? gs.arrivalTemplateUr
        : gs.templateLanguage === 'Roman Urdu'
        ? gs.arrivalTemplateRoman
        : gs.arrivalTemplateEn;
    return tpl.replaceAll('{student}', studentName).replaceAll('{time}', timeDisplay);
  };

  const processScannedToken = useCallback(
    (rawPayload: string) => {
      let admNo = rawPayload.trim();
      try {
        const parsed = JSON.parse(rawPayload);
        if (parsed.adm) admNo = String(parsed.adm);
      } catch {
        // plain admission number
      }

      const student = db.students.find(
        (s) =>
          s.admissionNo.toLowerCase() === admNo.toLowerCase() ||
          s.id.toLowerCase() === admNo.toLowerCase()
      );

      const now = new Date();
      const time24 = now.toTimeString().slice(0, 5);
      const timeDisplay = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

      if (!student) {
        setLastScanResult({
          tone: 'danger',
          title: 'Unknown QR / ID Card',
          subtitle: `Code "${admNo}" does not match any active student.`,
        });
        const logEntry: GateScanLog = {
          id: `gsl-${Date.now()}`,
          studentId: '',
          admissionNo: admNo,
          studentName: 'Unknown Card',
          className: '-',
          timestamp: now.toISOString(),
          timeDisplay,
          direction: scanMode,
          status: 'Unknown',
          alertSent: false,
          channel: db.gateSettings.defaultChannel,
        };
        setDb((prev) => ({ ...prev, gateScanLogs: [logEntry, ...prev.gateScanLogs] }));
        return;
      }

      const clsName = `${db.classes.find((c) => c.id === student.classId)?.name || ''}-${student.section}`;
      const canExternalAlert = Boolean(student.parentConsent);

      if (scanMode === 'Exit') {
        const alreadyDeparted = db.gateScanLogs.some(
          (l) =>
            l.studentId === student.id &&
            l.timestamp.startsWith(today) &&
            (l.direction === 'Exit' || l.status === 'Departed')
        );

        if (alreadyDeparted) {
          setLastScanResult({
            tone: 'warning',
            title: 'Already Scanned for Chhutti',
            subtitle: `${student.fullName} (${clsName}) departure scan already recorded today.`,
            photoUrl: student.photoUrl,
          });
          return;
        }

        const alertText = formatAlertMessage(student.fullName, timeDisplay, 'departure');
        const effectiveChannel = canExternalAlert ? db.gateSettings.defaultChannel : 'in-app';

        setDb((prev) => {
          const nextAtt = [...prev.studentAttendance];
          const idx = nextAtt.findIndex((a) => a.studentId === student.id && a.date === today);
          if (idx >= 0) {
            nextAtt[idx] = { ...nextAtt[idx], checkOutTime: time24 };
          } else {
            nextAtt.push({
              id: `att-${today}-${student.id}`,
              studentId: student.id,
              classId: student.classId,
              section: student.section,
              date: today,
              academicYearId: currentAcademicYear?.id || 'ay-2026',
              status: 'Present',
              source: 'GateScan',
              checkOutTime: time24,
            });
          }

          const logEntry: GateScanLog = {
            id: `gsl-${Date.now()}`,
            studentId: student.id,
            admissionNo: student.admissionNo,
            studentName: student.fullName,
            className: clsName,
            timestamp: `${today}T${time24}:00`,
            timeDisplay,
            direction: 'Exit',
            status: 'Departed',
            alertSent: true,
            channel: effectiveChannel,
          };

          return {
            ...prev,
            studentAttendance: nextAtt,
            gateScanLogs: [logEntry, ...prev.gateScanLogs],
            commLogs: [
              {
                id: `cl-gate-exit-${Date.now()}`,
                recipientLabel: `${student.fatherName} (${student.contact})`,
                channel: effectiveChannel,
                templateName: 'Gate Departure (Chhutti) Alert',
                message: alertText,
                sentAt: `${today} ${time24}`,
                status: 'Delivered',
              },
              ...prev.commLogs,
            ],
          };
        });

        logActivity('Gate Departure Scan', `${student.fullName} scanned Chhutti exit at ${timeDisplay}`);
        setLastScanResult({
          tone: 'success',
          title: `Departed ${timeDisplay}`,
          subtitle: `${student.fullName} · ${clsName} (${student.admissionNo})`,
          photoUrl: student.photoUrl,
          alertPreview: canExternalAlert
            ? `Parent alert (${effectiveChannel}): "${alertText}"`
            : `Parent consent pending — logged in-app only: "${alertText}"`,
        });
        return;
      }

      // Morning Arrival Scan (Entry)
      const alreadyScanned = db.gateScanLogs.some(
        (l) =>
          l.studentId === student.id &&
          l.timestamp.startsWith(today) &&
          (l.direction === 'Entry' || !l.direction) &&
          (l.status === 'Present' || l.status === 'Late')
      );

      if (alreadyScanned) {
        setLastScanResult({
          tone: 'warning',
          title: 'Duplicate Scan Ignored',
          subtitle: `${student.fullName} (${clsName}) already checked in today.`,
          photoUrl: student.photoUrl,
        });
        return;
      }

      const isLate = time24 > db.gateSettings.lateAfterTime;
      const status: 'Present' | 'Late' = isLate ? 'Late' : 'Present';
      const alertText = formatAlertMessage(student.fullName, timeDisplay, 'arrival');
      const effectiveChannel = canExternalAlert ? db.gateSettings.defaultChannel : 'in-app';

      setDb((prev) => {
        const nextAtt = [...prev.studentAttendance];
        const idx = nextAtt.findIndex((a) => a.studentId === student.id && a.date === today);
        if (idx >= 0) {
          nextAtt[idx] = { ...nextAtt[idx], status, source: 'GateScan', checkInTime: time24 };
        } else {
          nextAtt.push({
            id: `att-${today}-${student.id}`,
            studentId: student.id,
            classId: student.classId,
            section: student.section,
            date: today,
            academicYearId: currentAcademicYear?.id || 'ay-2026',
            status,
            source: 'GateScan',
            checkInTime: time24,
          });
        }

        const logEntry: GateScanLog = {
          id: `gsl-${Date.now()}`,
          studentId: student.id,
          admissionNo: student.admissionNo,
          studentName: student.fullName,
          className: clsName,
          timestamp: `${today}T${time24}:00`,
          timeDisplay,
          direction: 'Entry',
          status,
          alertSent: true,
          channel: effectiveChannel,
        };

        const updatedFollowUps = (prev.safetyFollowUps || []).map((f) =>
          f.studentId === student.id && f.date === today && f.responseStatus !== 'Resolved'
            ? {
                ...f,
                responseStatus: 'Resolved' as const,
                parentResponseNote: `Checked in at gate (${timeDisplay})`,
                resolvedAt: timeDisplay,
              }
            : f
        );

        const updatedMissedAlerts = (prev.missedScanAlerts || []).map((a) =>
          a.studentId === student.id && a.date === today && a.status !== 'Resolved'
            ? {
                ...a,
                status: 'Resolved' as const,
                arrivedLaterAt: timeDisplay,
                resolvedReason: 'Arrived later at gate',
                resolvedOutcome: `Arrived ${timeDisplay}`,
                resolvedBy: 'Gate Scanner',
                resolvedAt: timeDisplay,
              }
            : a
        );

        return {
          ...prev,
          studentAttendance: nextAtt,
          gateScanLogs: [logEntry, ...prev.gateScanLogs],
          safetyFollowUps: updatedFollowUps,
          missedScanAlerts: updatedMissedAlerts,
          commLogs: [
            {
              id: `cl-gate-${Date.now()}`,
              recipientLabel: `${student.fatherName} (${student.contact})`,
              channel: effectiveChannel,
              templateName: 'Gate Arrival Alert',
              message: alertText,
              sentAt: `${today} ${time24}`,
              status: 'Delivered',
            },
            ...prev.commLogs,
          ],
        };
      });

      logActivity('Gate Scan Check-In', `${student.fullName} scanned ${status} at ${timeDisplay}`);
      setLastScanResult({
        tone: isLate ? 'warning' : 'success',
        title: `${status} ${timeDisplay}`,
        subtitle: `${student.fullName} · ${clsName} (${student.admissionNo})`,
        photoUrl: student.photoUrl,
        alertPreview: canExternalAlert
          ? `Parent alert (${effectiveChannel}): "${alertText}"`
          : `Parent consent pending — logged in-app only: "${alertText}"`,
      });
    },
    [db.students, db.classes, db.gateScanLogs, db.gateSettings, scanMode, today, currentAcademicYear, setDb, logActivity]
  );

  const stopCamera = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraActive(false);
  }, []);

  const startCamera = async () => {
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);

      const scanFrame = () => {
        if (!videoRef.current || !canvasRef.current || !streamRef.current) return;
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (video.readyState === video.HAVE_ENOUGH_DATA) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imgData.data, imgData.width, imgData.height);
            if (code?.data) {
              processScannedToken(code.data);
            }
          }
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      };
      rafRef.current = requestAnimationFrame(scanFrame);
    } catch {
      setCameraError(
        'Camera permission denied or no camera device detected. You can upload a QR image or use Manual / Quick Scan below.'
      );
      setCameraActive(false);
    }
  };

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const handleQRImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, img.width, img.height);
      const code = jsQR(data.data, data.width, data.height);
      if (code?.data) {
        processScannedToken(code.data);
      } else {
        setLastScanResult({
          tone: 'danger',
          title: 'No QR detected',
          subtitle: 'Could not read a valid student QR code from the uploaded image.',
        });
      }
    };
    img.src = URL.createObjectURL(file);
  };

  const handleSendAbsentAlertsAtCutoff = () => {
    const scannedIds = new Set(
      db.gateScanLogs
        .filter(
          (l) =>
            l.timestamp.startsWith(today) &&
            (l.direction === 'Entry' || !l.direction) &&
            (l.status === 'Present' || l.status === 'Late')
        )
        .map((l) => l.studentId)
    );
    const existingFollowUpIds = new Set(followUps.map((f) => f.studentId));

    const unscanned = activeStudents
      .filter((s) => !scannedIds.has(s.id) && !existingFollowUpIds.has(s.id))
      .slice(0, 8);

    if (unscanned.length === 0) {
      setCutoffMsg('All unscanned active students already have a verification alert queued for today.');
      return;
    }

    const newFollowUps: SafetyFollowUp[] = unscanned.map((s) => {
      const clsName = `${db.classes.find((c) => c.id === s.classId)?.name || ''}-${s.section}`;
      return {
        id: `sfu-${today}-${s.id}`,
        studentId: s.id,
        studentName: s.fullName,
        className: clsName,
        fatherName: s.fatherName,
        contact: s.contact,
        date: today,
        cutoffTime: db.gateSettings.absentCutoffTime,
        promptText: formatAlertMessage(s.fullName, '', 'absent'),
        responseStatus: 'Pending',
      };
    });

    setDb((prev) => ({
      ...prev,
      safetyFollowUps: [...newFollowUps, ...(prev.safetyFollowUps || [])],
      commLogs: [
        ...unscanned.map((s, idx) => ({
          id: `cl-cut-${Date.now()}-${idx}`,
          recipientLabel: `${s.fatherName} (${s.contact})`,
          channel: s.parentConsent ? prev.gateSettings.defaultChannel : ('in-app' as const),
          templateName: `Missing-Scan Verification (${prev.gateSettings.absentCutoffTime})`,
          message: formatAlertMessage(s.fullName, '', 'absent'),
          sentAt: `${today} ${prev.gateSettings.absentCutoffTime}`,
          status: 'Delivered' as const,
        })),
        ...prev.commLogs,
      ],
    }));

    logActivity(
      '9:00 AM Verification Alerts',
      `Sent missing-scan verification alerts for ${unscanned.length} unscanned students`
    );
    setCutoffMsg(
      `Dispatched ${unscanned.length} verification alert(s) ("Is student on leave today?") via ${db.gateSettings.defaultChannel} (${db.gateSettings.templateLanguage}).`
    );
  };

  const handleFollowUpDecision = (
    followUp: SafetyFollowUp,
    decision: 'Confirmed Leave' | 'Urgent Call Required' | 'Resolved'
  ) => {
    const nowTime = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

    setDb((prev) => {
      const nextFollowUps = (prev.safetyFollowUps || []).map((f) =>
        f.id === followUp.id
          ? {
              ...f,
              responseStatus: decision,
              respondedAt: decision === 'Resolved' ? f.respondedAt || nowTime : nowTime,
              resolvedAt: decision === 'Resolved' ? nowTime : f.resolvedAt,
              parentResponseNote:
                decision === 'Confirmed Leave'
                  ? 'Parent confirmed student is on leave today (Chhutti)'
                  : decision === 'Urgent Call Required'
                  ? 'Parent replied: "No! Left for school" — Immediate call required'
                  : 'Admin called parent & verified student safety',
            }
          : f
      );

      let nextAtt = [...prev.studentAttendance];
      if (decision === 'Confirmed Leave') {
        const idx = nextAtt.findIndex((a) => a.studentId === followUp.studentId && a.date === today);
        if (idx >= 0) {
          nextAtt[idx] = { ...nextAtt[idx], status: 'Leave', source: 'GateScan' };
        } else {
          const stu = prev.students.find((s) => s.id === followUp.studentId);
          if (stu) {
            nextAtt.push({
              id: `att-${today}-${stu.id}`,
              studentId: stu.id,
              classId: stu.classId,
              section: stu.section,
              date: today,
              academicYearId: currentAcademicYear?.id || 'ay-2026',
              status: 'Leave',
              source: 'GateScan',
            });
          }
        }
      }

      return {
        ...prev,
        studentAttendance: nextAtt,
        safetyFollowUps: nextFollowUps,
      };
    });

    logActivity(
      'Gate Safety Follow-Up',
      `${followUp.studentName}: marked "${decision}" (${followUp.contact})`
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="surface-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="section-title">
            Gate Scan Attendance &amp; Safety Alerts
          </h2>
          <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-secondary)' }}>
            Late after <strong>{db.gateSettings.lateAfterTime}</strong> · Missing-scan cut-off{' '}
            <strong>{db.gateSettings.absentCutoffTime}</strong> · Chhutti after{' '}
            <strong>{db.gateSettings.departureAfterTime || '13:30'}</strong> · Channel:{' '}
            <strong>{db.gateSettings.defaultChannel}</strong> ({db.gateSettings.templateLanguage})
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleSendAbsentAlertsAtCutoff}
            className="btn-primary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            Send Missing-Scan Alerts ({db.gateSettings.absentCutoffTime})
          </button>
          <button
            onClick={() => setSettingsOpen(true)}
            className="btn-secondary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Settings2 className="w-3.5 h-3.5" />
            Gate Settings
          </button>
        </div>
      </div>

      {/* Tab Switcher: Live Gate Scanner vs Missed Scan Alerts */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveView('scanner')}
          className={`px-4 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
            activeView === 'scanner'
              ? 'bg-[#0F1F3D] text-white border-[#0F1F3D]'
              : 'bg-white text-[#0F1F3D] border-[#E3E8EE] hover:bg-[#F6F7F9]'
          }`}
        >
          Live Gate Scanner
        </button>
        <button
          type="button"
          onClick={() => setActiveView('missed-alerts')}
          className={`px-4 py-2 rounded-full text-xs font-semibold border transition-colors inline-flex items-center gap-2 cursor-pointer ${
            activeView === 'missed-alerts'
              ? 'bg-[#0F1F3D] text-white border-[#0F1F3D]'
              : 'bg-white text-[#0F1F3D] border-[#E3E8EE] hover:bg-[#F6F7F9]'
          }`}
        >
          <span>Missed Scan Alerts</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
              missedEmergencyCount > 0
                ? 'bg-[#D4574B] text-white'
                : activeView === 'missed-alerts'
                ? 'bg-white/20 text-white'
                : 'bg-[#EFF6FF] text-[#1D4ED8]'
            }`}
          >
            {missedEmergencyCount > 0 ? `${missedEmergencyCount} Emergency` : missedToday.length}
          </span>
        </button>
      </div>

      {activeView === 'missed-alerts' ? (
        <MissedScanAdminPanel db={db} setDb={setDb} logActivity={logActivity} />
      ) : (
      <>
      {/* Consent & School-Only Data Lock Bar */}
      <div
        className="rounded-[12px] border px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-2.5 text-xs">
          <ShieldCheck className="w-4 h-4 shrink-0" style={{ color: 'var(--status-success)' }} />
          <span style={{ color: 'var(--text-main)' }}>
            <strong>Parent Consent &amp; Data Lock:</strong>{' '}
            <span className="tabular-nums font-semibold">{consentedCount} / {activeStudents.length}</span> active students have signed parent alert consent. All scan logs remain strictly inside {db.settings.schoolName}.
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs tabular-nums">
          <span style={{ color: 'var(--text-secondary)' }}>
            Pending verification: <strong style={{ color: 'var(--text-main)' }}>{pendingFollowUps.length}</strong>
          </span>
          <span style={{ color: urgentFollowUps.length > 0 ? 'var(--status-danger)' : 'var(--text-secondary)' }}>
            Urgent calls: <strong>{urgentFollowUps.length}</strong>
          </span>
        </div>
      </div>

      {/* Urgent Call Alert Banner (When parent replies "No! Child left for school") */}
      {urgentFollowUps.length > 0 && (
        <div
          className="rounded-[12px] border p-4 space-y-2.5"
          style={{
            backgroundColor: 'var(--status-danger-soft)',
            borderColor: '#F2B8B5',
          }}
        >
          <div className="flex items-center gap-2" style={{ color: 'var(--status-danger)' }}>
            <PhoneCall className="w-4 h-4 shrink-0" />
            <h3 className="text-sm font-bold">
              Urgent Safety Follow-Up Required ({urgentFollowUps.length})
            </h3>
          </div>
          <div className="space-y-2">
            {urgentFollowUps.map((u) => (
              <div
                key={u.id}
                className="bg-white rounded-[10px] border p-3 flex flex-wrap items-center justify-between gap-3"
                style={{ borderColor: '#F2B8B5' }}
              >
                <div className="text-xs space-y-0.5">
                  <p className="font-bold text-sm" style={{ color: 'var(--text-main)' }}>
                    {u.studentName} ({u.className}) — Guardian: {u.fatherName}
                  </p>
                  <p style={{ color: 'var(--status-danger)' }}>
                    {u.parentResponseNote || 'Parent reported student left for school, but no gate scan was recorded.'}
                  </p>
                  <p className="tabular-nums font-semibold" style={{ color: 'var(--text-main)' }}>
                    Call Parent Now: {u.contact}
                  </p>
                </div>
                <button
                  onClick={() => handleFollowUpDecision(u, 'Resolved')}
                  className="btn-success px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Mark Call Resolved
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {cutoffMsg && (
        <div
          className="rounded-[12px] border px-4 py-2.5 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--status-warning-soft)',
            borderColor: '#EBD39D',
            color: 'var(--status-warning)',
          }}
        >
          {cutoffMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Scanner + Arrival / Chhutti Mode Toggle */}
        <div className="lg:col-span-5 surface-card p-5 space-y-4">
          {/* Scan Mode Switch */}
          <div className="flex items-center justify-between gap-2">
            <div
              className="flex items-center gap-1 p-1 rounded-[10px] border w-full"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
            >
              <button
                type="button"
                onClick={() => setScanMode('Entry')}
                className="flex-1 px-3 py-1.5 rounded-[8px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                style={
                  scanMode === 'Entry'
                    ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF' }
                    : { color: 'var(--text-secondary)' }
                }
              >
                <LogIn className="w-3.5 h-3.5" />
                Morning Arrival
              </button>
              <button
                type="button"
                onClick={() => setScanMode('Exit')}
                className="flex-1 px-3 py-1.5 rounded-[8px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                style={
                  scanMode === 'Exit'
                    ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF' }
                    : { color: 'var(--text-secondary)' }
                }
              >
                <LogOut className="w-3.5 h-3.5" />
                Chhutti / Exit
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text-main)' }}>
              {scanMode === 'Entry' ? 'Live Arrival QR Scanner' : 'Live Chhutti Exit Scanner'}
            </h3>
            {cameraActive ? (
              <button
                onClick={stopCamera}
                className="btn-danger px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <CameraOff className="w-3.5 h-3.5" />
                Stop Camera
              </button>
            ) : (
              <button
                onClick={startCamera}
                className="btn-primary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Camera className="w-3.5 h-3.5" />
                Start Camera
              </button>
            )}
          </div>

          <div
            className="relative rounded-xl overflow-hidden aspect-video flex items-center justify-center"
            style={{ backgroundColor: 'var(--btn-primary-bg)' }}
          >
            <video ref={videoRef} className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`} muted />
            <canvas ref={canvasRef} className="hidden" />
            {!cameraActive && (
              <div className="text-center p-5 text-white/85 space-y-2">
                <Camera className="w-8 h-8 mx-auto opacity-80" />
                <p className="text-xs">
                  {scanMode === 'Entry'
                    ? 'Click “Start Camera” to scan Student ID QR codes on arrival.'
                    : 'Click “Start Camera” to scan Student ID QR codes at dismissal (Chhutti).'}
                </p>
              </div>
            )}
          </div>

          {cameraError && (
            <p
              className="text-xs rounded-[10px] border p-2.5"
              style={{
                backgroundColor: 'var(--status-warning-soft)',
                borderColor: '#EBD39D',
                color: 'var(--status-warning)',
              }}
            >
              {cameraError}
            </p>
          )}

          {/* Upload QR or Manual Admission Scan */}
          <div className="pt-3 border-t space-y-3" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-main)' }}>
                Manual Fallback / Quick Test Scan
              </span>
              <label
                className="text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                style={{ color: 'var(--portal-accent)' }}
              >
                <Upload className="w-3.5 h-3.5" />
                Upload QR Image
                <input type="file" accept="image/*" onChange={handleQRImageUpload} className="hidden" />
              </label>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (manualInput.trim()) {
                  processScannedToken(manualInput);
                  setManualInput('');
                }
              }}
              className="flex gap-2"
            >
              <input
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder="Enter Admission No (e.g. ADM-2026-1003)"
                className="themed-input flex-1 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="btn-primary px-3.5 py-2 text-xs font-semibold shrink-0"
              >
                {scanMode === 'Entry' ? 'Check In' : 'Check Out'}
              </button>
            </form>

            <div className="flex flex-wrap gap-1.5">
              {db.students.slice(0, 4).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => processScannedToken(s.admissionNo)}
                  className="btn-secondary px-2.5 py-1 text-[11px] inline-flex items-center gap-1"
                >
                  <UserCheck className="w-3 h-3" style={{ color: 'var(--portal-accent)' }} />
                  {scanMode === 'Entry' ? 'In:' : 'Out:'} {s.fullName.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Live Verification Card + 9:00 AM Missing-Scan Queue + Gate Scan Log Table */}
        <div className="lg:col-span-7 space-y-5">
          {lastScanResult && (
            <div
              className="surface-card p-4 flex items-start gap-4"
              style={{
                borderColor:
                  lastScanResult.tone === 'success'
                    ? '#B8E0CE'
                    : lastScanResult.tone === 'warning'
                    ? '#EBD39D'
                    : '#F2B8B5',
              }}
            >
              {lastScanResult.photoUrl && (
                <img
                  src={lastScanResult.photoUrl}
                  alt="Scanned student"
                  className="w-16 h-16 rounded-xl object-cover border shrink-0"
                  style={{ borderColor: 'var(--border-subtle)' }}
                  referrerPolicy="no-referrer"
                />
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  {lastScanResult.tone === 'success' ? (
                    <CheckCircle2 className="w-5 h-5 shrink-0" style={{ color: 'var(--status-success)' }} />
                  ) : (
                    <AlertTriangle
                      className="w-5 h-5 shrink-0"
                      style={{
                        color:
                          lastScanResult.tone === 'warning' ? 'var(--status-warning)' : 'var(--status-danger)',
                      }}
                    />
                  )}
                  <span className="text-base font-bold" style={{ color: 'var(--text-main)' }}>
                    {lastScanResult.title}
                  </span>
                </div>
                <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  {lastScanResult.subtitle}
                </p>
                {lastScanResult.alertPreview && (
                  <p
                    className="text-xs rounded-[10px] px-3 py-1.5 mt-2 font-medium"
                    style={{ backgroundColor: 'var(--status-success-soft)', color: 'var(--status-success)' }}
                  >
                    {lastScanResult.alertPreview}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* 9:00 AM Unscanned Parent Verification Queue */}
          <div className="surface-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="section-title">Missing-Scan Parent Verification ({followUps.length})</h3>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Parents receive “Is your child on leave today?” at {db.gateSettings.absentCutoffTime}. Parents can also reply directly from their portal.
                </p>
              </div>
            </div>

            {followUps.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                No missing-scan verifications queued today. Click “Send Missing-Scan Alerts” to notify parents of unscanned students.
              </p>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {followUps.slice(0, 6).map((f) => (
                  <div key={f.id} className="py-3 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold" style={{ color: 'var(--text-main)' }}>
                          {f.studentName}
                        </span>
                        <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {f.className} · {f.fatherName} ({f.contact})
                        </span>
                      </div>
                      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {f.parentResponseNote || f.promptText}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {f.responseStatus === 'Pending' ? (
                        <>
                          <button
                            onClick={() => handleFollowUpDecision(f, 'Confirmed Leave')}
                            className="btn-secondary px-2.5 py-1 text-[11px] font-semibold"
                            title="Simulate parent reply: Yes, on leave"
                          >
                            Reply: On Leave
                          </button>
                          <button
                            onClick={() => handleFollowUpDecision(f, 'Urgent Call Required')}
                            className="btn-danger px-2.5 py-1 text-[11px] font-semibold"
                            title="Simulate parent reply: No, went to school"
                          >
                            Reply: Went to School!
                          </button>
                        </>
                      ) : (
                        <StatusLabel
                          tone={
                            f.responseStatus === 'Resolved' || f.responseStatus === 'Confirmed Leave'
                              ? 'success'
                              : 'danger'
                          }
                          text={f.responseStatus}
                        />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Gate Scan Log Table */}
          <div className="surface-card p-5">
            <h3 className="section-title mb-3">Gate Scan Log ({db.gateScanLogs.length})</h3>
            <div
              className="overflow-x-auto max-h-[340px] rounded-lg border"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <table className="w-full text-sm">
                <thead>
                  <tr className="table-header-row text-left text-xs font-semibold">
                    <th className="py-2.5 px-3">Time</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Admission #</th>
                    <th className="py-2.5 px-3">Student</th>
                    <th className="py-2.5 px-3">Class</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Parent Alert</th>
                  </tr>
                </thead>
                <tbody>
                  {db.gateScanLogs.map((log) => (
                    <tr key={log.id} className="table-body-row">
                      <td className="py-2.5 px-3 font-mono-num text-xs whitespace-nowrap">
                        <Clock className="w-3 h-3 inline mr-1 opacity-60" />
                        {log.timeDisplay}
                      </td>
                      <td className="py-2.5 px-3 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                        {log.direction === 'Exit' ? 'Chhutti Exit' : 'Entry'}
                      </td>
                      <td className="py-2.5 px-3 font-mono-num text-xs">{log.admissionNo}</td>
                      <td className="py-2.5 px-3 font-semibold" style={{ color: 'var(--text-main)' }}>
                        {log.studentName}
                      </td>
                      <td className="py-2.5 px-3 text-xs">{log.className}</td>
                      <td className="py-2.5 px-3">
                        <StatusLabel
                          tone={
                            log.status === 'Present'
                              ? 'success'
                              : log.status === 'Departed'
                              ? 'info'
                              : log.status === 'Late' || log.status === 'Duplicate'
                              ? 'warning'
                              : 'danger'
                          }
                          text={log.status}
                        />
                      </td>
                      <td className="py-2.5 px-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {log.alertSent ? `Sent (${log.channel})` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
      </>
      )}

      {/* Gate Settings Modal */}
      <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Gate Scan & Parent Alert Settings">
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[12px] font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Mark Late After
              </label>
              <input
                type="time"
                value={db.gateSettings.lateAfterTime}
                onChange={(e) =>
                  setDb((prev) => ({
                    ...prev,
                    gateSettings: { ...prev.gateSettings, lateAfterTime: e.target.value },
                  }))
                }
                className="themed-input w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Missing-Scan Cut-Off
              </label>
              <input
                type="time"
                value={db.gateSettings.absentCutoffTime}
                onChange={(e) =>
                  setDb((prev) => ({
                    ...prev,
                    gateSettings: { ...prev.gateSettings, absentCutoffTime: e.target.value },
                  }))
                }
                className="themed-input w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Chhutti / Exit Time
              </label>
              <input
                type="time"
                value={db.gateSettings.departureAfterTime || '13:30'}
                onChange={(e) =>
                  setDb((prev) => ({
                    ...prev,
                    gateSettings: { ...prev.gateSettings, departureAfterTime: e.target.value },
                  }))
                }
                className="themed-input w-full px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Alert Channel
              </label>
              <select
                value={db.gateSettings.defaultChannel}
                onChange={(e) =>
                  setDb((prev) => ({
                    ...prev,
                    gateSettings: {
                      ...prev.gateSettings,
                      defaultChannel: e.target.value as 'in-app' | 'SMS' | 'WhatsApp',
                    },
                  }))
                }
                className="themed-input w-full px-3 py-2 text-sm"
              >
                <option value="WhatsApp">WhatsApp</option>
                <option value="SMS">SMS</option>
                <option value="in-app">In-App Notification</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Template Language
              </label>
              <select
                value={db.gateSettings.templateLanguage}
                onChange={(e) =>
                  setDb((prev) => ({
                    ...prev,
                    gateSettings: {
                      ...prev.gateSettings,
                      templateLanguage: e.target.value as 'English' | 'Urdu' | 'Roman Urdu',
                    },
                  }))
                }
                className="themed-input w-full px-3 py-2 text-sm"
              >
                <option value="English">English</option>
                <option value="Urdu">Urdu (اردو)</option>
                <option value="Roman Urdu">Roman Urdu</option>
              </select>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-[12px] font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Arrival Template (English)
              </label>
              <input
                value={db.gateSettings.arrivalTemplateEn}
                onChange={(e) =>
                  setDb((prev) => ({
                    ...prev,
                    gateSettings: { ...prev.gateSettings, arrivalTemplateEn: e.target.value },
                  }))
                }
                className="themed-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Arrival Template (Urdu)
              </label>
              <input
                dir="rtl"
                value={db.gateSettings.arrivalTemplateUr}
                onChange={(e) =>
                  setDb((prev) => ({
                    ...prev,
                    gateSettings: { ...prev.gateSettings, arrivalTemplateUr: e.target.value },
                  }))
                }
                className="themed-input w-full px-3 py-2 text-xs font-urdu"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Chhutti / Departure Template (English)
              </label>
              <input
                value={db.gateSettings.departureTemplateEn || ''}
                onChange={(e) =>
                  setDb((prev) => ({
                    ...prev,
                    gateSettings: { ...prev.gateSettings, departureTemplateEn: e.target.value },
                  }))
                }
                className="themed-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                Chhutti / Departure Template (Urdu)
              </label>
              <input
                dir="rtl"
                value={db.gateSettings.departureTemplateUr || ''}
                onChange={(e) =>
                  setDb((prev) => ({
                    ...prev,
                    gateSettings: { ...prev.gateSettings, departureTemplateUr: e.target.value },
                  }))
                }
                className="themed-input w-full px-3 py-2 text-xs font-urdu"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              onClick={() => setSettingsOpen(false)}
              className="btn-primary px-4 py-2 text-xs font-semibold"
            >
              Done
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
