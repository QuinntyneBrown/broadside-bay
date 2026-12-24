#!/usr/bin/env node
/**
 * Broadside Bay (broadside-v1) — R06 Deep Web Research & Live Playwright Reference Probe
 *
 * Captures real HTTP 200 reference screenshots and empirical DOM/UX telemetry from:
 *  1. Official .NET 10 / ASP.NET Core SignalR & Security documentation
 *  2. Official Angular 20+ (angular.dev) Signals, Zoneless, Lifecycle & HTTP Interceptor docs
 *  3. OWASP Password Storage & Session Management Cheat Sheets + IETF RFC 6455 (WebSocket)
 *  4. Real-time multiplayer web-game lobbies & state-recovery docs (Battleship/naval + tabletop)
 *
 * Strictly skips any Cloudflare / CAPTCHA / HTTP 403 anti-bot challenge without bypass.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const OUT_DIR = resolve('docs/research/broadside-v1/r06-multiplayer-dotnet-angular');
const SHOTS_DIR = join(OUT_DIR, 'screenshots');
mkdirSync(SHOTS_DIR, { recursive: true });

const TARGETS = [
  // Official .NET 10 / ASP.NET Core SignalR & Auth Docs
  {
    id: 'dotnet10-signalr-auth',
    category: 'dotnet-signalr',
    label: 'Microsoft Learn — SignalR Auth & Authorization (.NET 10)',
    url: 'https://learn.microsoft.com/en-us/aspnet/core/signalr/authn-and-authz?view=aspnetcore-10.0',
    viewports: [{ suffix: '1280', width: 1280, height: 800 }],
    scrollY: 180,
  },
  {
    id: 'dotnet10-signalr-js-client',
    category: 'dotnet-signalr',
    label: 'Microsoft Learn — SignalR JS/TS Client & Automatic Reconnect (.NET 10)',
    url: 'https://learn.microsoft.com/en-us/aspnet/core/signalr/javascript-client?view=aspnetcore-10.0',
    viewports: [{ suffix: '1280', width: 1280, height: 800 }],
    scrollY: 220,
  },
  {
    id: 'dotnet10-signalr-groups',
    category: 'dotnet-signalr',
    label: 'Microsoft Learn — SignalR Groups & Connection Management (.NET 10)',
    url: 'https://learn.microsoft.com/en-us/aspnet/core/signalr/groups?view=aspnetcore-10.0',
    viewports: [{ suffix: '1280', width: 1280, height: 800 }],
    scrollY: 160,
  },
  {
    id: 'dotnet10-signalr-hubs',
    category: 'dotnet-signalr',
    label: 'Microsoft Learn — Strongly-Typed SignalR Hubs (.NET 10)',
    url: 'https://learn.microsoft.com/en-us/aspnet/core/signalr/hubs?view=aspnetcore-10.0',
    viewports: [{ suffix: '1280', width: 1280, height: 800 }],
    scrollY: 140,
  },
  {
    id: 'dotnet10-whats-new',
    category: 'dotnet-signalr',
    label: 'Microsoft Learn — What\'s New in ASP.NET Core 10.0',
    url: 'https://learn.microsoft.com/en-us/aspnet/core/release-notes/aspnetcore-10.0',
    viewports: [{ suffix: '1280', width: 1280, height: 800 }],
    scrollY: 160,
  },
  {
    id: 'dotnet10-identity-security',
    category: 'dotnet-security',
    label: 'Microsoft Learn — ASP.NET Core Identity & Password Hasher (.NET 10)',
    url: 'https://learn.microsoft.com/en-us/aspnet/core/security/authentication/identity?view=aspnetcore-10.0',
    viewports: [{ suffix: '1280', width: 1280, height: 800 }],
    scrollY: 140,
  },
  // Official Angular 20+ Architecture Docs
  {
    id: 'angular-signals',
    category: 'angular',
    label: 'Angular.dev — Signals Reactivity Guide',
    url: 'https://angular.dev/guide/signals',
    viewports: [{ suffix: '1280', width: 1280, height: 800 }],
    scrollY: 120,
  },
  {
    id: 'angular-zoneless',
    category: 'angular',
    label: 'Angular.dev — Zoneless Change Detection Guide',
    url: 'https://angular.dev/guide/zoneless',
    viewports: [{ suffix: '1280', width: 1280, height: 800 }],
    scrollY: 120,
  },
  {
    id: 'angular-lifecycle',
    category: 'angular',
    label: 'Angular.dev — Component Lifecycle & afterNextRender',
    url: 'https://angular.dev/guide/components/lifecycle',
    viewports: [{ suffix: '1280', width: 1280, height: 800 }],
    scrollY: 120,
  },
  {
    id: 'angular-http-interceptors',
    category: 'angular',
    label: 'Angular.dev — Functional HTTP Interceptors & Auth',
    url: 'https://angular.dev/guide/http/interceptors',
    viewports: [{ suffix: '1280', width: 1280, height: 800 }],
    scrollY: 120,
  },
  // OWASP & Web Standards
  {
    id: 'owasp-password-storage',
    category: 'security-standard',
    label: 'OWASP — Password Storage Cheat Sheet',
    url: 'https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html',
    viewports: [{ suffix: '1280', width: 1280, height: 800 }],
    scrollY: 180,
  },
  {
    id: 'owasp-session-management',
    category: 'security-standard',
    label: 'OWASP — Session Management Cheat Sheet',
    url: 'https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html',
    viewports: [{ suffix: '1280', width: 1280, height: 800 }],
    scrollY: 180,
  },
  {
    id: 'ietf-rfc6455-websocket',
    category: 'security-standard',
    label: 'IETF RFC 6455 — The WebSocket Protocol',
    url: 'https://datatracker.ietf.org/doc/html/rfc6455',
    viewports: [{ suffix: '1280', width: 1280, height: 800 }],
    scrollY: 0,
  },
  // Multiplayer Game Server Reconnect & Live Competitor Lobby UX Benchmarks
  {
    id: 'socketio-recovery-docs',
    category: 'multiplayer-pattern',
    label: 'Socket.IO Docs — Connection State Recovery Pattern',
    url: 'https://socket.io/docs/v4/connection-state-recovery',
    viewports: [{ suffix: '1280', width: 1280, height: 800 }],
    scrollY: 140,
  },
  {
    id: 'colyseus-architecture-docs',
    category: 'multiplayer-pattern',
    label: 'Colyseus Docs — Authoritative Multiplayer Room & Reconnection',
    url: 'https://docs.colyseus.io/',
    viewports: [{ suffix: '1280', width: 1280, height: 800 }],
    scrollY: 0,
  },
  {
    id: 'battleship-game-org',
    category: 'competitor-lobby',
    label: 'Battleship-Game.org — Cross-Machine Friend Invite Lobby',
    url: 'https://en.battleship-game.org/',
    viewports: [
      { suffix: '1280', width: 1280, height: 800 },
      { suffix: '360', width: 360, height: 800 },
    ],
    scrollY: 0,
  },
  {
    id: 'papergames-battleship',
    category: 'competitor-lobby',
    label: 'PaperGames.io — Online Battleship Multiplayer & Auth Lobby',
    url: 'https://papergames.io/en/battleship',
    viewports: [
      { suffix: '1280', width: 1280, height: 800 },
      { suffix: '360', width: 360, height: 800 },
    ],
    scrollY: 0,
  },
  {
    id: 'boardgamearena-lobby',
    category: 'competitor-lobby',
    label: 'Board Game Arena — Authoritative Tabletop Multiplayer & Reconnect',
    url: 'https://en.boardgamearena.com/',
    viewports: [{ suffix: '1280', width: 1280, height: 800 }],
    scrollY: 0,
  },
  {
    id: 'jklm-fun-lobby',
    category: 'competitor-lobby',
    label: 'JKLM.FUN — Ultra-Fast 4-Char Room Code Multiplayer Lobby',
    url: 'https://jklm.fun/',
    viewports: [
      { suffix: '1280', width: 1280, height: 800 },
      { suffix: '360', width: 360, height: 800 },
    ],
    scrollY: 0,
  },
  {
    id: 'colonist-lobby',
    category: 'competitor-lobby',
    label: 'Colonist.io — Cross-Machine Web Tabletop Lobby & Reconnect UX',
    url: 'https://colonist.io/',
    viewports: [{ suffix: '1280', width: 1280, height: 800 }],
    scrollY: 0,
  },
];

function detectGate(status, title, bodySnippet) {
  if (status === 403 || status === 429 || status === 503) return `HTTP ${status}`;
  const combined = `${title} ${bodySnippet}`.toLowerCase();
  const patterns = [
    'just a moment',
    'attention required',
    'verify you are human',
    'checking your browser',
    'cf-turnstile',
    'captcha',
    'access denied',
    'enable javascript and cookies to continue',
  ];
  for (const p of patterns) {
    if (combined.includes(p)) return `Anti-bot challenge (${p})`;
  }
  return null;
}

async function dismissCookieOverlays(page) {
  const selectors = [
    'button:has-text("Accept")',
    'button:has-text("Accept all")',
    'button:has-text("Got it")',
    'button:has-text("Dismiss")',
    'button[aria-label="Close"]',
  ];
  for (const sel of selectors) {
    try {
      const loc = page.locator(sel).first();
      if (await loc.isVisible({ timeout: 350 })) {
        await loc.click({ timeout: 500 });
        await page.waitForTimeout(250);
        return true;
      }
    } catch {
      // ignore non-existent banners
    }
  }
  return false;
}

async function probeTarget(browser, target) {
  const captures = [];
  for (const vp of target.viewports) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      locale: 'en-US',
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36',
    });
    const page = await context.newPage();
    const capturedAt = new Date().toISOString();
    const record = {
      id: target.id,
      category: target.category,
      label: target.label,
      url: target.url,
      viewport: `${vp.width}x${vp.height}`,
      capturedAt,
      status: null,
      gated: false,
      gateReason: null,
      finalUrl: null,
      title: null,
      screenshot: null,
      metrics: null,
      error: null,
    };

    try {
      const resp = await page.goto(target.url, { waitUntil: 'domcontentloaded', timeout: 18000 });
      record.status = resp ? resp.status() : null;
      record.finalUrl = page.url();
      await page.waitForTimeout(1400);

      const snippet = await page.evaluate(() => ({
        title: document.title || '',
        bodyText: (document.body?.innerText || '').slice(0, 600),
      }));
      record.title = snippet.title;

      const gate = detectGate(record.status, snippet.title, snippet.bodyText);
      if (gate) {
        record.gated = true;
        record.gateReason = gate;
        captures.push(record);
        await context.close();
        continue;
      }

      if (target.category === 'competitor-lobby') {
        await dismissCookieOverlays(page);
      }

      if (target.scrollY > 0 && vp.width >= 1000) {
        await page.evaluate((y) => window.scrollTo(0, y), target.scrollY);
        await page.waitForTimeout(300);
      }

      record.metrics = await page.evaluate(() => {
        const vw = window.innerWidth;
        const overflowX = Math.max(0, Math.round(document.documentElement.scrollWidth - vw));
        const headings = Array.from(document.querySelectorAll('h1, h2, h3'))
          .slice(0, 10)
          .map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim())
          .filter(Boolean);
        const text = (document.body?.innerText || '').replace(/\s+/g, ' ').trim();
        const wordCount = text ? text.split(' ').length : 0;
        const buttons = Array.from(document.querySelectorAll('button, a[role="button"], input[type="submit"]'))
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0 && r.top < window.innerHeight;
          })
          .slice(0, 12)
          .map((el) => {
            const r = el.getBoundingClientRect();
            return {
              text: (el.textContent || el.getAttribute('value') || '').replace(/\s+/g, ' ').trim().slice(0, 40),
              w: Math.round(r.width),
              h: Math.round(r.height),
            };
          });
        const inputs = Array.from(document.querySelectorAll('input, textarea'))
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0;
          })
          .map((el) => ({
            type: el.getAttribute('type') || el.tagName.toLowerCase(),
            placeholder: (el.getAttribute('placeholder') || '').slice(0, 40),
            w: Math.round(el.getBoundingClientRect().width),
            h: Math.round(el.getBoundingClientRect().height),
          }));
        const codeBlocks = document.querySelectorAll('pre code').length;
        const keyExcerpt = text.slice(0, 500);
        return {
          overflowX,
          wordCount,
          headings,
          aboveFoldButtons: buttons,
          visibleInputs: inputs.slice(0, 8),
          codeBlocks,
          keyExcerpt,
        };
      });

      const filename = `${target.id}-${vp.suffix}.png`;
      const outPath = join(SHOTS_DIR, filename);
      await page.screenshot({ path: outPath, fullPage: false });
      record.screenshot = `screenshots/${filename}`;
    } catch (err) {
      record.error = String(err?.message || err).slice(0, 240);
    } finally {
      await context.close();
    }
    captures.push(record);
  }
  return captures;
}

async function main() {
  const startedAt = new Date().toISOString();
  const browser = await chromium.launch({ headless: true });
  const results = [];

  for (const target of TARGETS) {
    const items = await probeTarget(browser, target);
    for (const item of items) {
      results.push(item);
      const statusTag = item.gated
        ? `SKIPPED (${item.gateReason})`
        : item.error
          ? `ERROR (${item.error})`
          : `HTTP ${item.status} -> ${item.screenshot} (overflow=${item.metrics?.overflowX}px, h1/h2=${item.metrics?.headings?.slice(0, 2).join(' | ')})`;
      console.log(`[${item.id} ${item.viewport}] ${statusTag}`);
    }
  }

  await browser.close();

  const verifiedOk = results.filter((r) => !r.gated && !r.error && r.status === 200);
  const distinctVerifiedUrls = [...new Set(verifiedOk.map((r) => r.url))];
  const skippedGated = results.filter((r) => r.gated).map((r) => ({ id: r.id, url: r.url, reason: r.gateReason }));

  const summary = {
    study: 'r06-multiplayer-dotnet-angular',
    startedAt,
    finishedAt: new Date().toISOString(),
    totalAttempts: results.length,
    verifiedHttp200Captures: verifiedOk.length,
    distinctVerifiedSources: distinctVerifiedUrls.length,
    skippedGatedCount: skippedGated.length,
    skippedGated,
    results,
  };

  writeFileSync(join(OUT_DIR, 'arch-refs-telemetry.json'), JSON.stringify(summary, null, 2) + '\n');
  console.log(
    `\nDone! Verified ${verifiedOk.length} captures across ${distinctVerifiedUrls.length} distinct HTTP 200 sources (${skippedGated.length} gated skipped cleanly).`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
