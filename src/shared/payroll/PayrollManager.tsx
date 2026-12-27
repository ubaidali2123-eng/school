import React, { useState, useEffect } from 'react';
import { ShieldAlert } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { MonthlyPayrollTab } from './MonthlyPayrollTab';
import { SalarySetupTab } from './SalarySetupTab';
import { AdvancesLoansTab } from './AdvancesLoansTab';
import { BonusIncrementTab } from './BonusIncrementTab';
import { PayrollReportsTab } from './PayrollReportsTab';
import { PayrollSettingsTab } from './PayrollSettingsTab';

type PayrollTab = 'monthly' | 'setup' | 'advances' | 'bonuses' | 'reports' | 'settings';

const TABS: { id: PayrollTab; label: string }[] = [
  { id: 'monthly', label: 'Monthly Payroll' },
  { id: 'setup', label: 'Salary Setup' },
  { id: 'advances', label: 'Advances and Loans' },
  { id: 'bonuses', label: 'Bonus and Increment' },
  { id: 'reports', label: 'Reports' },
  { id: 'settings', label: 'Settings' },
];

export const PayrollManager: React.FC<{ initialTab?: PayrollTab }> = ({ initialTab = 'monthly' }) => {
  const { session, hasPermission } = useSchool();
  const [tab, setTab] = useState<PayrollTab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  if (session?.portal !== 'admin' || !hasPermission('manage_payroll')) {
    return (
      <div className="surface-card p-8 text-center space-y-2 max-w-lg mx-auto">
        <ShieldAlert className="w-8 h-8 mx-auto" style={{ color: 'var(--status-danger)' }} />
        <h3 className="text-base font-semibold">Payroll Access Restricted</h3>
        <p className="text-xs text-[var(--text-secondary)]">
          Only authorized Finance / Admin roles with payroll permissions may view or process school payroll.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Segmented 6-Tab Navigation */}
      <div className="flex flex-wrap gap-1.5 no-print">
        <div
          className="flex flex-wrap items-center gap-1 p-1 rounded-[10px] bg-white border"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className="px-3.5 py-1.5 rounded-[8px] text-xs font-semibold transition-colors whitespace-nowrap"
              style={
                tab === t.id
                  ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF' }
                  : { color: 'var(--text-secondary)' }
              }
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'monthly' && <MonthlyPayrollTab />}
      {tab === 'setup' && <SalarySetupTab />}
      {tab === 'advances' && <AdvancesLoansTab />}
      {tab === 'bonuses' && <BonusIncrementTab />}
      {tab === 'reports' && <PayrollReportsTab />}
      {tab === 'settings' && <PayrollSettingsTab />}
    </div>
  );
};
