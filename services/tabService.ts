import { extractDomainFromUrl, normalizeDomain } from '@/utils/domainUtils';

export interface ActiveTabInfo {
  tabId: number | null;
  url: string | null;
  domain: string | null;
  isSystemPage: boolean;
  isBlockedPage: boolean;
  isYouTube: boolean;
}

export async function getActiveTabInfo(): Promise<ActiveTabInfo> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab || tab.id === undefined) {
    return {
      tabId: null,
      url: null,
      domain: null,
      isSystemPage: true,
      isBlockedPage: false,
      isYouTube: false,
    };
  }

  const url = tab.url ?? null;

  // Detect FocusGuard's own blocked page so the user can unblock that site from the popup
  const blockedPageBase = chrome.runtime.getURL('blocked.html');
  if (url && url.startsWith(blockedPageBase)) {
    let blockedDomain: string | null = null;
    try {
      const parsed = new URL(url);
      const param = parsed.searchParams.get('domain');
      if (param) {
        blockedDomain = normalizeDomain(param);
      }
    } catch {
      blockedDomain = null;
    }

    return {
      tabId: tab.id,
      url,
      domain: blockedDomain,
      isSystemPage: blockedDomain === null,
      isBlockedPage: true,
      isYouTube:
        blockedDomain !== null &&
        (blockedDomain === 'youtube.com' || blockedDomain.endsWith('.youtube.com')),
    };
  }

  const domain = extractDomainFromUrl(url ?? undefined);
  const isSystemPage = !domain;
  const isYouTube =
    domain !== null && (domain === 'youtube.com' || domain.endsWith('.youtube.com'));

  return {
    tabId: tab.id,
    url,
    domain,
    isSystemPage,
    isBlockedPage: false,
    isYouTube,
  };
}
