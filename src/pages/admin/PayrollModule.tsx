import React from 'react';
import { PayrollManager } from '../../shared/payroll';

export const PayrollModule: React.FC<{ section: 'monthly' | 'setup' }> = ({ section }) => {
  return <PayrollManager initialTab={section === 'setup' ? 'setup' : 'monthly'} />;
};
