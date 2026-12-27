import React from 'react';
import { Calendar, FileText, Lock, Plus, Sparkles } from 'lucide-react';
import {
  PaperGenDocument,
  PaperGenTemplate,
  SchoolDatabase,
  Teacher,
} from '../../../../types/school';
import { daysUntil } from './helpers';

export const TemplatesTab: React.FC<{
  db: SchoolDatabase;
  teacher: Teacher;
  darkMode: boolean;
  onUseTemplate: (tpl: PaperGenTemplate) => void;
}> = ({ db, teacher, darkMode, onUseTemplate }) => {
  const templates = (db.paperGenTemplates || []).filter(
    (t) => t.ownerRole === 'Admin' || t.ownerTeacherId === teacher.id
  );
  const cardCls = darkMode
    ? 'bg-[#132645] border border-[#243B5E] text-white rounded-2xl'
    : 'bg-white border border-[#E3E8EE] text-[#1B2140] rounded-2xl';

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {templates.map((tpl) => (
          <div key={tpl.id} className={`fan-card-shell spotlight-card ${cardCls} p-5 flex flex-col justify-between gap-4`}>
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-bold">{tpl.name}</h3>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                    tpl.ownerRole === 'Admin'
                      ? 'bg-[#F1F5F9] text-[#4B5875]'
                      : 'bg-[#EEF0FB] text-[#4A55B5]'
                  }`}
                >
                  {tpl.ownerRole === 'Admin' && <Lock className="w-2.5 h-2.5" />}
                  {tpl.ownerRole === 'Admin' ? 'Admin' : 'My Template'}
                </span>
              </div>
              <p className="text-xs opacity-75 leading-relaxed">{tpl.description}</p>
              <p className="text-[11px] font-semibold tabular-nums opacity-80">
                {tpl.examType} &middot; {tpl.totalMarks} marks &middot; {tpl.timeAllowedMins} mins &middot; {tpl.sections.length} sections
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUseTemplate(tpl)}
              className="w-full py-2 rounded-full bg-[#4A55B5] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-95"
            >
              <Plus className="w-3.5 h-3.5" /> Create paper from template
            </button>
          </div>
        ))}
      </div>
      <div className={`${cardCls} p-4 text-xs opacity-80 flex items-center gap-2`}>
        <Sparkles className="w-4 h-4 text-[#4A55B5] shrink-0" />
        <span>
          Admin templates are read-only. You can save any of your own paper blueprints as a reusable template inside the Paper Wizard (Step 2).
        </span>
      </div>
    </div>
  );
};

export const SharedByAdminTab: React.FC<{
  db: SchoolDatabase;
  darkMode: boolean;
  onQuickCreateFromShared: (subject: string, examType: PaperGenDocument['examType']) => void;
}> = ({ db, darkMode, onQuickCreateFromShared }) => {
  const items = db.paperGenShared || [];
  const cardCls = darkMode
    ? 'bg-[#132645] border border-[#243B5E] text-white rounded-2xl'
    : 'bg-white border border-[#E3E8EE] text-[#1B2140] rounded-2xl';

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {items.map((item) => {
        const remaining = daysUntil(item.dueDate);
        return (
          <div key={item.id} className={`fan-card-shell spotlight-card ${cardCls} p-5 space-y-3`}>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#EEF0FB] text-[#4A55B5] flex items-center justify-center shrink-0">
                  {item.kind === 'Deadline' ? <Calendar className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                </div>
                <div>
                  <h3 className="text-sm font-bold">{item.title}</h3>
                  <p className="text-[11px] opacity-70">{item.subject} &middot; {item.classLabel} &middot; {item.sharedBy}</p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EAF1FC] text-[#2B5AA8] border border-[#BBD0F2]">
                {item.kind}
              </span>
            </div>
            <p className="text-xs opacity-85 leading-relaxed">{item.description}</p>
            <div className="pt-2 border-t border-[#E3E8EE]/60 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="tabular-nums font-semibold">
                {item.dueDate ? (
                  <span className={remaining !== null && remaining <= 5 ? 'text-[#A8382E]' : 'text-[#4A55B5]'}>
                    {remaining !== null && remaining >= 0 ? `${remaining} day(s) remaining` : 'Deadline passed'} &middot; {item.dueDate}
                  </span>
                ) : (
                  <span className="opacity-70">Shared {item.sharedAt}</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => onQuickCreateFromShared(item.subject, 'Mid-term')}
                className="px-3.5 py-1.5 rounded-full border border-[#4A55B5]/40 text-[#4A55B5] font-semibold cursor-pointer hover:bg-[#EEF0FB]"
              >
                Start Paper
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};
