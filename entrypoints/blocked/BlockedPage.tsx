import { useMemo } from 'react';
import { ArrowLeft, GlobeLock, ShieldBan } from 'lucide-react';
import { normalizeDomain } from '@/utils/domainUtils';

export function BlockedPage() {
  const blockedDomain = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('domain');
    return raw ? normalizeDomain(raw) ?? raw : null;
  }, []);

  function handleGoBack() {
    if (window.history.length > 1) {
      window.history.back();
      return;
    }

    // No prior history entry (e.g. opened directly in a new tab)
    if (typeof chrome !== 'undefined' && chrome.tabs?.getCurrent) {
      chrome.tabs.getCurrent((tab) => {
        if (tab?.id !== undefined) {
          void chrome.tabs.update(tab.id, { url: 'chrome://newtab' });
        } else {
          window.close();
        }
      });
      return;
    }

    window.close();
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-fg-white px-6 py-12 text-fg-text">
      {/* Subtle brand mark */}
      <div className="mb-8 flex items-center gap-2.5">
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
        <span className="text-base font-semibold tracking-tight text-fg-text">FocusGuard</span>
      </div>

      {/* Main card */}
      <main className="w-full max-w-[440px] rounded-2xl border border-fg-border bg-fg-soft p-8 text-center shadow-[0_8px_30px_rgba(36,33,43,0.04)] sm:p-10">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-fg-violet/15 bg-fg-violet-light text-fg-violet">
          <ShieldBan className="h-8 w-8" strokeWidth={1.8} />
        </div>

        <h1 className="text-2xl font-semibold tracking-tight text-fg-text">
          This website is blocked.
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-fg-muted">
          Stay focused. Get back to what matters.
        </p>

        {blockedDomain && (
          <div className="mt-5 inline-flex max-w-full items-center gap-2 rounded-full border border-fg-danger/20 bg-fg-danger/8 px-3.5 py-1.5 text-xs font-medium text-fg-danger">
            <GlobeLock className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{blockedDomain}</span>
          </div>
        )}

        <div className="mt-7 flex flex-col gap-3">
          <button
            type="button"
            onClick={handleGoBack}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-fg-violet px-4 text-sm font-medium text-fg-white shadow-xs transition-colors hover:bg-fg-violet-deep"
          >
            <ArrowLeft className="h-4 w-4" />
            Go back to previous page
          </button>
        </div>

        <p className="mt-6 text-xs leading-relaxed text-fg-muted">
          Need to visit this site? You can unblock it anytime from the{' '}
          <span className="font-medium text-fg-text">FocusGuard</span> toolbar popup.
        </p>
      </main>
    </div>
  );
}
