import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  DownloadCloud,
  KeyRound,
  Loader2,
  ShieldAlert,
  Upload,
  Wifi,
} from 'lucide-react';
import { SchoolDatabase, SocialAiConfig, SocialBrandKit } from '../../types/school';

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;
const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_LOGO_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

const CHAT_MODEL_CHIPS = [
  'claude-sonnet-5-5',
  'claude-sonnet-4-5',
  'claude-3-7-sonnet-latest',
  'claude-3-5-haiku-latest',
  'gemini-4-hydrogen',
];

const IMAGE_MODEL_CHIPS = [
  'gemini-2.5-flash-image',
  'gemini-3.1-flash-lite-image',
  'gemini-nano-banana-3',
  'gemini-3-pro-image',
];

const TYPOGRAPHY_OPTIONS = [
  'Plus Jakarta Sans',
  'Inter',
  'Poppins',
  'Playfair Display',
  'Noto Nastaliq Urdu',
];

const CURATED_BRAND_SWATCHES = [
  '#0F172A',
  '#0F1F3D',
  '#2563EB',
  '#059669',
  '#0F766E',
  '#D97706',
  '#EA580C',
  '#1E293B',
];

const FORBIDDEN_HUE_REGEX = /pink|rose|magenta|fuchsia/i;

type EnvStatusMap = {
  ANTHROPIC_API_KEY: boolean;
  ANTHROPIC_BASE_URL: boolean;
  GEMINI_API_KEY: boolean;
  OPENROUTER_API_KEY: boolean;
  CUSTOM_AI_API_KEY: boolean;
  CUSTOM_AI_ENDPOINT: boolean;
};

type ProviderTestResult = {
  ok: boolean;
  model: string;
  message: string;
  latencyMs?: number;
};

export const SocialSettingsPanel: React.FC<{
  db: SchoolDatabase;
  brandKit: SocialBrandKit;
  aiConfig: SocialAiConfig;
  isUrdu?: boolean;
  isAdmin?: boolean;
  initialTab?: 'api' | 'branding';
  onSaveBrandKit: (next: SocialBrandKit, logoUrl?: string, schoolName?: string) => void;
  onSaveAiConfig: (next: SocialAiConfig) => void;
  onImportFromPortal: () => void;
  onNotify: (msg: string) => void;
}> = ({
  db,
  brandKit,
  aiConfig,
  isUrdu = false,
  isAdmin = true,
  initialTab = 'api',
  onSaveBrandKit,
  onSaveAiConfig,
  onImportFromPortal,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<'api' | 'branding'>(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // API configuration state
  const [provider, setProvider] = useState<SocialAiConfig['provider']>(
    aiConfig.provider || 'Anthropic Claude'
  );
  const [providerDisplayName, setProviderDisplayName] = useState<string>(
    aiConfig.providerDisplayName || 'Anthropic Claude'
  );
  const [chatModel, setChatModel] = useState<string>(aiConfig.chatModel || 'claude-sonnet-5-5');
  const [imageProvider, setImageProvider] = useState<NonNullable<SocialAiConfig['imageProvider']>>(
    aiConfig.imageProvider || 'Google Gemini (Free)'
  );
  const [imageModel, setImageModel] = useState<string>(
    aiConfig.imageModel || 'gemini-2.5-flash-image'
  );
  const [imageEndpoint, setImageEndpoint] = useState<string>(aiConfig.imageEndpoint || '');

  // School branding state
  const [draftSchoolName, setDraftSchoolName] = useState<string>(
    db.settings.schoolName || 'Crestline International School'
  );
  const [draftLogo, setDraftLogo] = useState<string>(db.settings.logoUrl || '');
  const [primaryColor, setPrimaryColor] = useState<string>(brandKit.primaryColor || '#0F172A');
  const [secondaryColor, setSecondaryColor] = useState<string>(brandKit.secondaryColor || '#2563EB');
  const [phone, setPhone] = useState<string>(brandKit.phone || db.settings.phone || '');
  const [website, setWebsite] = useState<string>(brandKit.website || '');
  const [typography, setTypography] = useState<string>(
    TYPOGRAPHY_OPTIONS.includes(brandKit.typography) ? brandKit.typography : 'Plus Jakarta Sans'
  );
  const [address, setAddress] = useState<string>(brandKit.address || db.settings.address || '');
  const [featuredTagline, setFeaturedTagline] = useState<string>(
    brandKit.featuredTagline || db.settings.tagline || ''
  );

  // Server status, loading, and validation states
  const [envStatus, setEnvStatus] = useState<EnvStatusMap | null>(null);
  const [savingApi, setSavingApi] = useState(false);
  const [savingBrand, setSavingBrand] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResults, setTestResults] = useState<{
    claude: ProviderTestResult;
    gemini: ProviderTestResult;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [logoError, setLogoError] = useState<string>('');

  // Load persisted settings & boolean env secret status on mount
  useEffect(() => {
    let active = true;
    fetch('/api/settings')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (data.envStatus) setEnvStatus(data.envStatus as EnvStatusMap);
        if (data.aiConfig) {
          setProvider((data.aiConfig.provider || 'Anthropic Claude') as SocialAiConfig['provider']);
          setProviderDisplayName(data.aiConfig.providerDisplayName || 'Anthropic Claude');
          setChatModel(data.aiConfig.chatModel || 'claude-sonnet-5-5');
          setImageProvider(
            (data.aiConfig.imageProvider || 'Google Gemini (Free)') as NonNullable<
              SocialAiConfig['imageProvider']
            >
          );
          setImageModel(data.aiConfig.imageModel || 'gemini-2.5-flash-image');
          setImageEndpoint(data.aiConfig.imageEndpoint || '');
        }
        if (data.branding && data.branding.brandingSaved) {
          setDraftSchoolName(data.branding.schoolName || 'Crestline International School');
          if (data.branding.logoUrl) setDraftLogo(data.branding.logoUrl);
          setPrimaryColor(data.branding.primaryColor || '#0F172A');
          setSecondaryColor(data.branding.secondaryColor || '#2563EB');
          setPhone(data.branding.phone || '');
          setWebsite(data.branding.website || '');
          setTypography(
            TYPOGRAPHY_OPTIONS.includes(data.branding.typography)
              ? data.branding.typography
              : 'Plus Jakarta Sans'
          );
          setAddress(data.branding.address || '');
          setFeaturedTagline(data.branding.featuredTagline || '');
        }
      })
      .catch(() => {
        // Offline / preview graceful fallback
      });
    return () => {
      active = false;
    };
  }, []);

  if (!isAdmin) {
    return (
      <div className="bg-white rounded-[16px] border border-[#E2E8F0] p-10 text-center space-y-2.5 font-['Plus_Jakarta_Sans',system-ui,sans-serif]">
        <ShieldAlert className="w-8 h-8 text-[#B45309] mx-auto" />
        <h2 className="text-base font-bold text-[#0F172A]">Admin access required</h2>
        <p className="text-xs text-[#64748B] max-w-sm mx-auto">
          Only administrators can view or edit Studio settings. Teachers, students, and parents do
          not have access to this page.
        </p>
      </div>
    );
  }

  const handleSaveApiConfig = async () => {
    setErrorMsg('');
    if (!chatModel.trim()) {
      setErrorMsg('Please enter a chat model name.');
      return;
    }
    if (!imageModel.trim()) {
      setErrorMsg('Please enter an image generation model name.');
      return;
    }
    if (imageEndpoint.trim() && !/^https?:\/\//i.test(imageEndpoint.trim())) {
      setErrorMsg('Image API endpoint must start with https:// or http:// (or leave empty for default).');
      return;
    }

    setSavingApi(true);
    try {
      const payload = {
        aiConfig: {
          provider,
          providerDisplayName: providerDisplayName.trim() || provider,
          chatModel: chatModel.trim(),
          imageProvider,
          imageModel: imageModel.trim(),
          imageEndpoint: imageEndpoint.trim(),
        },
      };
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-portal-role': 'admin',
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || 'Could not save API configuration.');
        return;
      }
      if (data.envStatus) setEnvStatus(data.envStatus as EnvStatusMap);
      onSaveAiConfig({
        provider: data.aiConfig.provider,
        providerDisplayName: data.aiConfig.providerDisplayName,
        chatModel: data.aiConfig.chatModel,
        imageProvider: data.aiConfig.imageProvider,
        imageModel: data.aiConfig.imageModel,
        endpoint: aiConfig.endpoint || '/api/chat',
        imageEndpoint: data.aiConfig.imageEndpoint || '',
        updatedAt: data.aiConfig.updatedAt,
      });
      onNotify('Configuration saved');
    } catch {
      setErrorMsg('Network error while saving API configuration.');
    } finally {
      setSavingApi(false);
    }
  };

  const handleTestConnection = async () => {
    setErrorMsg('');
    setTesting(true);
    setTestResults(null);
    try {
      const res = await fetch('/api/settings/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chatModel: chatModel.trim(),
          imageModel: imageModel.trim(),
        }),
      });
      const data = await res.json();
      if (data.envStatus) setEnvStatus(data.envStatus as EnvStatusMap);
      if (data.claude && data.gemini) {
        setTestResults({ claude: data.claude, gemini: data.gemini });
      } else {
        setErrorMsg('Unexpected response from connection test endpoint.');
      }
    } catch {
      setErrorMsg('Could not reach /api/settings/test on the server.');
    } finally {
      setTesting(false);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLogoError('');
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!ALLOWED_LOGO_TYPES.has(file.type)) {
      setLogoError('Please upload a PNG, JPG, or WebP image file.');
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setLogoError('Logo file must be 2 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setDraftLogo(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveBranding = async () => {
    setErrorMsg('');
    if (!draftSchoolName.trim()) {
      setErrorMsg('School name is required.');
      return;
    }
    if (!HEX_COLOR_RE.test(primaryColor.trim())) {
      setErrorMsg('Primary brand color must be a valid 6-digit hex color (e.g. #0F172A).');
      return;
    }
    if (!HEX_COLOR_RE.test(secondaryColor.trim())) {
      setErrorMsg('Secondary brand color must be a valid 6-digit hex color (e.g. #2563EB).');
      return;
    }
    const safeTagline = FORBIDDEN_HUE_REGEX.test(featuredTagline)
      ? featuredTagline.replace(FORBIDDEN_HUE_REGEX, 'navy')
      : featuredTagline;

    setSavingBrand(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-portal-role': 'admin',
        },
        body: JSON.stringify({
          branding: {
            schoolName: draftSchoolName.trim(),
            logoUrl: draftLogo,
            primaryColor: primaryColor.trim().toUpperCase(),
            secondaryColor: secondaryColor.trim().toUpperCase(),
            phone: phone.trim(),
            website: website.trim(),
            typography,
            address: address.trim(),
            featuredTagline: safeTagline.trim(),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || 'Could not save school branding.');
        return;
      }

      const nextKit: SocialBrandKit = {
        ...brandKit,
        primaryColor: data.branding.primaryColor,
        secondaryColor: data.branding.secondaryColor,
        accentColor: data.branding.secondaryColor,
        phone: data.branding.phone,
        website: data.branding.website,
        typography: data.branding.typography,
        address: data.branding.address,
        featuredTagline: data.branding.featuredTagline,
        brandingSaved: true,
      };
      onSaveBrandKit(nextKit, data.branding.logoUrl || draftLogo, data.branding.schoolName);
      onNotify('Branding saved');
    } catch {
      setErrorMsg('Network error while saving branding.');
    } finally {
      setSavingBrand(false);
    }
  };

  const statusBadge = (isSet: boolean | undefined) => (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
        envStatus === null
          ? 'bg-[#F1F5F9] text-[#64748B]'
          : isSet
          ? 'bg-[#DCFCE7] text-[#15803D]'
          : 'bg-[#FEF3C7] text-[#B45309]'
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          envStatus === null ? 'bg-[#94A3B8]' : isSet ? 'bg-[#16A34A]' : 'bg-[#D97706]'
        }`}
      />
      {envStatus === null ? 'Checking...' : isSet ? 'Configured' : 'Missing'}
    </span>
  );

  return (
    <div className="space-y-5 font-['Plus_Jakarta_Sans',system-ui,sans-serif]">
      {/* Page Header + Top-Right Two Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className={`text-2xl font-bold tracking-tight text-[#0F172A] ${isUrdu ? 'font-urdu text-3xl' : ''}`}>
            {isUrdu ? 'اسٹوڈیو سیٹنگز' : 'Studio settings'}
          </h1>
          <p className={`text-sm text-[#64748B] mt-0.5 ${isUrdu ? 'font-urdu text-base' : ''}`}>
            {isUrdu
              ? 'اے آئی پرووائیڈرز، ماڈلز اور اپنی مستقل اسکول برانڈ شناخت مرتب کریں۔'
              : 'Configure AI providers, models, and your permanent school brand identity.'}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#F1F5F9] border border-[#E2E8F0]">
          <button
            type="button"
            onClick={() => {
              setActiveTab('api');
              setErrorMsg('');
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
              activeTab === 'api'
                ? 'bg-[#0F172A] text-white shadow-xs'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            API configuration
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('branding');
              setErrorMsg('');
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
              activeTab === 'branding'
                ? 'bg-[#0F172A] text-white shadow-xs'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            School branding
          </button>
        </div>
      </div>

      {/* Inline Validation / Error Banner */}
      {errorMsg && (
        <div className="rounded-[14px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#B91C1C] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {activeTab === 'api' ? (
        <div className="space-y-5">
          {/* Top Security Info Box */}
          <div className="rounded-[16px] border border-[#BFDBFE] bg-[#EFF6FF] p-4 flex items-start gap-3 text-xs text-[#1E3A8A]">
            <div className="w-8 h-8 rounded-full bg-white border border-[#BFDBFE] flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4 text-[#2563EB]" />
            </div>
            <p className="leading-relaxed pt-0.5">
              API keys are managed exclusively as server environment variables in{' '}
              <strong>Settings &gt; Secrets</strong> and are never exposed to the browser or saved
              in plain files. To use Claude with a custom gateway URL, add{' '}
              <span className="font-mono font-semibold">ANTHROPIC_API_KEY</span> and{' '}
              <span className="font-mono font-semibold">ANTHROPIC_BASE_URL</span> there.
            </p>
          </div>

          {/* Section 1: Chat & design assistant (LLM) */}
          <div className="bg-white rounded-[16px] border border-[#E2E8F0] p-6 space-y-5 shadow-2xs">
            <div className="border-b border-[#F1F5F9] pb-3.5">
              <h2 className="text-base font-bold text-[#0F172A]">
                Chat &amp; design assistant (LLM)
              </h2>
              <p className="text-xs text-[#64748B] mt-1">
                Ideal for conversational design planning, bilingual captions, and iterative edits.
                Pair with an image provider below to render PNG/JPG artwork.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1.5">AI provider</label>
                <select
                  value={provider}
                  onChange={(e) => {
                    const next = e.target.value as SocialAiConfig['provider'];
                    setProvider(next);
                    setProviderDisplayName(next);
                  }}
                  className="w-full px-3.5 py-2.5 border border-[#CBD5E1] rounded-[12px] bg-white text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="Anthropic Claude">Anthropic Claude</option>
                  <option value="Gemini Server Proxy">Gemini Server Proxy</option>
                  <option value="OpenRouter">OpenRouter</option>
                  <option value="Custom AI Gateway">Custom AI Gateway</option>
                  <option value="Local Template Engine">Local Template Engine</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#0F172A] mb-1.5">
                  Provider display name
                </label>
                <input
                  type="text"
                  value={providerDisplayName}
                  onChange={(e) => setProviderDisplayName(e.target.value)}
                  placeholder="Anthropic Claude"
                  className="w-full px-3.5 py-2.5 border border-[#CBD5E1] rounded-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block font-semibold text-[#0F172A] mb-1.5">
                  API key status (read only)
                </label>
                <div className="px-3.5 py-2.5 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[#334155]">ANTHROPIC_API_KEY</span>
                  {statusBadge(envStatus?.ANTHROPIC_API_KEY)}
                </div>
                <p className="text-[11px] text-[#64748B] mt-1.5">
                  The key comes from the <span className="font-mono">ANTHROPIC_API_KEY</span>{' '}
                  secret on the server.
                  {envStatus?.ANTHROPIC_BASE_URL && (
                    <span className="ml-1 text-[#15803D] font-medium">
                      Custom ANTHROPIC_BASE_URL detected.
                    </span>
                  )}
                </p>
              </div>

              <div className="md:col-span-2 space-y-2">
                <label className="block font-semibold text-[#0F172A]">Model name</label>
                <input
                  type="text"
                  value={chatModel}
                  onChange={(e) => setChatModel(e.target.value)}
                  placeholder="claude-sonnet-5-5"
                  className="w-full px-3.5 py-2.5 border border-[#CBD5E1] rounded-[12px] font-mono text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
                <div className="flex flex-wrap gap-1.5">
                  {CHAT_MODEL_CHIPS.map((m) => {
                    const active = chatModel.trim() === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setChatModel(m)}
                        className={`px-3 py-1 rounded-full text-[11px] font-mono font-medium border transition-colors ${
                          active
                            ? 'bg-[#0F172A] text-white border-[#0F172A]'
                            : 'bg-[#F8FAFC] text-[#334155] border-[#CBD5E1] hover:border-[#2563EB] hover:text-[#2563EB]'
                        }`}
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {testResults?.claude && (
              <div
                className={`p-3 rounded-[12px] border text-xs flex items-start gap-2 ${
                  testResults.claude.ok
                    ? 'bg-[#DCFCE7]/70 border-[#86EFAC] text-[#15803D]'
                    : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                }`}
              >
                {testResults.claude.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <div>
                  <span className="font-bold">
                    {testResults.claude.ok ? 'Connected' : 'Failed'}
                  </span>{' '}
                  <span className="font-mono text-[11px]">({testResults.claude.model})</span>
                  {testResults.claude.latencyMs !== undefined && (
                    <span className="ml-1.5 text-[11px] opacity-80">
                      · {testResults.claude.latencyMs}ms
                    </span>
                  )}
                  <p className="mt-0.5">{testResults.claude.message}</p>
                </div>
              </div>
            )}
          </div>

          {/* Section 2: Image generation model */}
          <div className="bg-white rounded-[16px] border border-[#E2E8F0] p-6 space-y-5 shadow-2xs">
            <div className="border-b border-[#F1F5F9] pb-3.5">
              <h2 className="text-base font-bold text-[#0F172A]">Image generation model</h2>
              <p className="text-xs text-[#64748B] mt-1">
                Runs on your free GEMINI_API_KEY to compute accurate, complete social media posts
                with dynamic layouts, in both English and Urdu typography, gradients, and clean
                exported as 4:5 PNG/JPG.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1.5">Image provider</label>
                <select
                  value={imageProvider}
                  onChange={(e) =>
                    setImageProvider(
                      e.target.value as NonNullable<SocialAiConfig['imageProvider']>
                    )
                  }
                  className="w-full px-3.5 py-2.5 border border-[#CBD5E1] rounded-[12px] bg-white text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="Google Gemini (Free)">Google Gemini (Free)</option>
                  <option value="Gemini Server Proxy">Gemini Server Proxy</option>
                  <option value="Local Canvas Renderer">Local Canvas Renderer</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#0F172A] mb-1.5">
                  Key status (read only)
                </label>
                <div className="px-3.5 py-2.5 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-2">
                  <span className="font-mono text-[#334155]">GEMINI_API_KEY</span>
                  {statusBadge(envStatus?.GEMINI_API_KEY)}
                </div>
              </div>

              <div className="md:col-span-2 space-y-2">
                <label className="block font-semibold text-[#0F172A]">Image model name</label>
                <input
                  type="text"
                  value={imageModel}
                  onChange={(e) => setImageModel(e.target.value)}
                  placeholder="gemini-2.5-flash-image"
                  className="w-full px-3.5 py-2.5 border border-[#CBD5E1] rounded-[12px] font-mono text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
                <div className="flex flex-wrap gap-1.5">
                  {IMAGE_MODEL_CHIPS.map((m) => {
                    const active = imageModel.trim() === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setImageModel(m)}
                        className={`px-3 py-1 rounded-full text-[11px] font-mono font-medium border transition-colors ${
                          active
                            ? 'bg-[#0F172A] text-white border-[#0F172A]'
                            : 'bg-[#F8FAFC] text-[#334155] border-[#CBD5E1] hover:border-[#2563EB] hover:text-[#2563EB]'
                        }`}
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="block font-semibold text-[#0F172A] mb-1.5">
                  Image API endpoint (optional)
                </label>
                <input
                  type="text"
                  value={imageEndpoint}
                  onChange={(e) => setImageEndpoint(e.target.value)}
                  placeholder="Leave empty for default"
                  className="w-full px-3.5 py-2.5 border border-[#CBD5E1] rounded-[12px] font-mono text-[#334155] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>

            {testResults?.gemini && (
              <div
                className={`p-3 rounded-[12px] border text-xs flex items-start gap-2 ${
                  testResults.gemini.ok
                    ? 'bg-[#DCFCE7]/70 border-[#86EFAC] text-[#15803D]'
                    : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                }`}
              >
                {testResults.gemini.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <div>
                  <span className="font-bold">
                    {testResults.gemini.ok ? 'Connected' : 'Failed'}
                  </span>{' '}
                  <span className="font-mono text-[11px]">({testResults.gemini.model})</span>
                  {testResults.gemini.latencyMs !== undefined && (
                    <span className="ml-1.5 text-[11px] opacity-80">
                      · {testResults.gemini.latencyMs}ms
                    </span>
                  )}
                  <p className="mt-0.5">{testResults.gemini.message}</p>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Action Pills */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              disabled={savingApi}
              onClick={handleSaveApiConfig}
              className="px-6 py-2.5 rounded-full text-xs font-semibold bg-[#0F172A] text-white hover:opacity-90 disabled:opacity-60 inline-flex items-center gap-2 transition-opacity"
            >
              {savingApi && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {savingApi ? 'Saving...' : 'Save configuration'}
            </button>
            <button
              type="button"
              disabled={testing}
              onClick={handleTestConnection}
              className="px-5 py-2.5 rounded-full text-xs font-semibold border border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-60 inline-flex items-center gap-2 transition-colors"
            >
              {testing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB]" />
              ) : (
                <Wifi className="w-3.5 h-3.5 text-[#2563EB]" />
              )}
              {testing ? 'Testing...' : 'Test API connection'}
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-[16px] border border-[#E2E8F0] p-6 space-y-6 shadow-2xs">
          {/* Official school logo header */}
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#F1F5F9]">
            <div className="flex flex-wrap items-center gap-4">
              <div className="w-20 h-20 rounded-[14px] border border-[#CBD5E1] bg-[#F8FAFC] flex items-center justify-center overflow-hidden shrink-0 p-1.5">
                {draftLogo ? (
                  <img
                    src={draftLogo}
                    alt={draftSchoolName}
                    className="w-full h-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="text-xl font-bold text-[#64748B]">
                    {(draftSchoolName || 'C').charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="space-y-1.5">
                <h2 className="text-base font-bold text-[#0F172A]">Official school logo</h2>
                <p className="text-xs text-[#64748B] max-w-md">
                  Upload a square or portrait PNG, JPG, or WebP up to 2 MB. It will be placed on all
                  generated designs and posts.
                </p>
                <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                  <label className="px-4 py-1.5 rounded-full text-xs font-semibold border border-[#CBD5E1] text-[#0F172A] cursor-pointer inline-flex items-center gap-1.5 hover:bg-[#F8FAFC]">
                    <Upload className="w-3.5 h-3.5" /> Upload logo
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                  </label>
                  {logoError && (
                    <span className="text-[11px] font-medium text-[#B91C1C]">{logoError}</span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onImportFromPortal();
                setDraftLogo(db.settings.logoUrl || draftLogo);
                setDraftSchoolName(db.settings.schoolName || draftSchoolName);
                setPhone(db.settings.phone || phone);
                setAddress(db.settings.address || address);
                if (db.settings.email?.includes('@')) {
                  setWebsite(`www.${db.settings.email.split('@')[1]}`);
                }
                onNotify('Imported details from School Settings.');
              }}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold border border-[#CBD5E1] bg-[#F8FAFC] text-[#0F172A] hover:bg-[#EFF6FF] inline-flex items-center gap-1.5"
            >
              <DownloadCloud className="w-3.5 h-3.5 text-[#2563EB]" /> Import from portal
            </button>
          </div>

          {/* Two-Column Branding Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="md:col-span-2">
              <label className="block font-semibold text-[#0F172A] mb-1.5">School name</label>
              <input
                type="text"
                value={draftSchoolName}
                onChange={(e) => setDraftSchoolName(e.target.value)}
                placeholder="Crestline International School"
                className="w-full px-3.5 py-2.5 border border-[#CBD5E1] rounded-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1.5">
                Primary brand color
              </label>
              <div className="flex items-center gap-2 mb-2">
                <input
                  type="color"
                  value={HEX_COLOR_RE.test(primaryColor) ? primaryColor : '#0F172A'}
                  onChange={(e) => setPrimaryColor(e.target.value.toUpperCase())}
                  className="w-10 h-9 rounded-[10px] border border-[#CBD5E1] cursor-pointer p-0.5 bg-white shrink-0"
                />
                <input
                  type="text"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  placeholder="#0F172A"
                  className={`flex-1 px-3.5 py-2 border rounded-[12px] font-mono text-[#0F172A] focus:outline-none ${
                    primaryColor && !HEX_COLOR_RE.test(primaryColor)
                      ? 'border-[#DC2626]'
                      : 'border-[#CBD5E1] focus:border-[#2563EB]'
                  }`}
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CURATED_BRAND_SWATCHES.map((hex) => (
                  <button
                    key={`p-${hex}`}
                    type="button"
                    onClick={() => setPrimaryColor(hex)}
                    className={`w-6 h-6 rounded-full border-2 transition-transform ${
                      primaryColor.toUpperCase() === hex
                        ? 'border-[#0F172A] scale-110'
                        : 'border-white shadow-xs'
                    }`}
                    style={{ backgroundColor: hex }}
                    title={hex}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1.5">
                Secondary brand color
              </label>
              <div className="flex items-center gap-2 mb-2">
                <input
                  type="color"
                  value={HEX_COLOR_RE.test(secondaryColor) ? secondaryColor : '#2563EB'}
                  onChange={(e) => setSecondaryColor(e.target.value.toUpperCase())}
                  className="w-10 h-9 rounded-[10px] border border-[#CBD5E1] cursor-pointer p-0.5 bg-white shrink-0"
                />
                <input
                  type="text"
                  value={secondaryColor}
                  onChange={(e) => setSecondaryColor(e.target.value)}
                  placeholder="#2563EB"
                  className={`flex-1 px-3.5 py-2 border rounded-[12px] font-mono text-[#0F172A] focus:outline-none ${
                    secondaryColor && !HEX_COLOR_RE.test(secondaryColor)
                      ? 'border-[#DC2626]'
                      : 'border-[#CBD5E1] focus:border-[#2563EB]'
                  }`}
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CURATED_BRAND_SWATCHES.map((hex) => (
                  <button
                    key={`s-${hex}`}
                    type="button"
                    onClick={() => setSecondaryColor(hex)}
                    className={`w-6 h-6 rounded-full border-2 transition-transform ${
                      secondaryColor.toUpperCase() === hex
                        ? 'border-[#0F172A] scale-110'
                        : 'border-white shadow-xs'
                    }`}
                    style={{ backgroundColor: hex }}
                    title={hex}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1.5">Contact number</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+92 300 0000000"
                className="w-full px-3.5 py-2.5 border border-[#CBD5E1] rounded-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1.5">Website URL</label>
              <input
                type="text"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="www.yourschool.com"
                className="w-full px-3.5 py-2.5 border border-[#CBD5E1] rounded-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1.5">
                Preferred typography
              </label>
              <select
                value={typography}
                onChange={(e) => setTypography(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-[#CBD5E1] rounded-[12px] bg-white text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              >
                {TYPOGRAPHY_OPTIONS.map((font) => (
                  <option key={font} value={font}>
                    {font}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1.5">School address</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Main Campus"
                className="w-full px-3.5 py-2.5 border border-[#CBD5E1] rounded-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block font-semibold text-[#0F172A] mb-1.5">Featured tagline</label>
              <input
                type="text"
                value={featuredTagline}
                onChange={(e) => setFeaturedTagline(e.target.value)}
                placeholder="Excellence in Education, Character & Modern Learning"
                className="w-full px-3.5 py-2.5 border border-[#CBD5E1] rounded-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-1">
            <button
              type="button"
              disabled={savingBrand}
              onClick={handleSaveBranding}
              className="px-6 py-2.5 rounded-full text-xs font-semibold bg-[#0F172A] text-white hover:opacity-90 disabled:opacity-60 inline-flex items-center gap-2 transition-opacity"
            >
              {savingBrand ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              {savingBrand ? 'Saving...' : 'Save branding'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
