import React, { useEffect } from 'react';
import { Info, ShieldAlert } from 'lucide-react';
import { useSchool } from '../../../context/SchoolContext';
import { ensureWhatsAppSeed } from '../../../data/whatsappData';
import { WhatsAppLoginPage } from './WhatsAppLoginPage';
import { WhatsAppSendPage } from './WhatsAppSendPage';
import { WhatsAppQueueStatusPage } from './WhatsAppQueueStatusPage';
import { WhatsAppQueueHistoryPage } from './WhatsAppQueueHistoryPage';
import { WhatsAppSafetyPage } from './WhatsAppSafetyPage';

export type WhatsAppSection = 'login' | 'send' | 'queue' | 'history' | 'safety';

export const WhatsAppModule: React.FC<{
  section: WhatsAppSection;
  onSwitchSection?: (sec: WhatsAppSection) => void;
}> = ({ section, onSwitchSection }) => {
  const { db, setDb, hasPermission } = useSchool();

  useEffect(() => {
    if (!db.whatsapp || db.whatsapp.contacts.length === 0) {
      setDb((prev) => ensureWhatsAppSeed(prev));
    }
  }, [db.whatsapp, setDb]);

  if (!hasPermission('manage_whatsapp')) {
    return (
      <div className="surface-card p-10 text-center space-y-2 max-w-lg mx-auto">
        <ShieldAlert className="w-8 h-8 mx-auto text-[#D9902F]" />
        <h3 className="text-base font-semibold" style={{ color: 'var(--text-main)' }}>
          WhatsApp Access Restricted
        </h3>
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          Only Admin, Principal, and Accountant (Fee Reminders only) can access WhatsApp Messages.
        </p>
      </div>
    );
  }

  if (!db.whatsapp) {
    return (
      <div className="surface-card p-8 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
        Loading WhatsApp demo workspace...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#CBD5E1] bg-[#F1F5F9] px-4 py-2 text-xs font-medium text-[#334155] flex items-center gap-2">
        <Info className="w-4 h-4 text-[#475569] shrink-0" />
        <span>
          <strong>Demo mode: messages are simulated.</strong> No real WhatsApp login, session tokens, or outbound messages are sent from this frontend.
        </span>
      </div>

      {section === 'login' && (
        <WhatsAppLoginPage onOpenSafety={() => onSwitchSection?.('safety')} />
      )}
      {section === 'send' && (
        <WhatsAppSendPage
          onOpenQueue={() => onSwitchSection?.('queue')}
          onOpenSafety={() => onSwitchSection?.('safety')}
        />
      )}
      {section === 'queue' && <WhatsAppQueueStatusPage />}
      {section === 'history' && <WhatsAppQueueHistoryPage />}
      {section === 'safety' && <WhatsAppSafetyPage />}
    </div>
  );
};
