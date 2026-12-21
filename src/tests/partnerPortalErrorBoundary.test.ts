/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * P0 Verification Suite — Partner Portal Blank-Screen Hotfix & Error Boundary
 *
 * Verifies:
 * 1. PartnerPrivilegesSection never calls `.join(` on `sampleDestinations` or references `displayNameEn`,
 *    and safely resolves locality placeholders for every configured country (RS, ME, HR, HU).
 * 2. PartnerPortalErrorBoundary catches render errors, logs the underlying error + component stack
 *    via console.error (never silently concealing exceptions), renders Retry and Return Home actions
 *    across all 7 supported UI languages, resets on Retry or country switch, and invokes onReturnHome.
 * 3. App.tsx wraps PartnersScreen inside PartnerPortalErrorBoundary while keeping the bottom <nav>
 *    outside the boundary so navigation can never be wiped out by a Partner Portal exception.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { COUNTRIES, COUNTRY_BY_CODE, type CountryIsoCode } from '../config/countries';
import {
  PartnerPortalErrorBoundary,
  PARTNER_PORTAL_ERROR_COPY,
  normalizePartnerBoundaryLang,
  type PartnerBoundaryLanguage,
} from '../components/PartnerPortalErrorBoundary';

const ROOT = process.cwd();
let passed = 0;

function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

// 1. PartnerPrivilegesSection regression guard
test('PartnerPrivilegesSection contains no unsafe sampleDestinations.join or displayNameEn', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/components/PartnerPrivilegesSection.tsx'), 'utf8');
  assert.doesNotMatch(src, /sampleDestinations\??\.join\s*\(/);
  assert.doesNotMatch(src, /displayNameEn/);
  assert.match(src, /Array\.isArray\(rawSampleDestinations\)/);
  assert.match(src, /typeof rawSampleDestinations === 'string'/);
});

test('All configured countries (RS, ME, HR, HU) safely format locality placeholders', () => {
  const isoCodes: CountryIsoCode[] = ['RS', 'ME', 'HR', 'HU'];
  assert.equal(Object.keys(COUNTRIES).length, 4);
  for (const code of isoCodes) {
    const cfg = COUNTRY_BY_CODE[code];
    assert.ok(cfg, `Missing country config for ${code}`);
    const raw = cfg.partnerMeta?.sampleDestinations as string | string[] | undefined;
    const formatted = Array.isArray(raw)
      ? raw.filter(Boolean).join(', ')
      : typeof raw === 'string'
        ? raw.trim()
        : '';
    const placeholder = formatted || cfg.name?.en || cfg.nativeName || cfg.brandTitle;
    assert.ok(typeof placeholder === 'string' && placeholder.length > 0, `Empty placeholder for ${code}`);
  }
});

// 2. PartnerPortalErrorBoundary copy, language normalization, logging, and state transitions
test('PartnerPortalErrorBoundary supports all 7 IDEMO languages and falls back cleanly to en', () => {
  const langs: PartnerBoundaryLanguage[] = ['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh'];
  for (const lang of langs) {
    assert.equal(normalizePartnerBoundaryLang(lang), lang);
    const copy = PARTNER_PORTAL_ERROR_COPY[lang];
    assert.ok(copy.eyebrow.length > 0);
    assert.ok(copy.heading.length > 0);
    assert.ok(copy.body.length > 0);
    assert.ok(copy.retry.length > 0);
    assert.ok(copy.returnHome.length > 0);
  }
  assert.equal(normalizePartnerBoundaryLang('SR-Latn'), 'sr');
  assert.equal(normalizePartnerBoundaryLang('fr'), 'en');
  assert.equal(normalizePartnerBoundaryLang(undefined), 'en');
});

test('PartnerPortalErrorBoundary renders healthy children transparently when no error occurs', () => {
  const html = renderToStaticMarkup(
    React.createElement(PartnerPortalErrorBoundary, {
      language: 'en',
      countryId: 'serbia',
      onReturnHome: () => {},
      children: React.createElement('div', { 'data-testid': 'healthy-partner-view' }, 'Partner OK'),
    })
  );
  assert.match(html, /data-testid="healthy-partner-view"/);
  assert.doesNotMatch(html, /partner-portal-error-boundary-fallback/);
});

test('PartnerPortalErrorBoundary catches error, logs via console.error, renders fallback UI, and resets via Retry / Return Home / country change', () => {
  let returnedHomeCount = 0;
  let capturedError: Error | null = null;
  let loggedArgs: unknown[][] = [];

  const origConsoleError = console.error;
  console.error = (...args: unknown[]) => {
    loggedArgs.push(args);
  };

  try {
    const boundary = new PartnerPortalErrorBoundary({
      language: 'sr',
      countryId: 'serbia',
      onReturnHome: () => {
        returnedHomeCount += 1;
      },
      onError: (err) => {
        capturedError = err;
      },
      children: React.createElement('div', null, 'Child'),
    });

    // Simulate React lifecycle on child throw
    const derived = PartnerPortalErrorBoundary.getDerivedStateFromError();
    assert.equal(derived.hasError, true);
    boundary.state = { ...boundary.state, ...derived };

    const syntheticError = new TypeError('sampleDestinations.join is not a function');
    boundary.componentDidCatch(syntheticError, { componentStack: '\n    at PartnerPrivilegesSection\n    at PartnersScreen' });

    // Confirm error was logged transparently (not suppressed)
    assert.ok(loggedArgs.length >= 1, 'Expected console.error to be called');
    assert.ok(
      String(loggedArgs[0][0]).includes('[IDEMO PartnerPortalErrorBoundary]'),
      'Expected diagnostic prefix in console.error'
    );
    assert.equal(loggedArgs[0][1], syntheticError);
    assert.equal(capturedError, syntheticError);

    // Confirm fallback UI markup renders in Serbian with accessible 48px Retry & Return Home buttons
    const fallbackElement = boundary.render();
    const html = renderToStaticMarkup(fallbackElement as React.ReactElement);
    assert.match(html, /data-testid="partner-portal-error-boundary-fallback"/);
    assert.match(html, /data-testid="partner-portal-error-retry-btn"/);
    assert.match(html, /data-testid="partner-portal-error-home-btn"/);
    assert.match(html, /min-h-\[48px\]/);
    assert.match(html, /Pokušaj ponovo/);
    assert.match(html, /Nazad na početnu/);

    // Mock setState to verify Retry resets error and increments retryAttempt
    boundary.setState = ((updater: any) => {
      const next = typeof updater === 'function' ? updater(boundary.state, boundary.props) : updater;
      boundary.state = { ...boundary.state, ...next };
    }) as any;

    (boundary as any).handleRetry();
    assert.equal(boundary.state.hasError, false);
    assert.equal(boundary.state.retryAttempt, 1);

    // Re-trigger error and verify Return Home clears error and calls onReturnHome
    boundary.state = { hasError: true, retryAttempt: 1 };
    (boundary as any).handleReturnHome();
    assert.equal(boundary.state.hasError, false);
    assert.equal(boundary.state.retryAttempt, 2);
    assert.equal(returnedHomeCount, 1);

    // Re-trigger error and verify country switch clears error automatically
    boundary.state = { hasError: true, retryAttempt: 2 };
    const nextProps = { ...boundary.props, countryId: 'croatia' };
    Object.defineProperty(boundary, 'props', { value: nextProps, configurable: true });
    boundary.componentDidUpdate({ ...nextProps, countryId: 'serbia' });
    assert.equal(boundary.state.hasError, false);
    assert.equal(boundary.state.retryAttempt, 3);
  } finally {
    console.error = origConsoleError;
  }
});

// 3. App.tsx integration contract check
test('App.tsx wraps PartnersScreen inside PartnerPortalErrorBoundary and keeps bottom <nav> outside it', () => {
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
  assert.match(appSrc, /import\s*\{\s*PartnerPortalErrorBoundary\s*\}\s*from\s*'\.\/components\/PartnerPortalErrorBoundary'/);
  const partnersBlockMatch = appSrc.match(
    /\{currentScreen === 'partners' && \([\s\S]*?<PartnerPortalErrorBoundary[\s\S]*?<PartnersScreen[\s\S]*?<\/PartnerPortalErrorBoundary>[\s\S]*?\)\}/
  );
  assert.ok(partnersBlockMatch, 'Expected PartnersScreen to be wrapped in PartnerPortalErrorBoundary');
  assert.ok(
    !partnersBlockMatch[0].includes('<nav'),
    'Bottom <nav> must remain outside PartnerPortalErrorBoundary'
  );
  const boundaryEndIdx = appSrc.indexOf('</PartnerPortalErrorBoundary>');
  const navIdx = appSrc.indexOf('</nav>', boundaryEndIdx);
  assert.ok(boundaryEndIdx > 0 && navIdx > boundaryEndIdx, 'Bottom <nav> must render outside the Partner Portal boundary');
});

console.log(`\nALL ${passed} PARTNER PORTAL ERROR BOUNDARY TESTS PASSED.`);
