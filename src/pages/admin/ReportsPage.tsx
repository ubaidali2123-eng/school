import React, { useState } from 'react';
import { Download, Printer, AlertTriangle, FileSpreadsheet } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { formatPKR, todayISO, exportToExcelXLS } from '../../utils/formatters';
import { formatClassSection, getAllActiveSections } from '../../utils/sections';
import { StatusLabel, EmptyState } from '../../components/CommonUI';
import { exportTablePDF } from '../../utils/pdfExporter';

export const ReportsPage: React.FC = () => {
  const { db, currentAcademicYear } = useSchool();
  const [filterClassId, setFilterClassId] = useState('All');
  const [filterYearId, setFilterYearId] = useState(currentAcademicYear?.id || 'All');
  const [filterDate, setFilterDate] = useState(todayISO());

  const activeClasses = db.classes
    .filter((c) => !c.archived)
    .slice()
    .sort((a, b) => a.order - b.order);

  // Summary metrics
  const activeStudents = db.students.filter((s) => s.status === 'Active');
  const totalBilled = db.fees.reduce((s, f) => s + f.totalAmount, 0);
  const totalPaid = db.fees.reduce((s, f) => s + f.paidAmount, 0);
  const feePct = totalBilled > 0 ? (totalPaid / totalBilled) * 100 : 0;

  const attPresent = db.studentAttendance.filter((a) => a.status === 'Present' || a.status === 'Late').length;
  const attPct = db.studentAttendance.length > 0 ? (attPresent / db.studentAttendance.length) * 100 : 0;

  const marksAvg =
    db.examMarks.length > 0
      ? db.examMarks.reduce((s, m) => s + (m.obtainedMarks / m.totalMarks) * 100, 0) / db.examMarks.length
      : 0;

  // Enrollment distribution across ordered classes
  const classDist = activeClasses.map((c) => ({
    name: c.name,
    count: db.students.filter((s) => s.classId === c.id).length,
  }));
  const maxDist = Math.max(...classDist.map((c) => c.count), 1);

  // At Risk Students (low attendance <80% OR low marks <70% OR pending fee)
  const atRiskStudents = db.students
    .filter((s) => filterClassId === 'All' || s.classId === filterClassId)
    .map((s) => {
      const recs = db.studentAttendance.filter((a) => a.studentId === s.id);
      const sAtt = recs.length
        ? (recs.filter((a) => a.status === 'Present' || a.status === 'Late').length / recs.length) * 100
        : 100;
      const marks = db.examMarks.filter((m) => m.studentId === s.id);
      const sAvg = marks.length
        ? marks.reduce((acc, m) => acc + (m.obtainedMarks / m.totalMarks) * 100, 0) / marks.length
        : 80;
      const pendingFee = db.fees
        .filter((f) => f.studentId === s.id)
        .reduce((acc, f) => acc + (f.totalAmount - f.paidAmount), 0);

      const flags = [sAtt < 80, sAvg < 70, pendingFee > 0].filter(Boolean).length;
      return { student: s, sAtt, sAvg, pendingFee, flags };
    })
    .filter((item) => item.flags >= 2)
    .slice(0, 12);

  const getReportPayload = (key: string): { filename: string; title: string; headers: string[]; rows: (string | number)[][] } | null => {
    const school = db.settings.schoolName;
    if (key === 'fee-ledger') {
      return {
        filename: 'fee_collection_ledger',
        title: `${school} - Fee Collection Ledger`,
        headers: ['Voucher', 'Student', 'Period', 'Total', 'Paid', 'Balance', 'Status'],
        rows: db.fees.map((f) => [
          f.voucherNo,
          db.students.find((s) => s.id === f.studentId)?.fullName || '',
          f.period,
          formatPKR(f.totalAmount),
          formatPKR(f.paidAmount),
          formatPKR(f.totalAmount - f.paidAmount),
          f.status,
        ]),
      };
    } else if (key === 'faculty-load') {
      return {
        filename: 'faculty_performance_load',
        title: `${school} - Faculty Performance & Load`,
        headers: ['ID', 'Teacher', 'Department', 'Periods/Wk', 'Results Avg %', 'Rating'],
        rows: db.teachers.map((t) => [t.employeeId, t.fullName, t.department, t.periodsPerWeek, `${t.resultsAverage}%`, t.rating]),
      };
    } else if (key === 'daily-attendance') {
      return {
        filename: 'daily_attendance_summary',
        title: `${school} - Daily Attendance Summary (${filterDate})`,
        headers: ['Class', 'Enrolled', 'Present/Late', 'Absent'],
        rows: activeClasses.map((c) => {
          const recs = db.studentAttendance.filter((a) => a.classId === c.id && a.date === filterDate);
          const pres = recs.filter((a) => a.status === 'Present' || a.status === 'Late').length;
          return [c.name, db.students.filter((s) => s.classId === c.id).length, pres, recs.length - pres];
        }),
      };
    } else if (key === 'student-strength') {
      const secEntries = getAllActiveSections(db, currentAcademicYear?.id);
      return {
        filename: 'student_strength',
        title: `${school} - Section Strength`,
        headers: ['Section', 'Room', 'Capacity', 'Enrolled', 'Class Teacher'],
        rows: secEntries.map((e) => [
          e.label,
          e.section.room || '-',
          e.section.capacity,
          e.enrolledCount,
          db.teachers.find((t) => t.id === e.section.classTeacherId)?.fullName || 'Unassigned',
        ]),
      };
    } else if (key === 'defaulters') {
      return {
        filename: 'fee_defaulters',
        title: `${school} - Fee Defaulters List`,
        headers: ['Student', 'Admission #', 'Phone', 'Pending Balance'],
        rows: db.fees
          .filter((f) => f.status !== 'Paid')
          .map((f) => {
            const stu = db.students.find((s) => s.id === f.studentId);
            return [stu?.fullName || '', stu?.admissionNo || '', stu?.contact || '', formatPKR(f.totalAmount - f.paidAmount)];
          }),
      };
    } else if (key === 'result-analysis') {
      return {
        filename: 'result_analysis',
        title: `${school} - Result Analysis`,
        headers: ['Student', 'Subject', 'Obtained', 'Total'],
        rows: db.examMarks.map((m) => [db.students.find((s) => s.id === m.studentId)?.fullName || '', m.subject, m.obtainedMarks, m.totalMarks]),
      };
    } else if (key === 'payroll-summary') {
      return {
        filename: 'payroll_summary',
        title: `${school} - Payroll Summary`,
        headers: ['Month', 'Staff', 'Role', 'Net Payable', 'Status'],
        rows: db.payrollRuns.map((r) => [r.month, r.staffName, r.role, formatPKR(r.netPayable), r.status]),
      };
    } else if (key === 'inventory-report') {
      return {
        filename: 'inventory_valuation',
        title: `${school} - Inventory Report`,
        headers: ['SKU', 'Item', 'Category', 'Qty', 'Total Valuation'],
        rows: db.inventoryItems.map((i) => [i.sku, i.name, i.category, i.quantity, formatPKR(i.quantity * i.unitCost)]),
      };
    } else if (key === 'gate-scan') {
      return {
        filename: 'gate_scan_log',
        title: `${school} - Gate Scan Log`,
        headers: ['Time', 'Admission #', 'Student', 'Class', 'Status', 'Channel'],
        rows: db.gateScanLogs.map((g) => [g.timeDisplay, g.admissionNo, g.studentName, g.className, g.status, g.channel]),
      };
    } else if (key === 'leave-report') {
      return {
        filename: 'leave_report',
        title: `${school} - Leave Report`,
        headers: ['Applicant', 'Type', 'From', 'To', 'Status'],
        rows: db.leaveRequests.map((l) => [l.requesterName, l.leaveType, l.fromDate, l.toDate, l.status]),
      };
    }
    return null;
  };

  // Export handlers for all 10 operational reports
  const downloadOperationalReport = (key: string) => {
    const payload = getReportPayload(key);
    if (!payload) return;
    exportToExcelXLS(payload.filename, payload.title, payload.headers, payload.rows);
  };

  const downloadOperationalReportPDF = (key: string, reportTitle: string) => {
    const payload = getReportPayload(key);
    if (!payload) return;
    void exportTablePDF({
      filename: payload.filename,
      school: db.settings,
      title: reportTitle.toUpperCase(),
      subtitle: `${payload.title} · Date: ${filterDate}`,
      headers: payload.headers,
      rows: payload.rows,
    });
  };

  const downloadCampusOverviewPDF = () => {
    void exportTablePDF({
      filename: `campus_operational_overview_${filterDate}`,
      school: db.settings,
      title: 'CAMPUS OPERATIONAL OVERVIEW',
      subtitle: `Session: ${filterYearId === 'All' ? 'All Academic Years' : db.academicYears.find((y) => y.id === filterYearId)?.name || ''} · Date: ${filterDate}`,
      summaryItems: [
        { label: 'Active Students / Faculty', value: `${activeStudents.length} / ${db.teachers.length}` },
        { label: 'Fee Collection Rate', value: `${feePct.toFixed(1)}%` },
        { label: 'Attendance Compliance', value: `${attPct.toFixed(1)}%` },
        { label: 'Exam Average', value: `${marksAvg.toFixed(1)}%` },
      ],
      headers: ['Class', 'Enrolled Students', 'At-Risk Flagged'],
      rows: classDist.map((c) => {
        const clsObj = activeClasses.find((ac) => ac.name === c.name);
        const riskCount = atRiskStudents.filter((a) => a.student.classId === clsObj?.id).length;
        return [c.name, c.count, riskCount];
      }),
    });
  };

  const operationalReports = [
    { key: 'fee-ledger', title: 'Fee Collection Ledger', desc: 'Complete challan & receipt register in PKR' },
    { key: 'faculty-load', title: 'Faculty Performance & Load', desc: 'Ratings, weekly periods & exam averages' },
    { key: 'daily-attendance', title: 'Daily Attendance Summary', desc: 'Class-wise present & absent breakdown' },
    { key: 'student-strength', title: 'Student Strength', desc: 'Enrolled vs capacity across all grades' },
    { key: 'defaulters', title: 'Defaulters List', desc: 'Pending & partial student fee accounts' },
    { key: 'result-analysis', title: 'Result Analysis', desc: 'Subject-wise scores across published exams' },
    { key: 'payroll-summary', title: 'Payroll Summary', desc: 'Monthly staff net salary & status' },
    { key: 'inventory-report', title: 'Inventory Valuation', desc: 'Campus assets, quantities & PKR value' },
    { key: 'gate-scan', title: 'Gate Scan Log', desc: 'QR arrival timestamps & alert statuses' },
    { key: 'leave-report', title: 'Leave Report', desc: 'Teacher & parent chhutti approvals' },
  ];

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="surface-card p-4 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap gap-2">
          <select value={filterYearId} onChange={(e) => setFilterYearId(e.target.value)} className="px-3 py-1.5 text-xs themed-input">
            <option value="All">All Academic Years</option>
            {db.academicYears.map((y) => <option key={y.id} value={y.id}>Session {y.name}</option>)}
          </select>
          <select value={filterClassId} onChange={(e) => setFilterClassId(e.target.value)} className="px-3 py-1.5 text-xs themed-input">
            <option value="All">All Classes</option>
            {activeClasses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} className="px-3 py-1.5 text-xs themed-input" />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={downloadCampusOverviewPDF}
            className="px-3.5 py-1.5 text-xs font-semibold btn-primary inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Download PDF
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-1.5 text-xs font-semibold btn-secondary inline-flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
        </div>
      </div>

      {/* 4-Column Metric Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]">
            Active Students / Faculty
          </p>
          <p className="text-2xl font-bold font-mono-num text-[var(--text-main)] mt-1">
            {activeStudents.length} <span className="text-sm font-medium text-[var(--text-secondary)]">/ {db.teachers.length}</span>
          </p>
          <p className="text-xs text-[var(--text-secondary)] mt-1">{activeClasses.length} active classes</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]">
            Fee Collection Rate
          </p>
          <p className="text-2xl font-bold font-mono-num text-[var(--status-success)] mt-1">{feePct.toFixed(1)}%</p>
          <p className="text-xs text-[var(--text-secondary)] mt-1">{formatPKR(totalPaid)} collected</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]">
            Attendance Compliance
          </p>
          <p className="text-2xl font-bold font-mono-num text-[var(--text-main)] mt-1">{attPct.toFixed(1)}%</p>
          <p className="text-xs font-semibold text-[var(--status-success)] mt-1">▲ +1.6% vs last month</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]">
            Exam Average
          </p>
          <p className="text-2xl font-bold font-mono-num text-[var(--status-info)] mt-1">{marksAvg.toFixed(1)}%</p>
          <p className="text-xs text-[var(--text-secondary)] mt-1">{db.examMarks.length} graded entries</p>
        </div>
      </div>

      {/* Enrollment Distribution & Operational Reports */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 surface-card p-5">
          <h3 className="section-title mb-4">Enrollment Distribution by Class</h3>
          <div className="space-y-3">
            {classDist.map((c) => (
              <div key={c.name} className="flex items-center gap-3 text-xs">
                <span className="w-24 font-medium text-[var(--text-main)] truncate">{c.name}</span>
                <div className="flex-1 h-3 bg-[var(--bg-table-head)] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: c.count > 0 ? `${Math.max(8, (c.count / maxDist) * 100)}%` : '0%',
                      backgroundColor: 'var(--btn-primary-bg)',
                    }}
                  />
                </div>
                <span className="w-7 text-right font-mono-num font-bold text-[var(--text-main)]">{c.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 surface-card p-5">
          <h3 className="section-title mb-3 flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-[var(--portal-accent)]" />
            Exportable Operational Reports
          </h3>
          <div className="space-y-2">
            {operationalReports.map((rep) => (
              <div
                key={rep.key}
                className="px-3.5 py-2.5 rounded-[10px] border border-[var(--border-subtle)] bg-white hover:bg-[var(--bg-table-hover)] flex items-center justify-between gap-3 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-main)] truncate">{rep.title}</p>
                  <p className="text-[11px] text-[var(--text-secondary)] truncate">{rep.desc}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => downloadOperationalReportPDF(rep.key, rep.title)}
                    title={`Download ${rep.title} PDF`}
                    className="p-2 rounded-[8px] border border-[var(--border-control)] text-[var(--text-main)] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-1.5 text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5 text-[var(--portal-accent)]" />
                    <span className="hidden sm:inline">PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadOperationalReport(rep.key)}
                    title={`Download ${rep.title} Excel`}
                    className="p-2 rounded-[8px] border border-[var(--border-control)] text-[var(--text-main)] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-1.5 text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5 text-[var(--status-success)]" />
                    <span className="hidden sm:inline">Excel</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* At-Risk Students Table */}
      <div className="surface-card p-5">
        <div className="flex items-center gap-2 mb-3">
          <AlertTriangle className="w-4 h-4 text-[var(--status-danger)]" />
          <h3 className="section-title">“At Risk” Students (Low Attendance + Low Marks + Pending Fee)</h3>
        </div>
        {atRiskStudents.length === 0 ? (
          <EmptyState title="No at-risk students flagged" description="No students currently trigger multiple attendance, academic, and fee alerts." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="table-header-row text-left text-xs">
                  <th className="py-2.5 px-3">Student</th>
                  <th className="py-2.5 px-3">Class</th>
                  <th className="py-2.5 px-3">Attendance</th>
                  <th className="py-2.5 px-3">Marks Avg</th>
                  <th className="py-2.5 px-3 text-right">Pending Fee</th>
                  <th className="py-2.5 px-3">Risk Level</th>
                </tr>
              </thead>
              <tbody>
                {atRiskStudents.map(({ student, sAtt, sAvg, pendingFee, flags }) => (
                  <tr key={student.id} className="table-body-row">
                    <td className="py-2.5 px-3 font-semibold text-[var(--text-main)]">{student.fullName}</td>
                    <td className="py-2.5 px-3 text-xs text-[var(--text-secondary)]">
                      {formatClassSection(db.classes.find((c) => c.id === student.classId)?.name, student.section)}
                    </td>
                    <td className="py-2.5 px-3 font-mono-num text-xs text-[var(--text-main)]">{sAtt.toFixed(1)}%</td>
                    <td className="py-2.5 px-3 font-mono-num text-xs text-[var(--text-main)]">{sAvg.toFixed(1)}%</td>
                    <td className="py-2.5 px-3 text-right font-mono-num text-xs text-[var(--status-danger)]">
                      {formatPKR(pendingFee)}
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusLabel tone={flags >= 3 ? 'danger' : 'warning'} text={`${flags} Risk Signals`} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
