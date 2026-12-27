import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  CheckCircle2,
  LogOut,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { useSchool } from '../../../context/SchoolContext';
import { StatusLabel } from '../../../components/CommonUI';

const ScannableWhatsAppQr: React.FC<{ payload: string }> = ({ payload }) => {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [qrError, setQrError] = useState<string>('');

  useEffect(() => {
    let active = true;
    setQrError('');
    QRCode.toDataURL(payload, {
      width: 220,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0F1F3D',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setQrError('Could not generate QR code.');
      });
    return () => {
      active = false;
    };
  }, [payload]);

  if (qrError) {
    return (
      <div className="w-[220px] h-[220px] mx-auto rounded-xl border border-[#FECACA] bg-[#FEF2F2] flex items-center justify-center p-4 text-xs text-[#991B1B] text-center">
        {qrError}
      </div>
    );
  }

  if (!dataUrl) {
    return (
      <div
        className="w-[220px] h-[220px] mx-auto rounded-xl border bg-[#F8FAFC] flex items-center justify-center text-xs text-[#64748B]"
        style={{ borderColor: '#CBD5E1' }}
      >
        Generating QR code...
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt="WhatsApp Login QR code (demo)"
      className="w-[220px] h-[220px] mx-auto rounded-xl border bg-white p-1"
      style={{ borderColor: '#CBD5E1' }}
    />
  );
};

export const WhatsAppLoginPage: React.FC<{ onOpenSafety?: () => void }> = ({ onOpenSafety }) => {
  const { db, setDb, session, logActivity } = useSchool();
  const wa = db.whatsapp!;
  const isAllowedLogin =
    session?.subRoleLabel === 'Admin' || session?.subRoleLabel === 'Principal';

  const [qrSeed, setQrSeed] = useState(1);
  const [sessionToken, setSessionToken] = useState(() =>
    Math.random().toString(36).slice(2, 10).toUpperCase()
  );

  const qrPayload = `WA-DEMO|${db.settings.schoolName}|device:${wa.deviceName}|seq:${qrSeed}|token:${sessionToken}`;

  const handleRefreshQr = () => {
    setQrSeed((s) => s + 1);
    setSessionToken(Math.random().toString(36).slice(2, 10).toUpperCase());
  };

  const handleSimulateScan = () => {
    const now = new Date().toISOString();
    setDb((prev) => ({
      ...prev,
      whatsapp: prev.whatsapp
        ? {
            ...prev.whatsapp,
            connectionStatus: 'Connected',
            lastConnectedAt: now,
          }
        : prev.whatsapp,
    }));
    logActivity(
      'WhatsApp Connected (demo)',
      'Simulated QR link scan for dedicated school number (demo).'
    );
  };

  const handleReconnect = () => {
    handleRefreshQr();
    setDb((prev) => ({
      ...prev,
      whatsapp: prev.whatsapp
        ? { ...prev.whatsapp, connectionStatus: 'Connecting' }
        : prev.whatsapp,
    }));
  };

  const handleDisconnect = () => {
    handleRefreshQr();
    setDb((prev) => ({
      ...prev,
      whatsapp: prev.whatsapp
        ? { ...prev.whatsapp, connectionStatus: 'Not connected' }
        : prev.whatsapp,
    }));
    logActivity(
      'WhatsApp Disconnected (demo)',
      'Disconnected simulated WhatsApp session (demo).'
    );
  };

  const statusTone =
    wa.connectionStatus === 'Connected'
      ? 'success'
      : wa.connectionStatus === 'Connecting'
      ? 'warning'
      : 'neutral';

  return (
    <div className="space-y-4 max-w-4xl">
      <div>
        <h2 className="text-lg font-bold" style={{ color: 'var(--text-main)' }}>
          WhatsApp Login
        </h2>
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          Scan the QR code below to link the school office WhatsApp number (demo mode).
        </p>
      </div>

      {/* Red warning card */}
      <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs text-[#991B1B] flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[#D4574B] shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">
              Use only the school&apos;s own dedicated number — never a personal number.
            </p>
            <p className="mt-0.5 text-[#7F1D1D]">
              Prefer the official WhatsApp Business app or Cloud API. Unofficial linked-device automation can lead to a number ban.
            </p>
          </div>
        </div>
        {onOpenSafety && (
          <button
            type="button"
            onClick={onOpenSafety}
            className="px-3 py-1.5 rounded-lg bg-[#D4574B] text-white font-semibold hover:bg-[#B9463B] inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Safety Guidelines
          </button>
        )}
      </div>

      {/* Connection Status Card */}
      <div className="surface-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: wa.connectionStatus === 'Connected' ? '#E8F6EF' : '#F1F5F9',
                color: wa.connectionStatus === 'Connected' ? '#2E9E6B' : '#475569',
              }}
            >
              <Smartphone className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold" style={{ color: 'var(--text-main)' }}>
                  Connection Status
                </h3>
                <StatusLabel tone={statusTone} text={wa.connectionStatus} />
              </div>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Device: {wa.deviceName}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {wa.connectionStatus === 'Connected' && (
              <>
                <button
                  type="button"
                  disabled={!isAllowedLogin}
                  onClick={handleReconnect}
                  className="btn-secondary px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Reconnect (Show QR)
                </button>
                <button
                  type="button"
                  disabled={!isAllowedLogin}
                  onClick={handleDisconnect}
                  className="px-3.5 py-2 rounded-[9px] border border-[#FECACA] bg-[#FEF2F2] text-[#D4574B] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Disconnect
                </button>
              </>
            )}
          </div>
        </div>

        <div
          className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t pt-4 text-xs"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="p-3 rounded-lg bg-[#F8FAFC]">
            <span className="text-[#64748B] block">Connected Number (Masked)</span>
            <strong className="font-mono-num text-sm">
              {wa.connectionStatus === 'Connected' ? wa.maskedSchoolNumber : 'Not linked'}
            </strong>
          </div>
          <div className="p-3 rounded-lg bg-[#F8FAFC]">
            <span className="text-[#64748B] block">Device Name</span>
            <strong className="text-sm">{wa.deviceName}</strong>
          </div>
          <div className="p-3 rounded-lg bg-[#F8FAFC]">
            <span className="text-[#64748B] block">Last Connected</span>
            <strong className="font-mono-num text-sm">
              {wa.lastConnectedAt ? new Date(wa.lastConnectedAt).toLocaleString() : 'Never'}
            </strong>
          </div>
        </div>

        {!isAllowedLogin && (
          <p className="text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-3 py-2">
            Only Admin and Principal accounts can connect or disconnect the school WhatsApp session.
          </p>
        )}
      </div>

      {/* Inline QR Code Linking Card */}
      <div className="surface-card p-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-5 text-center space-y-2.5">
            <ScannableWhatsAppQr payload={qrPayload} />
            <p className="text-[11px] font-mono text-[#64748B]">
              Session Token: {sessionToken}
            </p>
            <p className="text-[11px] text-[#64748B]">
              Demo QR code — scannable by any camera, does not connect to live WhatsApp servers.
            </p>
          </div>

          <div className="md:col-span-7 space-y-4 text-xs">
            <div className="flex items-center gap-2">
              <QrCode className="w-4 h-4" style={{ color: 'var(--portal-accent)' }} />
              <h3 className="text-sm font-bold" style={{ color: 'var(--text-main)' }}>
                Link School WhatsApp via QR Code
              </h3>
            </div>

            <ol className="list-decimal pl-5 space-y-1.5 text-[#334155]">
              <li>Open <strong>WhatsApp</strong> on the dedicated school phone.</li>
              <li>Tap <strong>Settings</strong> or <strong>Menu</strong>, then open <strong>Linked devices</strong>.</li>
              <li>Tap <strong>Link a device</strong>.</li>
              <li>
                Point the phone camera at this QR code to inspect the demo session link (click{' '}
                <strong>Simulate scan</strong> below to mark Connected in demo mode).
              </li>
            </ol>

            <div
              className="flex flex-wrap items-center gap-2.5 pt-3 border-t"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <button
                type="button"
                onClick={handleRefreshQr}
                className="btn-secondary px-3.5 py-2 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh QR
              </button>
              <button
                type="button"
                disabled={!isAllowedLogin}
                onClick={handleSimulateScan}
                className="btn-success px-4 py-2 font-semibold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {wa.connectionStatus === 'Connected' ? 'Refresh Connected Status' : 'Simulate scan'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
