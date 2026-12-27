import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArrowRightLeft,
  CalendarClock,
  CheckSquare,
  ChevronDown,
  Edit3,
  GraduationCap,
  MoreVertical,
  Printer,
  Plus,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';

export type ClassOptionAction =
  | 'add-student'
  | 'remove-student'
  | 'move-student'
  | 'promote-students'
  | 'export-students'
  | 'assign-teacher'
  | 'remove-teacher'
  | 'change-class-teacher'
  | 'add-section'
  | 'edit-class'
  | 'view-timetable'
  | 'mark-attendance'
  | 'archive-class'
  | 'remove-class';

interface MenuItemDef {
  id: ClassOptionAction;
  label: string;
  icon: React.ReactNode;
  danger?: boolean;
}

const MENU_GROUPS: { heading: string; items: MenuItemDef[] }[] = [
  {
    heading: 'STUDENTS',
    items: [
      { id: 'add-student', label: 'Add Student', icon: <UserPlus className="w-4 h-4" /> },
      { id: 'remove-student', label: 'Remove Student', icon: <UserMinus className="w-4 h-4" /> },
      { id: 'move-student', label: 'Move Student to another section', icon: <ArrowRightLeft className="w-4 h-4" /> },
      { id: 'promote-students', label: 'Promote Students to next class', icon: <GraduationCap className="w-4 h-4" /> },
      { id: 'export-students', label: 'Print / Export student list', icon: <Printer className="w-4 h-4" /> },
    ],
  },
  {
    heading: 'TEACHERS',
    items: [
      { id: 'assign-teacher', label: 'Assign Teacher', icon: <UserPlus className="w-4 h-4" /> },
      { id: 'remove-teacher', label: 'Remove Teacher', icon: <UserMinus className="w-4 h-4" /> },
      { id: 'change-class-teacher', label: 'Change Class Teacher', icon: <UserCheck className="w-4 h-4" /> },
    ],
  },
  {
    heading: 'CLASS WORK',
    items: [
      { id: 'add-section', label: 'Add Section', icon: <Plus className="w-4 h-4" /> },
      { id: 'edit-class', label: 'Edit Class (name, picture, capacity)', icon: <Edit3 className="w-4 h-4" /> },
      { id: 'view-timetable', label: 'View Timetable', icon: <CalendarClock className="w-4 h-4" /> },
      { id: 'mark-attendance', label: 'Mark Attendance', icon: <CheckSquare className="w-4 h-4" /> },
      { id: 'archive-class', label: 'Archive Class', icon: <Archive className="w-4 h-4" /> },
      { id: 'remove-class', label: 'Remove Class', icon: <Trash2 className="w-4 h-4" />, danger: true },
    ],
  },
];

interface ClassOptionsMenuProps {
  title: string;
  variant: 'icon' | 'button' | 'row-icon';
  onSelect: (action: ClassOptionAction) => void;
}

/**
 * Reusable keyboard-accessible Options menu.
 * Renders as a clean anchored dropdown on desktop/tablet and a bottom sheet on phones.
 */
export const ClassOptionsMenu: React.FC<ClassOptionsMenuProps> = ({
  title,
  variant,
  onSelect,
}) => {
  const [open, setOpen] = useState(false);
  const [alignUp, setAlignUp] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        !containerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setAlignUp(spaceBelow < 420 && rect.top > 360);
    }
    setOpen((prev) => !prev);
  };

  const handleChoose = (e: React.MouseEvent, action: ClassOptionAction) => {
    e.stopPropagation();
    setOpen(false);
    onSelect(action);
  };

  const renderGroups = () =>
    MENU_GROUPS.map((group, gIdx) => (
      <div
        key={group.heading}
        className={gIdx > 0 ? 'pt-1.5 mt-1.5 border-t' : ''}
        style={{ borderColor: '#E3E8EE' }}
      >
        <div
          className="px-3 py-1 text-[10px] font-bold tracking-wider uppercase"
          style={{ color: '#64748B' }}
        >
          {group.heading}
        </div>
        {group.items.map((item) => (
          <button
            key={item.id}
            type="button"
            role="menuitem"
            onClick={(e) => handleChoose(e, item.id)}
            className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-left rounded-[8px] transition-colors focus:outline-none focus-visible:ring-2 ${
              item.danger
                ? 'text-[#D4574B] hover:bg-[#FEF2F2] focus-visible:ring-[#D4574B]/40'
                : 'text-[#0F1F3D] hover:bg-[#F1F5F9] focus-visible:ring-[#2563EB]/40'
            }`}
          >
            <span className="shrink-0 opacity-85">{item.icon}</span>
            <span className="leading-snug">{item.label}</span>
          </button>
        ))}
      </div>
    ));

  return (
    <div ref={containerRef} className="relative inline-flex" onClick={(e) => e.stopPropagation()}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Options for ${title}`}
        onClick={handleToggle}
        className={
          variant === 'button'
            ? 'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[9px] text-xs font-semibold bg-white/85 hover:bg-white border border-white/90 text-[#0F1F3D] transition-colors shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F1F3D]/30'
            : variant === 'row-icon'
              ? 'p-1 rounded-md hover:bg-slate-100 text-[#4B5875] hover:text-[#0F1F3D] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F1F3D]/30'
              : 'w-8 h-8 rounded-full bg-white/75 hover:bg-white border border-white/90 flex items-center justify-center text-[#0F1F3D] transition-colors shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F1F3D]/30'
        }
      >
        {variant === 'button' ? (
          <>
            <span>Options</span>
            <ChevronDown className="w-3.5 h-3.5 opacity-80" />
          </>
        ) : (
          <MoreVertical className={variant === 'row-icon' ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
        )}
      </button>

      {open && (
        <>
          {/* Desktop / Tablet Dropdown */}
          <div
            ref={menuRef}
            role="menu"
            aria-label={`Options for ${title}`}
            className={`hidden sm:block absolute right-0 z-50 w-72 rounded-[14px] bg-white border p-1.5 shadow-xl max-h-[70vh] overflow-y-auto ${
              alignUp ? 'bottom-full mb-2' : 'top-full mt-2'
            }`}
            style={{ borderColor: '#DCE4EE' }}
          >
            <div className="px-3 py-1.5 mb-1 border-b text-xs font-semibold text-[#0F1F3D] truncate" style={{ borderColor: '#EEF2F6' }}>
              {title}
            </div>
            {renderGroups()}
          </div>

          {/* Mobile Bottom Sheet */}
          <div className="sm:hidden fixed inset-0 z-[90] flex items-end">
            <div
              className="fixed inset-0 bg-[#0F1F3D]/45 backdrop-blur-[1px]"
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
              }}
            />
            <div
              role="menu"
              aria-label={`Options for ${title}`}
              className="relative w-full bg-white rounded-t-[20px] border-t max-h-[82vh] flex flex-col shadow-2xl"
              style={{ borderColor: '#E3E8EE' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: '#E3E8EE' }}>
                <div className="min-w-0">
                  <div className="w-9 h-1 rounded-full bg-slate-300 mb-2 mx-auto sm:hidden" />
                  <p className="text-sm font-semibold text-[#0F1F3D] truncate">{title}</p>
                  <p className="text-[11px] text-[#64748B]">Class & section options</p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close options"
                  className="p-2 rounded-full hover:bg-slate-100 text-[#4B5875]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="overflow-y-auto p-2 pb-6">{renderGroups()}</div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
