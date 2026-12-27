import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { TaxSlab } from '../../types/school';

export const PayrollSettingsTab: React.FC = () => {
  const { db, setDb, logActivity } = useSchool();
  const settings = db.payrollSettings;
  const slabs: TaxSlab[] = settings.taxSlabs || [];

  const updateField = (patch: Partial<typeof settings>) => {
    setDb((prev) => ({
      ...prev,
      payrollSettings: { ...prev.payrollSettings, ...patch },
    }));
  };

  const updateSlab = (id: string, patch: Partial<TaxSlab>) => {
    updateField({
      taxSlabs: slabs.map((sl) => (sl.id === id ? { ...sl, ...patch } : sl)),
    });
  };

  const addSlab = () => {
    updateField({
      taxSlabs: [
        ...slabs,
        {
          id: `slab-${Date.now()}`,
          label: 'Custom Bracket',
          minMonthly: 100001,
          maxMonthly: 200000,
          pct: 7.5,
        },
      ],
    });
    logActivity('Payroll Rules Updated', 'Added tax slab rule');
  };

  const removeSlab = (id: string) => {
    updateField({ taxSlabs: slabs.filter((sl) => sl.id !== id) });
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="surface-card p-5 space-y-4">
        <h3 className="text-sm font-semibold text-[var(--text-main)]">
          Attendance Deduction, EOBI &amp; Provident Fund Rules
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-semibold mb-1">Standard Days in Month</label>
            <input
              type="number"
              min={20}
              max={31}
              value={settings.daysInMonth ?? 30}
              onChange={(e) => updateField({ daysInMonth: Number(e.target.value) })}
              className="themed-input w-full px-3 py-2 font-mono-num"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Late-to-Absent Ratio (e.g. 3 lates = 1 absent)</label>
            <input
              type="number"
              min={1}
              max={10}
              value={settings.lateToAbsentRatio ?? 3}
              onChange={(e) => updateField({ lateToAbsentRatio: Number(e.target.value) })}
              className="themed-input w-full px-3 py-2 font-mono-num"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Free Approved Leaves / Month</label>
            <input
              type="number"
              min={0}
              max={10}
              value={settings.freeLeavesPerMonth ?? 1}
              onChange={(e) => updateField({ freeLeavesPerMonth: Number(e.target.value) })}
              className="themed-input w-full px-3 py-2 font-mono-num"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">EOBI Contribution (%)</label>
            <input
              type="number"
              min={0}
              step={0.5}
              value={settings.eobiPct ?? 1}
              onChange={(e) => updateField({ eobiPct: Number(e.target.value) })}
              className="themed-input w-full px-3 py-2 font-mono-num"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">EOBI Fixed Fallback (PKR)</label>
            <input
              type="number"
              min={0}
              value={settings.eobiFixed}
              onChange={(e) => updateField({ eobiFixed: Number(e.target.value) })}
              className="themed-input w-full px-3 py-2 font-mono-num"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Provident Fund (% of Basic)</label>
            <input
              type="number"
              min={0}
              step={0.5}
              value={settings.pfPct ?? 4}
              onChange={(e) => updateField({ pfPct: Number(e.target.value) })}
              className="themed-input w-full px-3 py-2 font-mono-num"
            />
          </div>
        </div>
      </div>

      {/* Editable Tax Slabs */}
      <div className="surface-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-main)]">Monthly Income Tax Slabs (PKR)</h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Payroll generation automatically matches gross monthly salary against these slabs.
            </p>
          </div>
          <button
            type="button"
            onClick={addSlab}
            className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Add Tax Slab
          </button>
        </div>

        <div className="overflow-x-auto border rounded-[10px]" style={{ borderColor: 'var(--border-subtle)' }}>
          <table className="w-full text-xs">
            <thead>
              <tr className="table-header-row border-b border-[var(--border-subtle)] text-left">
                <th className="py-2.5 px-3">Slab Label</th>
                <th className="py-2.5 px-3">Min Gross (PKR)</th>
                <th className="py-2.5 px-3">Max Gross (PKR)</th>
                <th className="py-2.5 px-3">Tax (%)</th>
                <th className="py-2.5 px-3 text-right">Remove</th>
              </tr>
            </thead>
            <tbody>
              {slabs.map((sl) => (
                <tr key={sl.id} className="table-body-row">
                  <td className="py-2 px-3">
                    <input
                      value={sl.label}
                      onChange={(e) => updateSlab(sl.id, { label: e.target.value })}
                      className="themed-input w-full px-2 py-1 text-xs"
                    />
                  </td>
                  <td className="py-2 px-3">
                    <input
                      type="number"
                      value={sl.minMonthly}
                      onChange={(e) => updateSlab(sl.id, { minMonthly: Number(e.target.value) })}
                      className="themed-input w-28 px-2 py-1 text-xs font-mono-num"
                    />
                  </td>
                  <td className="py-2 px-3">
                    <input
                      type="number"
                      value={sl.maxMonthly}
                      onChange={(e) => updateSlab(sl.id, { maxMonthly: Number(e.target.value) })}
                      className="themed-input w-28 px-2 py-1 text-xs font-mono-num"
                    />
                  </td>
                  <td className="py-2 px-3">
                    <input
                      type="number"
                      step={0.5}
                      value={sl.pct}
                      onChange={(e) => updateSlab(sl.id, { pct: Number(e.target.value) })}
                      className="themed-input w-20 px-2 py-1 text-xs font-mono-num"
                    />
                  </td>
                  <td className="py-2 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => removeSlab(sl.id)}
                      className="p-1 rounded hover:bg-black/5"
                      style={{ color: 'var(--status-danger)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
