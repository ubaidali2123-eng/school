import { WhatsAppMessageType, WhatsAppSafetySettings } from '../types/whatsapp';

export interface SendMessagePayload {
  to: string;
  studentId: string;
  studentName: string;
  messageType: WhatsAppMessageType;
  body: string;
  batchName?: string;
}

export interface SendMessageResult {
  ok: boolean;
  demo: true;
  messageId: string;
  deliveredAt: string;
  status: 'Delivered' | 'Sent' | 'Failed';
  errorReason?: string;
}

/**
 * Single demo service function for all WhatsApp sends.
 * Replace this implementation with a real server-side WhatsApp Business Cloud API
 * call when a backend is connected. Never store tokens or credentials in frontend code.
 */
export async function sendMessage(payload: SendMessagePayload): Promise<SendMessageResult> {
  // Simulate brief network latency in demo mode
  await new Promise((resolve) => setTimeout(resolve, 120));

  const cleaned = payload.to.replace(/[\s-]/g, '');
  if (!cleaned) {
    return {
      ok: false,
      demo: true,
      messageId: `wa-demo-${Date.now()}-fail`,
      deliveredAt: new Date().toISOString(),
      status: 'Failed',
      errorReason: 'Missing WhatsApp number (demo)',
    };
  }
  if (!/^\+92\d{10}$/.test(cleaned)) {
    return {
      ok: false,
      demo: true,
      messageId: `wa-demo-${Date.now()}-invalid`,
      deliveredAt: new Date().toISOString(),
      status: 'Failed',
      errorReason: 'Invalid +92 format (demo)',
    };
  }

  // Deterministic low-rate simulated failure (~6%) for realistic queue testing
  const hash = (payload.studentId + payload.messageType).split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  if (hash % 17 === 0) {
    return {
      ok: false,
      demo: true,
      messageId: `wa-demo-${Date.now()}-${hash}`,
      deliveredAt: new Date().toISOString(),
      status: 'Failed',
      errorReason: 'Simulated network timeout (demo)',
    };
  }

  return {
    ok: true,
    demo: true,
    messageId: `wa-demo-${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`,
    deliveredAt: new Date().toISOString(),
    status: hash % 5 === 0 ? 'Sent' : 'Delivered',
  };
}

export function maskWhatsAppNumber(raw: string): string {
  const cleaned = raw.replace(/[\s-]/g, '');
  if (!cleaned) return 'No number';
  if (cleaned.length < 7) return cleaned;
  return `${cleaned.slice(0, 6)}••••${cleaned.slice(-3)}`;
}

export function isValidPakWhatsApp(raw: string): boolean {
  return /^\+92\d{10}$/.test(raw.replace(/[\s-]/g, ''));
}

export function computeSafetyScore(safety: WhatsAppSafetySettings): {
  label: 'Safe' | 'Careful' | 'Risky';
  tone: 'success' | 'warning' | 'danger';
  reason: string;
} {
  const avgDelay = (safety.delayMinSec + safety.delayMaxSec) / 2;
  if (
    safety.dailyLimit <= 150 &&
    avgDelay >= 20 &&
    safety.batchSize <= 25 &&
    safety.skipOptedOut &&
    safety.workingHoursOnly
  ) {
    return {
      label: 'Safe',
      tone: 'success',
      reason: 'Conservative daily limit, random delays, working hours, and opt-out protection are active.',
    };
  }
  if (safety.dailyLimit <= 300 && avgDelay >= 10 && safety.skipOptedOut) {
    return {
      label: 'Careful',
      tone: 'warning',
      reason: 'Moderate sending speed or volume. Keep monitoring failures and parent responses.',
    };
  }
  return {
    label: 'Risky',
    tone: 'danger',
    reason: 'High daily limit, short delays, or disabled opt-out protection increases ban risk.',
  };
}

export function interpolateWhatsAppTemplate(
  template: string,
  vars: {
    studentName: string;
    classLabel: string;
    fatherName: string;
    date: string;
    feeAmount: string;
    month: string;
    schoolName: string;
  }
): string {
  return template
    .replace(/\{\{studentName\}\}/g, vars.studentName)
    .replace(/\{\{class\}\}/g, vars.classLabel)
    .replace(/\{\{fatherName\}\}/g, vars.fatherName)
    .replace(/\{\{date\}\}/g, vars.date)
    .replace(/\{\{feeAmount\}\}/g, vars.feeAmount)
    .replace(/\{\{month\}\}/g, vars.month)
    .replace(/\{\{schoolName\}\}/g, vars.schoolName);
}

export function isChecklistComplete(c: {
  dedicatedSchoolNumber: boolean;
  parentOptInConsent: boolean;
  warmUpSchedule: boolean;
  workingHoursRespected: boolean;
  noSensitiveData: boolean;
}): boolean {
  return (
    c.dedicatedSchoolNumber &&
    c.parentOptInConsent &&
    c.warmUpSchedule &&
    c.workingHoursRespected &&
    c.noSensitiveData
  );
}
