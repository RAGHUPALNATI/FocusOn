/**
 * Domain normalization and validation helpers for FocusGuard.
 * Ensures domains are clean hostnames without schemes, paths, or wildcards.
 */

const DOMAIN_LABEL_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;

export function normalizeDomain(input: string): string | null {
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return null;

  // Reject internal browser/extension schemes explicitly
  if (
    trimmed.startsWith('chrome://') ||
    trimmed.startsWith('chrome-extension://') ||
    trimmed.startsWith('edge://') ||
    trimmed.startsWith('about:') ||
    trimmed.startsWith('file://') ||
    trimmed.startsWith('devtools://') ||
    trimmed.startsWith('moz-extension://')
  ) {
    return null;
  }

  let candidate = trimmed;
  if (!candidate.includes('://')) {
    candidate = `https://${candidate}`;
  }

  let hostname: string;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    hostname = parsed.hostname.toLowerCase();
  } catch {
    return null;
  }

  // Strip trailing dot and leading www. for canonical storage
  hostname = hostname.replace(/\.$/, '').replace(/^www\./, '');

  if (!isValidHostname(hostname)) {
    return null;
  }

  return hostname;
}

export function isValidHostname(hostname: string): boolean {
  if (!hostname || hostname.length > 253) return false;
  if (!hostname.includes('.')) return false;

  // Reject raw IPv4 addresses or invalid dots
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) return false;

  const labels = hostname.split('.');
  if (labels.some((label) => !DOMAIN_LABEL_REGEX.test(label))) {
    return false;
  }

  const tld = labels[labels.length - 1];
  if (!tld || tld.length < 2 || /^\d+$/.test(tld)) {
    return false;
  }

  return true;
}

export function extractDomainFromUrl(url?: string): string | null {
  if (!url) return null;
  return normalizeDomain(url);
}

export function isDomainMatch(targetDomain: string, blockedDomain: string): boolean {
  const target = targetDomain.toLowerCase().replace(/^www\./, '');
  const blocked = blockedDomain.toLowerCase().replace(/^www\./, '');
  return target === blocked || target.endsWith(`.${blocked}`);
}
