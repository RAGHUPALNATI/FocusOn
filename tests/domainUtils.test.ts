import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  extractDomainFromUrl,
  isDomainMatch,
  isValidHostname,
  normalizeDomain,
} from '../utils/domainUtils.ts';

describe('normalizeDomain', () => {
  it('normalizes bare domains and strips www prefix', () => {
    assert.equal(normalizeDomain('instagram.com'), 'instagram.com');
    assert.equal(normalizeDomain('  WWW.Instagram.COM  '), 'instagram.com');
    assert.equal(normalizeDomain('https://www.instagram.com/reels/123'), 'instagram.com');
    assert.equal(normalizeDomain('http://other.instagram.com/path?a=1'), 'other.instagram.com');
    assert.equal(normalizeDomain('https://EXAMPLE.COM:8080/path'), 'example.com');
    assert.equal(normalizeDomain('instagram.com.'), 'instagram.com');
    assert.equal(normalizeDomain('https://user:pass@instagram.com/feed'), 'instagram.com');
  });

  it('rejects internal browser/extension schemes and invalid inputs', () => {
    assert.equal(normalizeDomain(''), null);
    assert.equal(normalizeDomain('chrome://extensions'), null);
    assert.equal(normalizeDomain('chrome-extension://abcdef/blocked.html'), null);
    assert.equal(normalizeDomain('about:blank'), null);
    assert.equal(normalizeDomain('file:///C:/test.html'), null);
    assert.equal(normalizeDomain('devtools://devtools/bundled/inspector.html'), null);
    assert.equal(normalizeDomain('localhost'), null);
    assert.equal(normalizeDomain('127.0.0.1'), null);
    assert.equal(normalizeDomain('http://127.0.0.1:3000'), null);
    assert.equal(normalizeDomain('not a domain'), null);
    assert.equal(normalizeDomain('bad..domain.com'), null);
    assert.equal(extractDomainFromUrl(undefined), null);
  });
});

describe('isValidHostname', () => {
  it('accepts valid multi-label hostnames and rejects malformed ones', () => {
    assert.equal(isValidHostname('youtube.com'), true);
    assert.equal(isValidHostname('m.youtube.com'), true);
    assert.equal(isValidHostname('my-site.co.uk'), true);
    assert.equal(isValidHostname('-bad.com'), false);
    assert.equal(isValidHostname('bad-.com'), false);
    assert.equal(isValidHostname('a.1'), false);
  });
});

describe('isDomainMatch', () => {
  it('matches root domain and subdomains only', () => {
    assert.equal(isDomainMatch('instagram.com', 'instagram.com'), true);
    assert.equal(isDomainMatch('www.instagram.com', 'instagram.com'), true);
    assert.equal(isDomainMatch('instagram.com', 'www.instagram.com'), true);
    assert.equal(isDomainMatch('other.instagram.com', 'instagram.com'), true);
    assert.equal(isDomainMatch('a.b.instagram.com', 'instagram.com'), true);
  });

  it('does NOT match unrelated domains containing blocked domain string', () => {
    assert.equal(isDomainMatch('instagram.com.example.org', 'instagram.com'), false);
    assert.equal(isDomainMatch('fakeinstagram.com', 'instagram.com'), false);
    assert.equal(isDomainMatch('my-instagram.com', 'instagram.com'), false);
  });
});
