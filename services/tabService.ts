import { extractDomainFromUrl } from '@/utils/domainUtils';

export interface ActiveTabInfo {
  tabId: number | null;
  url: string | null;
  domain: string | null;
  isSystemPage: boolean;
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
      isYouTube: false,
    };
  }

  const url = tab.url ?? null;
  const domain = extractDomainFromUrl(url ?? undefined);
  const isSystemPage = !domain;
  const isYouTube =
    domain !== null && (domain === 'youtube.com' || domain.endsWith('.youtube.com'));

  return {
    tabId: tab.id,
    url,
    domain,
    isSystemPage,
    isYouTube,
  };
}
