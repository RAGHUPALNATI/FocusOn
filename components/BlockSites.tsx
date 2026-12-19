import { useState, type FormEvent } from 'react';
import { Globe, Plus, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react';
import type { BlockedSite } from '@/types';
import { isDomainMatch, normalizeDomain } from '@/utils/domainUtils';

interface BlockSitesProps {
  currentDomain: string | null;
  isSystemPage: boolean;
  blockedSites: BlockedSite[];
  onAddSite: (domain: string) => Promise<void>;
  onRemoveSite: (domain: string) => Promise<void>;
}

export function BlockSites({
  currentDomain,
  isSystemPage,
  blockedSites,
  onAddSite,
  onRemoveSite,
}: BlockSitesProps) {
  const [inputValue, setInputValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busyDomain, setBusyDomain] = useState<string | null>(null);

  const matchingBlockedSite = currentDomain
    ? blockedSites.find((site) => isDomainMatch(currentDomain, site.domain)) ?? null
    : null;
  const isCurrentBlocked = matchingBlockedSite !== null;

  async function handleAddDomain(raw: string) {
    setError(null);
    const normalized = normalizeDomain(raw);
    if (!normalized) {
      setError('Enter a valid domain, like instagram.com');
      return;
    }

    if (blockedSites.some((site) => site.domain === normalized)) {
      setError(`${normalized} is already blocked.`);
      return;
    }

    setBusyDomain(normalized);
    try {
      await onAddSite(normalized);
      setInputValue('');
    } catch {
      setError('Could not save this domain. Please try again.');
    } finally {
      setBusyDomain(null);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await handleAddDomain(inputValue);
  }

  async function handleToggleCurrentSite() {
    if (!currentDomain) return;
    setError(null);

    if (matchingBlockedSite) {
      setBusyDomain(matchingBlockedSite.domain);
      try {
        await onRemoveSite(matchingBlockedSite.domain);
      } catch {
        setError('Could not unblock this domain. Please try again.');
      } finally {
        setBusyDomain(null);
      }
      return;
    }

    await handleAddDomain(currentDomain);
  }

  async function handleRemove(domain: string) {
    setError(null);
    setBusyDomain(domain);
    try {
      await onRemoveSite(domain);
    } catch {
      setError('Could not unblock this domain. Please try again.');
    } finally {
      setBusyDomain(null);
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-3.5">
      {/* Current website card */}
      <section className="rounded-xl border border-fg-border bg-fg-soft p-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                isSystemPage
                  ? 'border-fg-border bg-fg-white text-fg-muted'
                  : isCurrentBlocked
                    ? 'border-fg-danger/20 bg-fg-danger/10 text-fg-danger'
                    : 'border-fg-success/20 bg-fg-success/10 text-fg-success'
              }`}
            >
              {isSystemPage ? (
                <Globe className="h-4 w-4" />
              ) : isCurrentBlocked ? (
                <ShieldAlert className="h-4 w-4" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-fg-muted">Current site</p>
              <p className="truncate text-sm font-semibold text-fg-text">
                {currentDomain ?? 'Browser page'}
              </p>
            </div>
          </div>

          {!isSystemPage && currentDomain ? (
            <button
              type="button"
              disabled={busyDomain !== null}
              onClick={handleToggleCurrentSite}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
                isCurrentBlocked
                  ? 'border border-fg-border bg-fg-white text-fg-text hover:bg-fg-violet-light hover:text-fg-violet'
                  : 'bg-fg-violet text-fg-white shadow-xs hover:bg-fg-violet-deep'
              }`}
            >
              {isCurrentBlocked ? 'Unblock' : 'Block site'}
            </button>
          ) : (
            <span className="shrink-0 rounded-full border border-fg-border bg-fg-white px-2.5 py-1 text-[10px] font-medium text-fg-muted">
              Protected
            </span>
          )}
        </div>

        {!isSystemPage && isCurrentBlocked && matchingBlockedSite && (
          <p className="mt-2 rounded-lg bg-fg-danger/8 px-2.5 py-1.5 text-[11px] font-medium text-fg-danger">
            Blocked via <span className="font-semibold">{matchingBlockedSite.domain}</span>{' '}
            (including subdomains).
          </p>
        )}
      </section>

      {/* Add domain form */}
      <form onSubmit={handleSubmit} className="flex flex-col gap-1.5" noValidate>
        <label
          htmlFor="fg-block-input"
          className="text-[11px] font-medium tracking-wide text-fg-muted uppercase"
        >
          Add website to block
        </label>
        <div className="flex gap-2">
          <input
            id="fg-block-input"
            type="text"
            value={inputValue}
            onChange={(e) => {
              setInputValue(e.target.value);
              if (error) setError(null);
            }}
            placeholder="instagram.com"
            autoComplete="off"
            spellCheck={false}
            className={`h-9 flex-1 rounded-lg border bg-fg-white px-3 text-sm text-fg-text transition-all outline-none placeholder:text-fg-muted/60 ${
              error
                ? 'border-fg-danger focus:border-fg-danger focus:ring-2 focus:ring-fg-danger/15'
                : 'border-fg-border focus:border-fg-violet focus:ring-2 focus:ring-fg-violet/15'
            }`}
          />
          <button
            type="submit"
            disabled={busyDomain !== null}
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-fg-violet px-3.5 text-xs font-medium text-fg-white shadow-xs transition-colors hover:bg-fg-violet-deep disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>
        {error && <p className="text-[11px] text-fg-danger">{error}</p>}
      </form>

      {/* Blocked list */}
      <section className="flex flex-1 flex-col gap-2">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-medium tracking-wide text-fg-muted uppercase">
            Blocked websites
          </h2>
          <span className="rounded-full bg-fg-violet-light px-2 py-0.5 text-[10px] font-semibold text-fg-violet tabular-nums">
            {blockedSites.length}
          </span>
        </div>

        {blockedSites.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-fg-border bg-fg-soft px-4 py-6 text-center">
            <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-fg-white text-fg-muted ring-1 ring-fg-border">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <p className="text-xs font-medium text-fg-text">No websites blocked yet</p>
            <p className="mt-0.5 max-w-[230px] text-[11px] text-fg-muted">
              Block a domain above to stay away from distractions and all its subdomains.
            </p>
          </div>
        ) : (
          <ul className="fg-scroll flex max-h-[192px] flex-col gap-1.5 overflow-y-auto pr-0.5">
            {blockedSites.map((site) => (
              <li
                key={site.domain}
                className="group flex items-center justify-between gap-2 rounded-lg border border-fg-border bg-fg-white px-3 py-2 transition-colors hover:border-fg-violet/30 hover:bg-fg-soft"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-fg-danger" />
                  <span className="truncate text-xs font-medium text-fg-text">{site.domain}</span>
                </div>
                <button
                  type="button"
                  disabled={busyDomain === site.domain}
                  onClick={() => handleRemove(site.domain)}
                  aria-label={`Unblock ${site.domain}`}
                  title={`Unblock ${site.domain}`}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-fg-muted transition-colors hover:bg-fg-danger/10 hover:text-fg-danger disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
