import React, { useState } from 'react';
import { Edit3, Plus, UserCheck } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { StaffSalarySetup } from '../../types/school';
import { formatPKR, todayISO } from '../../utils/formatters';
import { Modal, StatusLabel } from '../../components/CommonUI';
import { PersonAvatar } from '../../components/Avatar';
import { computeAllowancesSum } from './payrollCalculations';
import { FinalSettlementModal } from './FinalSettlementModal';

export const SalarySetupTab: React.FC = () => {
  const { db, setDb, logActivity } = useSchool();
  const [deptFilter, setDeptFilter] = useState('All');
  const [search, setSearch] = useState('');

  // Add non-teaching staff
  const [addOpen, setAddOpen] = useState(false);
  const [stName, setStName] = useState('');
  const [stRole, setStRole] = useState('Clerk');
  const [stDept, setStDept] = useState('Administration');
  const [stBasic, setStBasic] = useState(35000);
  const [stHouseRent, setStHouseRent] = useState(2500);
  const [stMedical, setStMedical] = useState(1500);
  const [stTransport, setStTransport] = useState(1000);
  const [stType, setStType] = useState<StaffSalarySetup['salaryType']>('Monthly');
  const [stMethod, setStMethod] = useState<'Bank' | 'Cash' | 'JazzCash' | 'Easypaisa'>('Bank');

  // Edit setup modal
  const [editTarget, setEditTarget] = useState<StaffSalarySetup | null>(null);
  const [basicSalary, setBasicSalary] = useState(0);
  const [houseRent, setHouseRent] = useState(0);
  const [medical, setMedical] = useState(0);
  const [transport, setTransport] = useState(0);
  const [costOfLiving, setCostOfLiving] = useState(0);
  const [inchargeAllowance, setInchargeAllowance] = useState(0);
  const [extraDuty, setExtraDuty] = useState(0);
  const [providentFund, setProvidentFund] = useState(0);
  const [otherDeduction, setOtherDeduction] = useState(0);
  const [advanceLoanInstallment, setAdvanceLoanInstallment] = useState(0);
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'Bank' | 'Cash' | 'JazzCash' | 'Easypaisa'>('Bank');
  const [staffStatus, setStaffStatus] = useState<'Active' | 'On Leave' | 'Left'>('Active');

  // Final settlement
  const [settlementStaff, setSettlementStaff] = useState<StaffSalarySetup | null>(null);

  const visibleStaff = db.salarySetups.filter((s) => {
    if (s.archived && s.status !== 'Left') return false;
    if (deptFilter !== 'All' && (s.department || 'General') !== deptFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return s.staffName.toLowerCase().includes(q) || s.role.toLowerCase().includes(q);
    }
    return true;
  });

  const openEdit = (s: StaffSalarySetup) => {
    setEditTarget(s);
    setBasicSalary(s.basicSalary);
    setHouseRent(s.houseRent || 0);
    setMedical(s.medical || 0);
    setTransport(s.transport || 0);
    setCostOfLiving(s.costOfLiving || 0);
    setInchargeAllowance(s.inchargeAllowance || 0);
    setExtraDuty(s.extraDuty || 0);
    setProvidentFund(s.providentFund || 0);
    setOtherDeduction(s.otherDeduction || s.deductions || 0);
    setAdvanceLoanInstallment(s.advanceLoanInstallment || 0);
    setBankName(s.bankName || '');
    setAccountNumber(s.accountNumber || '');
    setPaymentMethod(s.paymentMethod || 'Bank');
    setStaffStatus(s.status || 'Active');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    const totalAllow = houseRent + medical + transport + costOfLiving + inchargeAllowance + extraDuty;
    const prevNet = editTarget.basicSalary + computeAllowancesSum(editTarget) - (editTarget.deductions + editTarget.advanceLoanInstallment);
    const nextNet = basicSalary + totalAllow - (providentFund + otherDeduction + advanceLoanInstallment);

    setDb((prev) => ({
      ...prev,
      salarySetups: prev.salarySetups.map((x) =>
        x.id === editTarget.id
          ? {
              ...x,
              basicSalary,
              allowances: totalAllow,
              houseRent,
              medical,
              transport,
              costOfLiving,
              inchargeAllowance,
              extraDuty,
              providentFund,
              otherDeduction,
              deductions: otherDeduction,
              advanceLoanInstallment,
              bankName: bankName.trim(),
              accountNumber: accountNumber.trim(),
              paymentMethod,
              status: staffStatus,
              incrementHistory:
                nextNet !== prevNet
                  ? [{ date: todayISO(), previousNet: prevNet, newNet: nextNet, note: 'Salary structure updated' }, ...x.incrementHistory]
                  : x.incrementHistory,
            }
          : x
      ),
    }));
    logActivity('Salary Setup Updated', `Updated pay structure & bank details for ${editTarget.staffName}`);
    setEditTarget(null);
  };

  const handleAddSupportStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stName.trim()) return;
    const allow = stHouseRent + stMedical + stTransport;
    setDb((prev) => ({
      ...prev,
      salarySetups: [
        ...prev.salarySetups,
        {
          id: `ss-${Date.now()}`,
          staffId: `stf-${Date.now()}`,
          staffName: stName.trim(),
          role: stRole,
          department: stDept,
          joiningDate: todayISO(),
          employmentType: 'Full-Time',
          status: 'Active',
          basicSalary: stBasic,
          allowances: allow,
          houseRent: stHouseRent,
          medical: stMedical,
          transport: stTransport,
          costOfLiving: 0,
          inchargeAllowance: 0,
          extraDuty: 0,
          deductions: 0,
          providentFund: 0,
          otherDeduction: 0,
          advanceLoanInstallment: 0,
          salaryType: stType,
          paymentMethod: stMethod,
          archived: false,
          incrementHistory: [],
        },
      ],
    }));
    logActivity('Support Staff Added', `Added ${stName.trim()} (${stRole}) to Payroll`);
    setAddOpen(false);
    setStName('');
  };

  const departments = ['All', ...Array.from(new Set(db.salarySetups.map((s) => s.department || 'General')))];

  return (
    <div className="space-y-4">
      <div className="surface-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="themed-input px-3 py-1.5 text-xs"
          >
            {departments.map((d) => (
              <option key={d} value={d}>{d === 'All' ? 'All Departments' : d}</option>
            ))}
          </select>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search staff name or role..."
            className="themed-input px-3 py-1.5 text-xs w-56"
          />
        </div>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="btn-primary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Support Staff
        </button>
      </div>

      {/* Staff Setup Table */}
      <div className="surface-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="table-header-row border-b border-[var(--border-subtle)] text-left text-xs">
              <th className="py-3 px-4">Staff Member</th>
              <th className="py-3 px-4">Department</th>
              <th className="py-3 px-4 text-right">Basic</th>
              <th className="py-3 px-4 text-right">Allowances</th>
              <th className="py-3 px-4 text-right">PF / Ded</th>
              <th className="py-3 px-4 text-right">Est. Net</th>
              <th className="py-3 px-4">Payment</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {visibleStaff.map((s) => {
              const teacher = db.teachers.find((t) => t.id === s.staffId);
              const photo = teacher?.photoUrl || s.photoUrl;
              const allow = computeAllowancesSum(s);
              const ded = (s.providentFund || 0) + (s.otherDeduction || s.deductions || 0) + (s.advanceLoanInstallment || 0);
              const estNet = s.basicSalary + allow - ded;
              const st = s.status || 'Active';

              return (
                <tr key={s.id} className="table-body-row">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <PersonAvatar name={s.staffName} photoUrl={photo} size="sm" />
                      <div>
                        <p className="font-semibold text-[var(--text-main)]">{s.staffName}</p>
                        <p className="text-[11px] text-[var(--text-secondary)]">{s.role}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-[var(--text-secondary)]">{s.department || 'Faculty'}</td>
                  <td className="py-3 px-4 text-right font-mono-num">{formatPKR(s.basicSalary)}</td>
                  <td className="py-3 px-4 text-right font-mono-num text-[var(--status-success)]">+{formatPKR(allow)}</td>
                  <td className="py-3 px-4 text-right font-mono-num text-[var(--status-danger)]">-{formatPKR(ded)}</td>
                  <td className="py-3 px-4 text-right font-mono-num font-bold">{formatPKR(estNet)}</td>
                  <td className="py-3 px-4 text-xs text-[var(--text-secondary)]">
                    {s.paymentMethod || 'Bank'}
                    {s.bankName ? ` · ${s.bankName}` : ''}
                  </td>
                  <td className="py-3 px-4">
                    <StatusLabel
                      tone={st === 'Active' ? 'success' : st === 'On Leave' ? 'warning' : 'danger'}
                      text={st}
                    />
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(s)}
                      className="btn-secondary px-2.5 py-1 text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Edit3 className="w-3 h-3" /> Edit
                    </button>
                    {st === 'Left' && !s.archived && (
                      <button
                        type="button"
                        onClick={() => setSettlementStaff(s)}
                        className="btn-primary px-2.5 py-1 text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <UserCheck className="w-3 h-3" /> Final Settlement
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Edit Staff Salary Modal */}
      <Modal open={!!editTarget} onClose={() => setEditTarget(null)} title={`Salary Structure · ${editTarget?.staffName || ''}`} maxWidth="max-w-2xl">
        <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-semibold mb-1">Basic Salary</label>
              <input type="number" min={0} value={basicSalary} onChange={(e) => setBasicSalary(Number(e.target.value))} className="themed-input w-full px-2.5 py-1.5 font-mono-num" />
            </div>
            <div>
              <label className="block font-semibold mb-1">House Rent</label>
              <input type="number" min={0} value={houseRent} onChange={(e) => setHouseRent(Number(e.target.value))} className="themed-input w-full px-2.5 py-1.5 font-mono-num" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Medical</label>
              <input type="number" min={0} value={medical} onChange={(e) => setMedical(Number(e.target.value))} className="themed-input w-full px-2.5 py-1.5 font-mono-num" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Transport</label>
              <input type="number" min={0} value={transport} onChange={(e) => setTransport(Number(e.target.value))} className="themed-input w-full px-2.5 py-1.5 font-mono-num" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Cost of Living</label>
              <input type="number" min={0} value={costOfLiving} onChange={(e) => setCostOfLiving(Number(e.target.value))} className="themed-input w-full px-2.5 py-1.5 font-mono-num" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Incharge Allowance</label>
              <input type="number" min={0} value={inchargeAllowance} onChange={(e) => setInchargeAllowance(Number(e.target.value))} className="themed-input w-full px-2.5 py-1.5 font-mono-num" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Extra Duty</label>
              <input type="number" min={0} value={extraDuty} onChange={(e) => setExtraDuty(Number(e.target.value))} className="themed-input w-full px-2.5 py-1.5 font-mono-num" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Provident Fund (PKR)</label>
              <input type="number" min={0} value={providentFund} onChange={(e) => setProvidentFund(Number(e.target.value))} className="themed-input w-full px-2.5 py-1.5 font-mono-num" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Other Deduction</label>
              <input type="number" min={0} value={otherDeduction} onChange={(e) => setOtherDeduction(Number(e.target.value))} className="themed-input w-full px-2.5 py-1.5 font-mono-num" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Advance Installment</label>
              <input type="number" min={0} value={advanceLoanInstallment} onChange={(e) => setAdvanceLoanInstallment(Number(e.target.value))} className="themed-input w-full px-2.5 py-1.5 font-mono-num" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Employment Status</label>
              <select value={staffStatus} onChange={(e) => setStaffStatus(e.target.value as 'Active' | 'On Leave' | 'Left')} className="themed-input w-full px-2.5 py-1.5">
                <option value="Active">Active</option>
                <option value="On Leave">On Leave</option>
                <option value="Left">Left (Enable Final Settlement)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Payment Method</label>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as 'Bank' | 'Cash' | 'JazzCash' | 'Easypaisa')} className="themed-input w-full px-2.5 py-1.5">
                <option value="Bank">Bank</option>
                <option value="Cash">Cash</option>
                <option value="JazzCash">JazzCash</option>
                <option value="Easypaisa">Easypaisa</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="block font-semibold mb-1">Bank Name</label>
              <input value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="e.g., Meezan Bank" className="themed-input w-full px-2.5 py-1.5" />
            </div>
            <div className="col-span-2">
              <label className="block font-semibold mb-1">Account / Wallet Number</label>
              <input value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} placeholder="Account or IBAN" className="themed-input w-full px-2.5 py-1.5 font-mono-num" />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <button type="button" onClick={() => setEditTarget(null)} className="btn-secondary px-4 py-2 font-semibold">Cancel</button>
            <button type="submit" className="btn-primary px-4 py-2 font-semibold">Save Salary Setup</button>
          </div>
        </form>
      </Modal>

      {/* Add Support Staff Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Support / Admin Staff" maxWidth="max-w-lg">
        <form onSubmit={handleAddSupportStaff} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Full Name *</label>
            <input required value={stName} onChange={(e) => setStName(e.target.value)} placeholder="e.g. Tariq Mehmood" className="themed-input w-full px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Role</label>
              <select value={stRole} onChange={(e) => setStRole(e.target.value)} className="themed-input w-full px-3 py-2">
                <option value="Clerk">Clerk</option>
                <option value="Peon">Peon / Office Boy</option>
                <option value="Driver">Bus Driver</option>
                <option value="Security Guard">Security Guard</option>
                <option value="Librarian">Librarian</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Department</label>
              <select value={stDept} onChange={(e) => setStDept(e.target.value)} className="themed-input w-full px-3 py-2">
                {(db.payrollSettings.departments || ['Administration', 'Support & Transport']).map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Basic Salary (PKR)</label>
              <input type="number" min={0} value={stBasic} onChange={(e) => setStBasic(Number(e.target.value))} className="themed-input w-full px-3 py-2 font-mono-num" />
            </div>
            <div>
              <label className="block font-semibold mb-1">House Rent (PKR)</label>
              <input type="number" min={0} value={stHouseRent} onChange={(e) => setStHouseRent(Number(e.target.value))} className="themed-input w-full px-3 py-2 font-mono-num" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Medical (PKR)</label>
              <input type="number" min={0} value={stMedical} onChange={(e) => setStMedical(Number(e.target.value))} className="themed-input w-full px-3 py-2 font-mono-num" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Transport (PKR)</label>
              <input type="number" min={0} value={stTransport} onChange={(e) => setStTransport(Number(e.target.value))} className="themed-input w-full px-3 py-2 font-mono-num" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Pay Cycle</label>
              <select value={stType} onChange={(e) => setStType(e.target.value as StaffSalarySetup['salaryType'])} className="themed-input w-full px-3 py-2">
                <option value="Monthly">Monthly</option>
                <option value="Contract">Contract</option>
                <option value="Hourly">Hourly</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Payment Method</label>
              <select value={stMethod} onChange={(e) => setStMethod(e.target.value as 'Bank' | 'Cash' | 'JazzCash' | 'Easypaisa')} className="themed-input w-full px-3 py-2">
                <option value="Cash">Cash</option>
                <option value="Bank">Bank</option>
                <option value="JazzCash">JazzCash</option>
                <option value="Easypaisa">Easypaisa</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddOpen(false)} className="btn-secondary px-4 py-2 font-semibold">Cancel</button>
            <button type="submit" className="btn-primary px-4 py-2 font-semibold">Add Staff</button>
          </div>
        </form>
      </Modal>

      <FinalSettlementModal staff={settlementStaff} onClose={() => setSettlementStaff(null)} />
    </div>
  );
};
