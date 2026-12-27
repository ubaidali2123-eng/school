import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
  Phone,
  ShieldCheck,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import { useSchool } from '../../../context/SchoolContext';
import { computeSafetyScore, isChecklistComplete } from '../../../services/whatsappService';
import { StatusLabel } from '../../../components/CommonUI';

const SAFETY_CARDS = [
  {
    title: 'Use a Dedicated School Number',
    Icon: Phone,
    body: 'Never link a personal phone number. Prefer the official WhatsApp Business app or official Cloud API; unofficial linked-device automation can lead to a ban.',
  },
  {
    title: 'Parent Opt-In & Consent',
    Icon: UserCheck,
    body: 'Only message parents who gave explicit permission (opt-in). Always respect "STOP" replies. Never send ads, spam, or messages to non-consenting contacts.',
  },
  {
    title: 'Warm Up New Numbers Slowly',
    Icon: TrendingUp,
    body: 'Start with 20 to 30 messages per day in the first week and increase volume gradually as parents engage and reply normally.',
  },
  {
    title: 'Keep Volume Modest & Personalized',
    Icon: ShieldCheck,
    body: 'Use random delays between messages, send in small batches, avoid identical long blasts, and personalize every message with the student’s name.',
  },
  {
    title: 'Daytime Hours & School Identity',
    Icon: Clock,
    body: 'Send only during working hours (e.g., 9 AM to 7 PM). Avoid repeated reminders on the same day and include the school’s name in every message.',
  },
  {
    title: 'No Suspicious Links or Sensitive Data',
    Icon: Lock,
    body: 'Do not send shortened/suspicious links, exam marks, or another child’s private records over bulk WhatsApp messages.',
  },
  {
    title: 'Monitor Failures & Keep Backup Channels',
    Icon: AlertTriangle,
    body: 'Stop and inspect immediately if multiple messages fail or parents report the number. Keep official SMS and in-app notifications as backup channels.',
  },
];

export const WhatsAppSafetyPage: React.FC = () => {
  const { db, setDb, logActivity } = useSchool();
  const wa = db.whatsapp!;
  const score = computeSafetyScore(wa.safety);
  const allTicked = isChecklistComplete(wa.checklist);

  const toggleCheck = (key: keyof typeof wa.checklist) => {
    if (key === 'acknowledgedAt') return;
    setDb((prev) => {
      if (!prev.whatsapp) return prev;
      const nextChecklist = {
        ...prev.whatsapp.checklist,
        [key]: !prev.whatsapp.checklist[key],
      };
      const done = isChecklistComplete(nextChecklist);
      if (done && !prev.whatsapp.checklist.acknowledgedAt) {
        nextChecklist.acknowledgedAt = new Date().toISOString();
      }
      return {
        ...prev,
        whatsapp: { ...prev.whatsapp, checklist: nextChecklist },
      };
    });
    logActivity('WhatsApp Safety Checklist Updated (demo)', `Toggled checklist item: ${key}`);
  };

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold" style={{ color: 'var(--text-main)' }}>
            Safety Guidelines
          </h2>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Review best practices and complete the required checklist before your first simulated send.
          </p>
        </div>
        <div className="surface-card px-4 py-2.5 flex items-center gap-3 text-xs">
          <span className="font-semibold text-[#4B5875]">Current Safety Score:</span>
          <StatusLabel tone={score.tone} text={score.label} />
        </div>
      </div>

      <div className="rounded-xl border border-[#E3E8EE] bg-white px-4 py-3 text-xs text-[#4B5875]">
        <strong>Assessment:</strong> {score.reason} (Daily limit: <strong className="font-mono-num">{wa.safety.dailyLimit}</strong>, Random delay:{' '}
        <strong className="font-mono-num">{wa.safety.delayMinSec}–{wa.safety.delayMaxSec}s</strong>, Batch size:{' '}
        <strong className="font-mono-num">{wa.safety.batchSize}</strong>)
      </div>

      {/* Required Pre-Send Checklist */}
      <div className="surface-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold" style={{ color: 'var(--text-main)' }}>
            Required Pre-Send Admin Checklist
          </h3>
          {allTicked ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2E9E6B]">
              <CheckCircle2 className="w-4 h-4" />
              Ready to send (demo)
            </span>
          ) : (
            <span className="text-xs font-semibold text-[#D9902F]">Tick all 5 items to enable sending</span>
          )}
        </div>
        <div className="space-y-2 text-xs">
          {[
            { key: 'dedicatedSchoolNumber', text: 'I will use a dedicated school number (never a personal number).' },
            { key: 'parentOptInConsent', text: 'Only opted-in parents are messaged and "STOP" requests are honored.' },
            { key: 'warmUpSchedule', text: 'A new number will be warmed up slowly (20–30 messages/day initially).' },
            { key: 'workingHoursRespected', text: 'Messages are scheduled during daytime hours with random delays.' },
            { key: 'noSensitiveData', text: 'No suspicious links, exam marks, or other children’s data will be sent.' },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer hover:bg-[#F8FAFC]"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <input
                type="checkbox"
                checked={Boolean(wa.checklist[item.key as keyof typeof wa.checklist])}
                onChange={() => toggleCheck(item.key as keyof typeof wa.checklist)}
                className="w-4 h-4 accent-[#1D4ED8]"
              />
              <span className="font-medium">{item.text}</span>
            </label>
          ))}
        </div>
      </div>

      {/* 7 Clear Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {SAFETY_CARDS.map((card) => {
          const Icon = card.Icon;
          return (
            <div key={card.title} className="surface-card p-4 space-y-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <h4 className="text-sm font-bold" style={{ color: 'var(--text-main)' }}>
                  {card.title}
                </h4>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {card.body}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
};
