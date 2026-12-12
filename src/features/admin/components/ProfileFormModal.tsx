import { Shuffle } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Button } from '@/shared/components/Button';
import { DiceBearAvatar, AVATAR_STYLES } from '@/shared/components/DiceBearAvatar';
import { Input } from '@/shared/components/Input';
import { Modal } from '@/shared/components/Modal';
import { ACCENT_COLORS, DEFAULT_ACCENT } from '@/shared/constants/accentColors';
import type { Profile } from '@/shared/types/profile';

interface ProfileFormModalProps {
  onClose: () => void;
  onSubmit: (data: ProfileFormResult) => void;
  /** undefined = create mode. Mount with `key={profile?.id}` so state resets. */
  profile?: Profile;
  saving?: boolean;
  /** Error of the last submit, shown in the form. */
  error?: string | null;
}

export interface ProfileFormResult {
  name: string;
  pin?: string;
  is_admin: boolean;
  avatar_style: string;
  avatar_seed: string;
  hide_adult: boolean;
  accent_color: string;
}

interface FormData {
  name: string;
  pin: string;
  is_admin: boolean;
}

function randomSeed() {
  return Math.random().toString(36).substring(2, 10);
}

/** Create/edit form. Rendered only while open, so it always starts from `profile`. */
export function ProfileFormModal({ onClose, onSubmit, profile, saving, error }: ProfileFormModalProps) {
  const { t } = useTranslation();
  const isEdit = !!profile;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    defaultValues: {
      name: profile?.name ?? '',
      pin: '',
      is_admin: profile?.is_admin ?? false,
    },
  });

  const [avatarStyle, setAvatarStyle] = useState(profile?.avatar_style ?? 'adventurer');
  const [avatarSeed, setAvatarSeed] = useState(() => profile?.avatar_seed || profile?.name || randomSeed());
  const [hideAdult, setHideAdult] = useState(profile?.hide_adult ?? false);
  const [accentColor, setAccentColor] = useState(profile?.accent_color ?? DEFAULT_ACCENT);

  const randomizeSeed = () => setAvatarSeed(randomSeed());

  const handleFormSubmit = handleSubmit((data) => {
    onSubmit({
      name: data.name,
      pin: data.pin || undefined,
      is_admin: isEdit ? (profile?.is_admin ?? false) : data.is_admin,
      avatar_style: avatarStyle,
      avatar_seed: avatarSeed,
      hide_adult: hideAdult,
      accent_color: accentColor,
    });
  });

  return (
    <Modal open onClose={onClose} title={isEdit ? t('admin.edit_profile') : t('admin.add_profile')}>
      <form onSubmit={handleFormSubmit} className="space-y-5">
        {/* Avatar selector */}
        <div className="flex flex-col items-center gap-3">
          <DiceBearAvatar style={avatarStyle} seed={avatarSeed} size={96} />

          {/* Style pills */}
          <div className="flex flex-wrap justify-center gap-1.5">
            {AVATAR_STYLES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setAvatarStyle(s)}
                aria-pressed={avatarStyle === s}
                className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  avatarStyle === s ? 'bg-accent text-white' : 'bg-bg-tertiary text-text-muted hover:text-text-primary'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={randomizeSeed}
            className="flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-xs text-text-muted transition-colors hover:text-text-primary"
          >
            <Shuffle size={12} />
            {t('admin.randomize_avatar')}
          </button>
        </div>

        {/* Accent color */}
        <div>
          <p className="mb-2 text-xs font-medium text-text-muted">{t('admin.accent_color')}</p>
          <div className="flex justify-center gap-2">
            {ACCENT_COLORS.map((color) => (
              <button
                key={color.name}
                type="button"
                onClick={() => setAccentColor(color.value)}
                aria-label={color.name}
                aria-pressed={accentColor === color.value}
                className={`h-7 w-7 cursor-pointer rounded-full transition-all duration-150 ${
                  accentColor === color.value
                    ? 'scale-110 ring-2 ring-white'
                    : 'opacity-60 hover:scale-105 hover:opacity-100'
                }`}
                style={{ backgroundColor: color.value }}
              />
            ))}
          </div>
        </div>

        {/* Name */}
        <Input
          label={t('admin.profile_name')}
          data-autofocus
          {...register('name', { required: true })}
          error={errors.name ? t('admin.profile_name_required') : undefined}
        />

        {/* PIN */}
        <Input
          label={t('admin.profile_pin')}
          type="password"
          maxLength={4}
          inputMode="numeric"
          {...register('pin', { pattern: /^(\d{4})?$/ })}
          error={errors.pin ? t('admin.profile_pin_invalid') : undefined}
        />

        {/* Hide adult toggle */}
        <div className="flex items-center justify-between rounded-xl bg-bg-tertiary px-4 py-3">
          <div>
            <p className="text-sm font-medium text-text-primary">{t('admin.hide_adult')}</p>
            <p className="text-xs text-text-muted">{t('admin.hide_adult_desc')}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={hideAdult}
            aria-label={t('admin.hide_adult')}
            onClick={() => setHideAdult(!hideAdult)}
            className={`relative inline-flex h-5 w-9 cursor-pointer items-center rounded-full transition-colors ${
              hideAdult ? 'bg-green-500' : 'bg-border'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                hideAdult ? 'translate-x-4.5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>

        {/* Admin toggle (create only) */}
        {!isEdit && (
          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" {...register('is_admin')} className="h-4 w-4 accent-accent" />
            <span className="text-sm text-text-secondary">{t('admin.profile_is_admin')}</span>
          </label>
        )}

        {error && (
          <p role="alert" className="rounded-lg border border-error/30 bg-error/10 px-3 py-2.5 text-sm text-error">
            {error}
          </p>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" isLoading={saving}>
            {t('common.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
