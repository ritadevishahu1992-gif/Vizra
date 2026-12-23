import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { BrandProfile, BrandProfileInput } from '../../shared/omniaAgentTypes';
import {
  createBrandProfile,
  deleteBrandProfile,
  updateBrandProfile,
} from '../../services/omniaAgentService';

interface OmniaBrandBrainDrawerProps {
  isOpen: boolean;
  isAuthenticated: boolean;
  profiles: BrandProfile[];
  activeProfileId: string | null;
  onSelectProfile: (profileId: string | null) => void;
  onProfilesChanged: (profiles: BrandProfile[]) => void;
  onRequireSignIn: () => void;
  onClose: () => void;
}

const EMPTY_FORM = {
  name: '',
  colors: '',
  headingFont: '',
  bodyFont: '',
  monoFont: '',
  logoRules: '',
  brandTone: '',
  targetAudience: '',
  designGuidelines: '',
};

export const OmniaBrandBrainDrawer: React.FC<OmniaBrandBrainDrawerProps> = ({
  isOpen,
  isAuthenticated,
  profiles,
  activeProfileId,
  onSelectProfile,
  onProfilesChanged,
  onRequireSignIn,
  onClose,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const startCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setErrorMsg(null);
    setShowForm(true);
  };

  const startEdit = (bp: BrandProfile) => {
    setEditingId(bp.id);
    setForm({
      name: bp.name,
      colors: bp.colorPalette.join(', '),
      headingFont: bp.typography?.heading || '',
      bodyFont: bp.typography?.body || '',
      monoFont: bp.typography?.mono || '',
      logoRules: bp.logoRules || '',
      brandTone: bp.brandTone || '',
      targetAudience: bp.targetAudience || '',
      designGuidelines: bp.designGuidelines || '',
    });
    setErrorMsg(null);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setErrorMsg('Brand name is required.');
      return;
    }

    const palette = form.colors
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 12);

    const payload: BrandProfileInput = {
      name: form.name.trim(),
      colorPalette: palette,
      typography: {
        ...(form.headingFont.trim() ? { heading: form.headingFont.trim() } : {}),
        ...(form.bodyFont.trim() ? { body: form.bodyFont.trim() } : {}),
        ...(form.monoFont.trim() ? { mono: form.monoFont.trim() } : {}),
      },
      ...(form.logoRules.trim() ? { logoRules: form.logoRules.trim() } : {}),
      ...(form.brandTone.trim() ? { brandTone: form.brandTone.trim() } : {}),
      ...(form.targetAudience.trim() ? { targetAudience: form.targetAudience.trim() } : {}),
      ...(form.designGuidelines.trim() ? { designGuidelines: form.designGuidelines.trim() } : {}),
    };

    setIsSaving(true);
    setErrorMsg(null);
    try {
      if (editingId) {
        const updated = await updateBrandProfile(editingId, payload);
        onProfilesChanged(profiles.map((p) => (p.id === updated.id ? updated : p)));
      } else {
        const created = await createBrandProfile(payload);
        onProfilesChanged([created, ...profiles]);
        onSelectProfile(created.id);
      }
      setShowForm(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save brand profile.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setErrorMsg(null);
    try {
      await deleteBrandProfile(id);
      const next = profiles.filter((p) => p.id !== id);
      onProfilesChanged(next);
      if (activeProfileId === id) onSelectProfile(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete brand profile.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Brand Brain profiles"
    >
      <div className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-[var(--vizra-border)] bg-[var(--vizra-surface)]">
        <div className="flex items-center justify-between border-b border-[var(--vizra-border)] px-4 py-3.5 sm:px-5">
          <div>
            <h2 className="text-sm font-semibold text-[var(--vizra-text)] sm:text-base">
              Brand Brain
            </h2>
            <p className="text-xs text-[var(--vizra-text-muted)]">
              Optional brand rules applied to plans. Blank fields are never invented.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Brand Brain"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--vizra-text-muted)] hover:bg-[var(--vizra-surface-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {!isAuthenticated ? (
            <div className="rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-bg)] p-4 text-center">
              <p className="text-sm text-[var(--vizra-text)]">
                Sign in to save and reuse Brand Brain profiles across sessions.
              </p>
              <button
                type="button"
                onClick={onRequireSignIn}
                className="mt-3 min-h-[44px] rounded-lg bg-[var(--vizra-accent)] px-4 text-sm font-medium text-white hover:opacity-90"
              >
                Sign in
              </button>
            </div>
          ) : showForm ? (
            <form onSubmit={handleSave} className="space-y-3">
              <label className="block">
                <span className="text-xs font-medium text-[var(--vizra-text-secondary)]">Brand name *</span>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  maxLength={80}
                  required
                  className="mt-1 w-full min-h-[42px] rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-bg)] px-3 text-sm text-[var(--vizra-text)] focus:border-[var(--vizra-accent)] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[var(--vizra-text-secondary)]">
                  Color palette (comma-separated hex)
                </span>
                <input
                  type="text"
                  value={form.colors}
                  onChange={(e) => setForm({ ...form, colors: e.target.value })}
                  placeholder="#111114, #DC2626, #F4F4F5"
                  className="mt-1 w-full min-h-[42px] rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-bg)] px-3 text-xs text-[var(--vizra-text)] focus:border-[var(--vizra-accent)] focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-[var(--vizra-text-secondary)]">Heading font</span>
                  <input
                    type="text"
                    value={form.headingFont}
                    onChange={(e) => setForm({ ...form, headingFont: e.target.value })}
                    placeholder="e.g., Space Grotesk"
                    className="mt-1 w-full min-h-[40px] rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-bg)] px-3 text-xs text-[var(--vizra-text)] focus:border-[var(--vizra-accent)] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[var(--vizra-text-secondary)]">Body font</span>
                  <input
                    type="text"
                    value={form.bodyFont}
                    onChange={(e) => setForm({ ...form, bodyFont: e.target.value })}
                    placeholder="e.g., Inter"
                    className="mt-1 w-full min-h-[40px] rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-bg)] px-3 text-xs text-[var(--vizra-text)] focus:border-[var(--vizra-accent)] focus:outline-none"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-[var(--vizra-text-secondary)]">Brand tone</span>
                <input
                  type="text"
                  value={form.brandTone}
                  onChange={(e) => setForm({ ...form, brandTone: e.target.value })}
                  placeholder="Optional voice & tone"
                  className="mt-1 w-full min-h-[40px] rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-bg)] px-3 text-xs text-[var(--vizra-text)] focus:border-[var(--vizra-accent)] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[var(--vizra-text-secondary)]">Target audience</span>
                <input
                  type="text"
                  value={form.targetAudience}
                  onChange={(e) => setForm({ ...form, targetAudience: e.target.value })}
                  placeholder="Optional audience"
                  className="mt-1 w-full min-h-[40px] rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-bg)] px-3 text-xs text-[var(--vizra-text)] focus:border-[var(--vizra-accent)] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[var(--vizra-text-secondary)]">Logo rules</span>
                <textarea
                  rows={2}
                  value={form.logoRules}
                  onChange={(e) => setForm({ ...form, logoRules: e.target.value })}
                  placeholder="Clear space, placement, or usage constraints"
                  className="mt-1 w-full rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-bg)] px-3 py-2 text-xs text-[var(--vizra-text)] focus:border-[var(--vizra-accent)] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[var(--vizra-text-secondary)]">Design guidelines</span>
                <textarea
                  rows={3}
                  value={form.designGuidelines}
                  onChange={(e) => setForm({ ...form, designGuidelines: e.target.value })}
                  placeholder="Visual direction, do/don't notes"
                  className="mt-1 w-full rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-bg)] px-3 py-2 text-xs text-[var(--vizra-text)] focus:border-[var(--vizra-accent)] focus:outline-none"
                />
              </label>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="min-h-[42px] rounded-lg bg-[var(--vizra-accent)] px-4 text-xs font-medium text-white hover:opacity-90 disabled:opacity-45"
                >
                  {isSaving ? 'Saving...' : editingId ? 'Save changes' : 'Create profile'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="min-h-[42px] rounded-lg border border-[var(--vizra-border)] px-3.5 text-xs font-medium text-[var(--vizra-text-secondary)] hover:bg-[var(--vizra-surface-hover)]"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectProfile(null)}
                  className={`min-h-[38px] rounded-lg border px-3 text-xs font-medium transition ${
                    !activeProfileId
                      ? 'border-[var(--vizra-accent)] text-[var(--vizra-accent)]'
                      : 'border-[var(--vizra-border)] text-[var(--vizra-text-secondary)] hover:bg-[var(--vizra-surface-hover)]'
                  }`}
                >
                  No active brand
                </button>
                <button
                  type="button"
                  onClick={startCreate}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--vizra-accent)] px-3 text-xs font-medium text-white hover:opacity-90"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New profile</span>
                </button>
              </div>

              {profiles.length === 0 ? (
                <p className="rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-bg)] p-4 text-center text-xs text-[var(--vizra-text-muted)]">
                  No Brand Brain profiles yet. Create one only when you want consistent brand guidance across plans.
                </p>
              ) : (
                <div className="divide-y divide-[var(--vizra-border)] rounded-lg border border-[var(--vizra-border)] bg-[var(--vizra-bg)]">
                  {profiles.map((bp) => {
                    const isActive = activeProfileId === bp.id;
                    return (
                      <div key={bp.id} className="flex items-center justify-between gap-3 px-3.5 py-3">
                        <button
                          type="button"
                          onClick={() => onSelectProfile(isActive ? null : bp.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="truncate text-sm font-medium text-[var(--vizra-text)]">
                            {bp.name}
                            {isActive && (
                              <span className="ml-2 text-xs font-normal text-[var(--vizra-accent)]">
                                Active
                              </span>
                            )}
                          </p>
                          <p className="truncate text-[11px] text-[var(--vizra-text-muted)]">
                            {[bp.brandTone, bp.targetAudience].filter(Boolean).join(' · ') || 'Custom rules'}
                          </p>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEdit(bp)}
                            className="min-h-[34px] rounded-md px-2 text-xs text-[var(--vizra-text-secondary)] hover:bg-[var(--vizra-surface-hover)]"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(bp.id)}
                            aria-label={`Delete ${bp.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--vizra-text-muted)] hover:bg-[var(--vizra-surface-hover)] hover:text-[var(--vizra-accent)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {errorMsg && <p className="text-xs text-[var(--vizra-accent)]">{errorMsg}</p>}
        </div>
      </div>
    </div>
  );
};
