import React, { useRef, useState } from 'react';
import { Upload, Trash2, AlertCircle } from 'lucide-react';
import { PersonAvatar } from './Avatar';
import { TEACHER_SAMPLE_PORTRAITS, STUDENT_SAMPLE_PORTRAITS } from '../data/samplePortraits';

interface ProfilePhotoPickerProps {
  name: string;
  photoUrl: string;
  label: string;
  sampleCategory?: 'teacher' | 'student' | 'none';
  variant?: 'form' | 'modal';
  canEdit?: boolean;
  onChange: (nextPhotoUrl: string) => void;
}

const MAX_FILE_BYTES = 2 * 1024 * 1024;

function cropSquareImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const side = Math.min(img.width, img.height);
        const sx = Math.max(0, Math.floor((img.width - side) / 2));
        // Slight upward bias so head/eyes stay well framed in square portrait crops
        const sy = Math.max(0, Math.floor((img.height - side) / 3));
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, sx, sy, side, side, 0, 0, 256, 256);
        resolve(canvas.toDataURL('image/jpeg', 0.88));
      };
      img.onerror = () => reject(new Error('Could not decode image file.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

export const ProfilePhotoPicker: React.FC<ProfilePhotoPickerProps> = ({
  name,
  photoUrl,
  label,
  sampleCategory = 'none',
  variant = 'form',
  canEdit = true,
  onChange,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const samples =
    sampleCategory === 'teacher'
      ? TEACHER_SAMPLE_PORTRAITS
      : sampleCategory === 'student'
        ? STUDENT_SAMPLE_PORTRAITS
        : [];

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const validMime = file.type === 'image/jpeg' || file.type === 'image/jpg' || file.type === 'image/png';
    const validExt = /\.(jpe?g|png)$/i.test(file.name);
    if (!validMime && !validExt) {
      setError('Please select a JPG or PNG image file.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('File is too large. Maximum allowed size is 2MB.');
      return;
    }

    try {
      const dataUrl = await cropSquareImageFile(file);
      onChange(dataUrl);
      setConfirmRemove(false);
    } catch {
      setError('Unable to process this image. Try a standard JPG or PNG photo.');
    }
  };

  if (variant === 'modal') {
    return (
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <PersonAvatar name={name} photoUrl={photoUrl} size="2xl" />
          <div className="flex-1 space-y-2">
            <div>
              <p className="text-sm font-semibold" style={{ color: 'var(--text-main)' }}>
                {label}
              </p>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                JPG or PNG format, maximum 2MB.
              </p>
            </div>
            {canEdit && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="btn-primary px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {photoUrl ? 'Replace Photo' : 'Upload Photo'}
                </button>
                {photoUrl && (
                  <button
                    type="button"
                    onClick={() => setConfirmRemove(true)}
                    className="px-3.5 py-1.5 text-xs font-semibold rounded-[8px] border inline-flex items-center gap-1.5 hover:bg-[#FDECEC]"
                    style={{
                      borderColor: '#C0392B',
                      color: '#C0392B',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove Photo
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {confirmRemove && canEdit && (
          <div
            className="p-3 rounded-[10px] border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{ backgroundColor: '#FDF6F6', borderColor: '#F3D2D2' }}
          >
            <p className="text-xs font-medium" style={{ color: '#991B1B' }}>
              Remove this photo? The initials avatar will be shown instead.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmRemove(false)}
                className="btn-secondary px-3 py-1 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setConfirmRemove(false);
                }}
                className="px-3 py-1 text-xs font-semibold rounded-[8px] text-white"
                style={{ backgroundColor: '#C0392B' }}
              >
                Yes, Remove
              </button>
            </div>
          </div>
        )}

        {samples.length > 0 && canEdit && (
          <div className="pt-1">
            <p className="text-[11px] font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Quick Sample Portraits
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              {samples.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => {
                    setError(null);
                    setConfirmRemove(false);
                    onChange(sp.url);
                  }}
                  className="flex flex-col items-center gap-0.5 group"
                  title={`${sp.label} (Sample)`}
                >
                  <img
                    src={sp.url}
                    alt={sp.label}
                    className={`w-10 h-10 rounded-full object-cover object-top border-2 transition-all ${
                      photoUrl === sp.url ? 'ring-2 ring-offset-1' : 'opacity-85 group-hover:opacity-100'
                    }`}
                    style={{
                      borderColor: photoUrl === sp.url ? 'var(--btn-primary-bg)' : 'var(--border-subtle)',
                    }}
                  />
                  <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                    Sample
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div
            className="px-3 py-2 rounded-[8px] border text-xs flex items-center gap-2"
            style={{ backgroundColor: '#FDECEC', borderColor: '#F5C2C0', color: '#C0392B' }}
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <input
          ref={inputRef}
          type="file"
          accept=".jpg,.jpeg,.png,image/jpeg,image/png"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>
    );
  }

  return (
    <div
      className="p-4 rounded-[12px] border flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
    >
      <div className="flex items-center gap-4">
        <PersonAvatar name={name || 'New Profile'} photoUrl={photoUrl} size="2xl" />
        <div className="space-y-1.5">
          <p className="text-sm font-semibold" style={{ color: 'var(--text-main)' }}>
            {label}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="btn-secondary px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Photo
            </button>
            {photoUrl && (
              <button
                type="button"
                onClick={() => onChange('')}
                className="px-3 py-1.5 text-xs font-medium rounded-[8px] border hover:bg-[#FDECEC]"
                style={{ borderColor: '#E5B8B5', color: '#C0392B', backgroundColor: 'var(--bg-surface)' }}
              >
                Remove
              </button>
            )}
          </div>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            JPG or PNG format, maximum 2MB.
          </p>
          {error && (
            <p className="text-xs font-medium flex items-center gap-1.5" style={{ color: '#C0392B' }}>
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              {error}
            </p>
          )}
        </div>
      </div>

      {samples.length > 0 && (
        <div className="lg:text-right space-y-1.5">
          <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Quick Sample Portraits
          </p>
          <div className="flex flex-wrap lg:justify-end items-center gap-3">
            {samples.map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => {
                  setError(null);
                  onChange(sp.url);
                }}
                className="flex flex-col items-center gap-0.5 group"
                title={sp.label}
              >
                <img
                  src={sp.url}
                  alt={sp.label}
                  className={`w-11 h-11 rounded-full object-cover object-top border-2 transition-all ${
                    photoUrl === sp.url ? 'ring-2 ring-offset-1' : 'opacity-90 group-hover:opacity-100'
                  }`}
                  style={{
                    borderColor: photoUrl === sp.url ? 'var(--btn-primary-bg)' : 'var(--border-control)',
                  }}
                />
                <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                  Sample
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,image/jpeg,image/png"
        onChange={handleFileChange}
        className="hidden"
      />
    </div>
  );
};
