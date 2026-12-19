import { getBlockedSites, getNextRuleId, saveBlockedSites } from './storageService';
import type { BlockedSite } from '@/types';
import { isDomainMatch, normalizeDomain } from '@/utils/domainUtils';

/**
 * Build Chrome declarativeNetRequest dynamic rules from the stored blocked sites list.
 * Using `requestDomains` guarantees exact domain + subdomain matching
 * (e.g. instagram.com, www.instagram.com, m.instagram.com)
 * without matching unrelated domains like instagram.com.example.org or fakeinstagram.com.
 */
export function buildBlockingRules(sites: BlockedSite[]): chrome.declarativeNetRequest.Rule[] {
  const seenDomains = new Set<string>();
  const seenIds = new Set<number>();
  const rules: chrome.declarativeNetRequest.Rule[] = [];

  for (const site of sites) {
    const normalized = normalizeDomain(site.domain);
    if (!normalized || seenDomains.has(normalized)) continue;

    // Ensure unique positive integer rule ID even if storage was tampered with
    let ruleId = Number.isInteger(site.ruleId) && site.ruleId > 0 ? site.ruleId : 1;
    while (seenIds.has(ruleId)) {
      ruleId += 1;
    }

    seenDomains.add(normalized);
    seenIds.add(ruleId);

    rules.push({
      id: ruleId,
      priority: 1,
      action: {
        type: chrome.declarativeNetRequest.RuleActionType.REDIRECT,
        redirect: {
          extensionPath: `/blocked.html?domain=${encodeURIComponent(normalized)}`,
        },
      },
      condition: {
        requestDomains: [normalized],
        resourceTypes: [chrome.declarativeNetRequest.ResourceType.MAIN_FRAME],
      },
    });
  }

  return rules;
}

/**
 * Synchronizes dynamic declarativeNetRequest rules with chrome.storage.local.
 * Removes any stale/duplicate rules and restores the exact stored set.
 */
export async function syncBlockingRules(sitesOverride?: BlockedSite[]): Promise<BlockedSite[]> {
  const stored = sitesOverride ?? (await getBlockedSites());

  // Sanitize and deduplicate stored entries
  const sanitized: BlockedSite[] = [];
  const seenDomains = new Set<string>();
  const seenIds = new Set<number>();
  let mutated = false;

  for (const item of stored) {
    const normalized = normalizeDomain(item.domain);
    if (!normalized || seenDomains.has(normalized)) {
      mutated = true;
      continue;
    }
    let ruleId = Number.isInteger(item.ruleId) && item.ruleId > 0 ? item.ruleId : 0;
    if (ruleId === 0 || seenIds.has(ruleId)) {
      ruleId = getNextRuleId(sanitized);
      mutated = true;
    }
    if (normalized !== item.domain) {
      mutated = true;
    }
    seenDomains.add(normalized);
    seenIds.add(ruleId);
    sanitized.push({
      domain: normalized,
      ruleId,
      addedAt: typeof item.addedAt === 'number' ? item.addedAt : Date.now(),
    });
  }

  if (mutated) {
    await saveBlockedSites(sanitized);
  }

  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existingRules.map((rule) => rule.id);
  const addRules = buildBlockingRules(sanitized);

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds,
    addRules,
  });

  return sanitized;
}

/**
 * Redirects any currently open tabs whose domain matches the newly blocked domain
 * straight to FocusGuard's blocked page (skipping extension internal pages).
 */
export async function redirectMatchingTabs(blockedDomain: string): Promise<void> {
  const tabs = await chrome.tabs.query({});
  const blockedPageBase = chrome.runtime.getURL('blocked.html');
  const targetUrl = `${blockedPageBase}?domain=${encodeURIComponent(blockedDomain)}`;

  await Promise.all(
    tabs.map(async (tab) => {
      if (tab.id === undefined || !tab.url) return;
      if (tab.url.startsWith(blockedPageBase)) return;
      const tabDomain = normalizeDomain(tab.url);
      if (tabDomain && isDomainMatch(tabDomain, blockedDomain)) {
        try {
          await chrome.tabs.update(tab.id, { url: targetUrl });
        } catch {
          // Tab may have closed between query and update
        }
      }
    }),
  );
}

export async function addBlockedSite(rawDomain: string): Promise<BlockedSite[]> {
  const normalized = normalizeDomain(rawDomain);
  if (!normalized) {
    throw new Error('Invalid domain');
  }

  const current = await getBlockedSites();
  if (current.some((site) => site.domain === normalized)) {
    return current;
  }

  const newSite: BlockedSite = {
    domain: normalized,
    ruleId: getNextRuleId(current),
    addedAt: Date.now(),
  };

  const next = [newSite, ...current];
  await saveBlockedSites(next);
  await syncBlockingRules(next);
  await redirectMatchingTabs(normalized);
  return next;
}

export async function removeBlockedSite(domain: string): Promise<BlockedSite[]> {
  const normalized = normalizeDomain(domain) ?? domain.toLowerCase();
  const current = await getBlockedSites();
  const next = current.filter((site) => site.domain !== normalized);

  await saveBlockedSites(next);
  await syncBlockingRules(next);

  // If the user currently has the FocusGuard blocked page open for this exact domain,
  // gently navigate those tabs back to the unblocked site.
  const tabs = await chrome.tabs.query({});
  const blockedPageBase = chrome.runtime.getURL('blocked.html');

  await Promise.all(
    tabs.map(async (tab) => {
      if (tab.id === undefined || !tab.url) return;
      if (!tab.url.startsWith(blockedPageBase)) return;
      try {
        const parsed = new URL(tab.url);
        const paramDomain = parsed.searchParams.get('domain');
        if (paramDomain && normalizeDomain(paramDomain) === normalized) {
          await chrome.tabs.update(tab.id, { url: `https://${normalized}` });
        }
      } catch {
        // Ignore malformed URL or closed tab
      }
    }),
  );

  return next;
}
