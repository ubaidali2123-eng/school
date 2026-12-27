import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MessageSquare, Send, Trash2, X } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { formatPKR } from '../utils/formatters';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  isError?: boolean;
}

const QUICK_REPLIES = [
  'Fee status',
  "Today's attendance",
  'Exam results',
  'Contact school',
];

const hasUrdu = (text: string) => /[\u0600-\u06FF]/.test(text);

export const SchoolAssistantWidget: React.FC = () => {
  const { db, session } = useSchool();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const primaryColor = db.socialBrandKit?.primaryColor || '#0F172A';
  const secondaryColor = db.socialBrandKit?.secondaryColor || '#2563EB';
  const schoolName = db.settings.schoolName || 'Crestline International School';
  const logoUrl = db.settings.logoUrl;

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      content: `Assalam o Alaikum! I'm School Assistant for ${schoolName}. Ask me anything in English, Urdu, or Roman Urdu.`,
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [open, messages, loading]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [open]);

  // Role-scoped safe snapshot for grounded answers
  const schoolContext = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const todayAtt = db.studentAttendance.filter((a) => a.date === today);
    const presentCount = todayAtt.filter((a) => a.status === 'Present').length;
    const paidVouchers = db.fees.filter((v) => v.status === 'Paid');
    const pendingVouchers = db.fees.filter((v) => v.status !== 'Paid');
    const totalCollected = paidVouchers.reduce((sum, v) => sum + (v.paidAmount || v.totalAmount || 0), 0);
    const totalPending = pendingVouchers.reduce((sum, v) => sum + Math.max(0, (v.totalAmount || 0) - (v.paidAmount || 0)), 0);

    const snapshot =
      session?.portal === 'admin'
        ? {
            totalStudents: db.students.length,
            totalTeachers: db.teachers.length,
            totalClasses: db.classes.length,
            todayAttendance: {
              recorded: todayAtt.length,
              present: presentCount,
              absent: todayAtt.filter((a) => a.status === 'Absent').length,
              ratePct: todayAtt.length > 0 ? Math.round((presentCount / todayAtt.length) * 100) : 0,
            },
            feesSummary: {
              totalVouchers: db.fees.length,
              paidCount: paidVouchers.length,
              pendingCount: pendingVouchers.length,
              collected: formatPKR(totalCollected),
              pendingBalance: formatPKR(totalPending),
            },
            exams: db.exams.slice(0, 5).map((e) => ({ title: e.title, date: e.date })),
          }
        : session?.portal === 'teacher'
        ? {
            teacherName: session.displayName,
            todayAttendanceRecords: todayAtt.length,
            upcomingExams: db.exams.slice(0, 4).map((e) => ({ title: e.title, date: e.date })),
          }
        : {
            studentName: session?.displayName,
            upcomingExams: db.exams.slice(0, 4).map((e) => ({ title: e.title, date: e.date })),
          };

    return {
      schoolName,
      phone: db.socialBrandKit?.phone || db.settings.phone || '',
      website: db.socialBrandKit?.website || '',
      address: db.socialBrandKit?.address || db.settings.address || 'Main Campus',
      tagline: db.socialBrandKit?.featuredTagline || db.settings.tagline || '',
      userRole: session?.subRoleLabel || session?.portal || 'User',
      snapshot,
    };
  }, [db, session, schoolName]);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
    };
    const nextConversation = [...messages, userMsg];
    setMessages(nextConversation);
    setInput('');
    setLoading(true);

    try {
      const apiMessages = nextConversation
        .filter((m) => !m.isError && m.id !== 'welcome')
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: apiMessages,
          schoolContext,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            content:
              data?.error ||
              "I'm having trouble connecting right now. Please try again in a moment or check Studio settings > API configuration.",
            isError: true,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content: data?.reply || 'How else can I assist you?',
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content: "Sorry, I couldn't reach the server right now. Please check your connection and try again.",
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 no-print flex flex-col items-end gap-3">
      {/* Chat Window */}
      {open && (
        <div
          role="dialog"
          aria-label="School Assistant"
          className="w-[calc(100vw-2.5rem)] sm:w-[370px] h-[500px] max-h-[calc(100vh-7rem)] bg-white rounded-[20px] border border-[#E3E8EE] shadow-2xl flex flex-col overflow-hidden transition-all duration-200 animate-[fadeIn_160ms_ease-out]"
        >
          {/* Branded Header */}
          <div
            className="px-4 py-3.5 text-white flex items-center justify-between gap-3 shrink-0"
            style={{
              background: `linear-gradient(135deg, ${primaryColor} 0%, ${secondaryColor} 100%)`,
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-white/95 p-1 flex items-center justify-center shrink-0 overflow-hidden">
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={schoolName}
                    className="w-full h-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span
                    className="text-xs font-bold"
                    style={{ color: primaryColor }}
                  >
                    {schoolName.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold leading-tight truncate">School Assistant</p>
                <p className="text-[11px] text-white/80 truncate">{schoolName}</p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                title="Clear conversation"
                aria-label="Clear conversation"
                onClick={() =>
                  setMessages([
                    {
                      id: `welcome-${Date.now()}`,
                      role: 'assistant',
                      content: `Conversation cleared. How can I help you with ${schoolName}?`,
                    },
                  ])
                }
                className="p-1.5 rounded-full hover:bg-white/15 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Close School Assistant"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-full hover:bg-white/15 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F8FAFC]">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const rtl = hasUrdu(msg.content);
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    dir={rtl ? 'rtl' : 'ltr'}
                    className={`max-w-[85%] rounded-[16px] px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap ${
                      rtl ? 'font-urdu text-[14px]' : ''
                    } ${
                      isUser
                        ? 'text-white rounded-br-[4px]'
                        : msg.isError
                        ? 'bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] rounded-bl-[4px]'
                        : 'bg-white text-[#0F172A] border border-[#E3E8EE] rounded-bl-[4px] shadow-2xs'
                    }`}
                    style={isUser ? { backgroundColor: secondaryColor } : undefined}
                  >
                    {msg.content}
                  </div>
                </div>
              );
            })}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-white border border-[#E3E8EE] rounded-[16px] rounded-bl-[4px] px-4 py-3 shadow-2xs inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#94A3B8] animate-bounce [animation-delay:0ms]" />
                  <span className="w-2 h-2 rounded-full bg-[#94A3B8] animate-bounce [animation-delay:150ms]" />
                  <span className="w-2 h-2 rounded-full bg-[#94A3B8] animate-bounce [animation-delay:300ms]" />
                </div>
              </div>
            )}
          </div>

          {/* Quick Reply Chips */}
          <div className="px-3 py-2 bg-white border-t border-[#F1F5F9] flex items-center gap-1.5 overflow-x-auto">
            {QUICK_REPLIES.map((qr) => (
              <button
                key={qr}
                type="button"
                disabled={loading}
                onClick={() => sendMessage(qr)}
                className="px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 border transition-colors hover:text-white disabled:opacity-50"
                style={{
                  borderColor: `${secondaryColor}55`,
                  color: primaryColor,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = secondaryColor;
                  e.currentTarget.style.color = '#FFFFFF';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'transparent';
                  e.currentTarget.style.color = primaryColor;
                }}
              >
                {qr}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="p-3 bg-white border-t border-[#E3E8EE] flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask in English, Urdu, or Roman Urdu..."
              className="flex-1 px-3.5 py-2 text-xs rounded-full border border-[#CBD5E1] bg-[#F8FAFC] text-[#0F172A] focus:bg-white focus:border-[#2563EB] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="w-9 h-9 rounded-full text-white flex items-center justify-center shrink-0 transition-opacity hover:opacity-90 disabled:opacity-45"
              style={{ backgroundColor: primaryColor }}
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Close School Assistant' : 'Open School Assistant'}
        className="w-14 h-14 rounded-full text-white shadow-xl flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
        style={{
          background: `linear-gradient(135deg, ${primaryColor} 0%, ${secondaryColor} 100%)`,
        }}
      >
        {open ? <X className="w-6 h-6" /> : <MessageSquare className="w-6 h-6" />}
      </button>
    </div>
  );
};
