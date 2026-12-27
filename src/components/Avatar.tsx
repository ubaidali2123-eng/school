import React, { useState, useEffect } from 'react';

export function getInitials(name?: string): string {
  const parts = (name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'NA';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

interface PersonAvatarProps {
  name: string;
  photoUrl?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  className?: string;
}

const SIZE_MAP: Record<NonNullable<PersonAvatarProps['size']>, { box: string; text: string }> = {
  xs: { box: 'w-7 h-7', text: 'text-[10px]' },
  sm: { box: 'w-9 h-9', text: 'text-xs' },
  md: { box: 'w-10 h-10', text: 'text-xs' },
  lg: { box: 'w-12 h-12', text: 'text-sm' },
  xl: { box: 'w-16 h-16', text: 'text-lg' },
  '2xl': { box: 'w-24 h-24', text: 'text-2xl' },
};

export const PersonAvatar: React.FC<PersonAvatarProps> = ({
  name,
  photoUrl,
  size = 'lg',
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [photoUrl]);

  const { box, text } = SIZE_MAP[size];
  const validSrc = photoUrl && photoUrl.trim().length > 0 && !imgError;

  if (validSrc) {
    return (
      <img
        src={photoUrl!}
        alt={name}
        onError={() => setImgError(true)}
        className={`${box} rounded-full object-cover object-top border-2 shrink-0 bg-white ${className}`}
        style={{ borderColor: 'var(--border-subtle)' }}
        referrerPolicy="no-referrer"
      />
    );
  }

  return (
    <div
      className={`${box} rounded-full border-2 shrink-0 flex items-center justify-center font-bold tracking-wide text-white select-none ${text} ${className}`}
      style={{
        backgroundColor: '#0F766E',
        borderColor: 'var(--border-subtle)',
      }}
      aria-label={name}
    >
      {getInitials(name)}
    </div>
  );
};
