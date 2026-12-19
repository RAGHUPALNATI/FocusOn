import { useState } from 'react';
import { Clock, Settings, ShieldBan } from 'lucide-react';
import type { PopupTab } from '@/types';

export default function App() {
  const [activeTab, setActiveTab] = useState<PopupTab>('block');

  return (
    <div className="flex min-h-[440px] w-[380px] flex-col bg-fg-white text-fg-text">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-fg-border px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-fg-violet shadow-xs">
            <svg viewBox="0 0 128 128" className="h-5 w-5" fill="none" aria-hidden="true">
              <path
                d="M64 16L26 33V62C26 86 42 107.5 64 114C86 107.5 102 86 102 62V33L64 16Z"
                fill="#FFFFFF"
              />
              <circle cx="64" cy="63" r="20" fill="#F0EBFF" stroke="#7655D9" strokeWidth="7" />
              <path
                d="M64 51V63.5L73 68.5"
                stroke="#6241C8"
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div>
            <h1 className="text-[15px] leading-tight font-semibold tracking-tight text-fg-text">
              FocusGuard
            </h1>
            <p className="text-[11px] text-fg-muted">Stay focused on what matters</p>
          </div>
        </div>

        <button
          type="button"
          aria-label="Settings"
          title="Settings"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted transition-colors hover:bg-fg-soft hover:text-fg-text"
        >
          <Settings className="h-4 w-4" />
        </button>
      </header>

      {/* Navigation Tabs */}
      <nav className="px-4 pt-3" aria-label="FocusGuard sections">
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-fg-border bg-fg-soft p-1">
          <button
            type="button"
            onClick={() => setActiveTab('block')}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-all ${
              activeTab === 'block'
                ? 'bg-fg-white text-fg-violet shadow-xs ring-1 ring-fg-border/80'
                : 'text-fg-muted hover:text-fg-text'
            }`}
          >
            <ShieldBan className="h-3.5 w-3.5" />
            Block Sites
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('focus')}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-all ${
              activeTab === 'focus'
                ? 'bg-fg-white text-fg-violet shadow-xs ring-1 ring-fg-border/80'
                : 'text-fg-muted hover:text-fg-text'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            Focus Mode
          </button>
        </div>
      </nav>

      {/* Content */}
      <main className="flex flex-1 flex-col p-4">
        {activeTab === 'block' ? (
          <section className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-fg-border bg-fg-soft px-4 py-8 text-center">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-fg-violet-light text-fg-violet">
              <ShieldBan className="h-5 w-5" />
            </div>
            <h2 className="text-sm font-semibold text-fg-text">Block Sites</h2>
            <p className="mt-1 max-w-[240px] text-xs leading-relaxed text-fg-muted">
              Phase 1 shell ready. Domain blocking UI and dynamic rules arrive in Phases 2 &amp; 3.
            </p>
          </section>
        ) : (
          <section className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-fg-border bg-fg-soft px-4 py-8 text-center">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-fg-violet-light text-fg-violet">
              <Clock className="h-5 w-5" />
            </div>
            <h2 className="text-sm font-semibold text-fg-text">Focus Mode</h2>
            <p className="mt-1 max-w-[240px] text-xs leading-relaxed text-fg-muted">
              Phase 1 shell ready. Tab-specific timers and reminders arrive in Phases 2, 4 &amp; 5.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}
