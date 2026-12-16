import React, { useState } from 'react';
import { LogOut, Moon, Sun, Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from '../lib/sound';
import type { UserProfile, UserSettings } from '../types/game';

interface ProfileSettingsViewProps {
  mode: 'profile' | 'settings';
  profile: UserProfile | null;
  settings: UserSettings;
  userEmail: string | null;
  isGuest: boolean;
  onUpdateDisplayName: (name: string) => Promise<void>;
  onUpdateSettings: (next: UserSettings) => Promise<void>;
  onSignIn: () => void;
  onSignOut: () => void;
}

export const ProfileSettingsView: React.FC<ProfileSettingsViewProps> = ({
  mode,
  profile,
  settings,
  userEmail,
  isGuest,
  onUpdateDisplayName,
  onUpdateSettings,
  onSignIn,
  onSignOut,
}) => {
  const [nameInput, setNameInput] = useState(profile?.displayName || '');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    setSaving(true);
    setNotice(null);
    try {
      await onUpdateDisplayName(nameInput.trim());
      setNotice('Driver name updated.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to update name.');
    } finally {
      setSaving(false);
    }
  };

  if (mode === 'profile') {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Driver Profile
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-400 mt-1">
            Manage your public driver callsign, career rank, and account authentication.
          </p>
        </div>

        {isGuest || !profile ? (
          <div className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 space-y-4">
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Guest Mode Active
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-lg">
              You can race and practice immediately as a guest. Sign in with your Google account to save your career history, unlock garage vehicles, earn coins, and appear on the verified leaderboard.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-5 py-3 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-sm"
            >
              Sign In with Google
            </button>
          </div>
        ) : (
          <div className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 md:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-xs font-semibold text-orange-400 uppercase tracking-wider">
                  {profile.rankTitle} · Level {profile.level}
                </div>
                <h2 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                  {profile.displayName}
                </h2>
                {userEmail && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{userEmail}</p>
                )}
              </div>

              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>

            <form onSubmit={handleSaveName} className="space-y-3 max-w-md">
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                Public Driver Callsign
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={nameInput}
                  maxLength={60}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-orange-500"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-xs whitespace-nowrap"
                >
                  {saving ? 'Saving...' : 'Save Name'}
                </button>
              </div>
              {notice && <p className="text-xs text-emerald-400">{notice}</p>}
            </form>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Settings & Preferences
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400 mt-1">
          Configure visual theme, audio feedback, typing passage readability, and cursor behavior.
        </p>
      </div>

      <div className="bg-white dark:bg-[#0F1522] border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-200 dark:divide-slate-800">
        {/* Theme */}
        <div className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="font-semibold text-sm text-slate-900 dark:text-white">Interface Theme</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Defaults to the midnight racing dark cockpit.
            </div>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => onUpdateSettings({ ...settings, theme: 'dark' })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg ${
                settings.theme === 'dark' ? 'bg-slate-800 text-white' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              Dark
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ ...settings, theme: 'light' })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg ${
                settings.theme === 'light' ? 'bg-white text-slate-900' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              Light
            </button>
          </div>
        </div>

        {/* Sound */}
        <div className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="font-semibold text-sm text-slate-900 dark:text-white">Audio Effects</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Countdown tones, keystroke feedback, and race finish cues.
            </div>
          </div>
          <div className="flex items-center gap-2">
            {settings.soundEnabled && (
              <button
                type="button"
                onClick={() => soundEngine.playPassageComplete()}
                className="px-3 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
              >
                Test Sound
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const next = !settings.soundEnabled;
                onUpdateSettings({ ...settings, soundEnabled: next });
                if (next) {
                  soundEngine.enabled = true;
                  soundEngine.playUiClick();
                }
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border ${
                settings.soundEnabled
                  ? 'border-orange-500 bg-orange-500/15 text-orange-400'
                  : 'border-slate-300 dark:border-slate-700 text-slate-500'
              }`}
            >
              {settings.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              {settings.soundEnabled ? 'Sound Enabled' : 'Muted'}
            </button>
          </div>
        </div>

        {/* Animations */}
        <div className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="font-semibold text-sm text-slate-900 dark:text-white">Motion & Animations</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Disable smooth track transitions if you prefer reduced motion.
            </div>
          </div>
          <button
            type="button"
            onClick={() => onUpdateSettings({ ...settings, animationsEnabled: !settings.animationsEnabled })}
            className={`px-4 py-2 rounded-xl text-xs font-semibold border ${
              settings.animationsEnabled
                ? 'border-orange-500 bg-orange-500/15 text-orange-400'
                : 'border-slate-300 dark:border-slate-700 text-slate-500'
            }`}
          >
            {settings.animationsEnabled ? 'Full Motion' : 'Reduced Motion'}
          </button>
        </div>

        {/* Typing Font Size */}
        <div className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="font-semibold text-sm text-slate-900 dark:text-white">Typing Passage Size</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Adjust monospace character scale during races.
            </div>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200 dark:bg-slate-900">
            {[
              { id: 'md', label: 'Medium' },
              { id: 'lg', label: 'Large' },
              { id: 'xl', label: 'Extra Large' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    ...settings,
                    typingFontSize: s.id as UserSettings['typingFontSize'],
                  })
                }
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg ${
                  settings.typingFontSize === s.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Cursor Style */}
        <div className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="font-semibold text-sm text-slate-900 dark:text-white">Typing Cursor Style</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Active character marker shown on the race passage.
            </div>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200 dark:bg-slate-900">
            {[
              { id: 'bar', label: 'Vertical Bar' },
              { id: 'underline', label: 'Underline' },
              { id: 'block', label: 'Solid Block' },
            ].map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    ...settings,
                    cursorStyle: c.id as UserSettings['cursorStyle'],
                  })
                }
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg ${
                  settings.cursorStyle === c.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
