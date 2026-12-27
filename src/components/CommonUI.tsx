import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { AlertTriangle, CheckCircle2, Clock, Info, X, CalendarPlus } from 'lucide-react';

export const AttendanceGauge: React.FC<{
  percentage: number;
  deltaVsLastMonth: number;
  label?: string;
  size?: number;
}> = ({ percentage, deltaVsLastMonth, label = 'Attendance', size = 164 }) => {
  const clamped = Math.max(0, Math.min(100, percentage));
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = Math.PI * radius; // semicircle
  const offset = circumference - (clamped / 100) * circumference;
  const isUp = deltaVsLastMonth >= 0;

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative" style={{ width: size, height: size * 0.62 }}>
        <svg width={size} height={size * 0.62} viewBox={`0 0 ${size} ${size * 0.62}`}>
          <path
            d={`M ${strokeWidth / 2} ${size * 0.56} A ${radius} ${radius} 0 0 1 ${size - strokeWidth / 2} ${size * 0.56}`}
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
          <path
            d={`M ${strokeWidth / 2} ${size * 0.56} A ${radius} ${radius} 0 0 1 ${size - strokeWidth / 2} ${size * 0.56}`}
            fill="none"
            stroke="var(--gauge-green)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <div className="absolute inset-x-0 bottom-1 flex flex-col items-center">
          <span className="font-display text-[26px] leading-none font-bold tabular-nums" style={{ color: 'var(--text-main)' }}>
            {clamped.toFixed(1)}%
          </span>
          <span className="text-[12px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            {label}
          </span>
        </div>
      </div>
      <div
        className="mt-2 text-xs font-semibold tabular-nums flex items-center gap-1"
        style={{ color: isUp ? 'var(--status-success)' : 'var(--status-danger)' }}
      >
        <span>{isUp ? '▲' : '▼'}</span>
        <span>
          {isUp ? '+' : ''}
          {deltaVsLastMonth.toFixed(1)}% vs last month
        </span>
      </div>
    </div>
  );
};

export const QRCodeBox: React.FC<{ value: string; size?: number; className?: string }> = ({
  value,
  size = 84,
  className = '',
}) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value || 'EMPTY', {
      width: size * 2,
      margin: 1,
      color: { dark: '#1E2229', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size, borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
        className={`bg-[#F6F6F4] border rounded flex items-center justify-center text-[10px] ${className}`}
      >
        QR
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt={`QR Code for ${value}`}
      width={size}
      height={size}
      className={`rounded bg-white ${className}`}
    />
  );
};

export const StatusLabel: React.FC<{
  tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  text: string;
}> = ({ tone, text }) => {
  const map = {
    success: { color: 'var(--status-success)', Icon: CheckCircle2 },
    warning: { color: 'var(--status-warning)', Icon: Clock },
    danger: { color: 'var(--status-danger)', Icon: AlertTriangle },
    info: { color: 'var(--status-info)', Icon: Info },
    neutral: { color: 'var(--text-secondary)', Icon: Info },
  }[tone];

  const Icon = map.Icon;
  return (
    <span
      className="inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap"
      style={{ color: map.color }}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{text}</span>
    </span>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <div
    className="surface-card p-10 text-center flex flex-col items-center justify-center"
  >
    <div
      className="w-12 h-12 rounded-full flex items-center justify-center mb-3"
      style={{ backgroundColor: 'var(--bg-table-head)', color: 'var(--text-secondary)' }}
    >
      <Info className="w-5 h-5" />
    </div>
    <h3 className="text-base font-semibold mb-1" style={{ color: 'var(--text-main)' }}>
      {title}
    </h3>
    <p className="text-sm max-w-md mb-5" style={{ color: 'var(--text-secondary)' }}>
      {description}
    </p>
    {actionLabel && onAction && (
      <button
        onClick={onAction}
        className="btn-primary px-4 py-2 text-sm font-medium"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export const AcademicYearMissingBanner: React.FC<{
  onCreateClick: () => void;
}> = ({ onCreateClick }) => (
  <div
    className="rounded-xl border p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    style={{
      backgroundColor: 'var(--status-warning-soft)',
      borderColor: '#EBD39D',
      color: 'var(--text-main)',
    }}
  >
    <div className="flex items-start gap-3">
      <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--status-warning)' }} />
      <div>
        <p className="text-sm font-semibold">No current academic year is active</p>
        <p className="text-xs" style={{ color: 'var(--status-warning)' }}>
          Leave, fees, exams, and attendance require an active academic year (e.g. 2026-2027).
        </p>
      </div>
    </div>
    <button
      onClick={onCreateClick}
      className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold shrink-0 whitespace-nowrap"
    >
      <CalendarPlus className="w-4 h-4" />
      Create academic year
    </button>
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  maxWidth?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, maxWidth = 'max-w-2xl', children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-[1px]">
      <div
        className={`w-full ${maxWidth} max-h-[90vh] flex flex-col surface-card shadow-xl overflow-hidden`}
      >
        <div
          className="px-5 py-3.5 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
        >
          <h3 className="text-base font-semibold" style={{ color: 'var(--text-main)' }}>
            {title}
          </h3>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-[10px] hover:bg-black/5 transition-colors"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};
