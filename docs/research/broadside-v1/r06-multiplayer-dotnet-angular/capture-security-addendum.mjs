#!/usr/bin/env node
/**
 * Broadside Bay (broadside-v1) — R06 Official .NET 10 Security, CORS & Rate-Limiting Docs Capture
 *
 * Captures real HTTP 200 Playwright screenshots & headings for the three core ASP.NET Core 10
 * hardening surfaces cited by Broadside Bay's cross-machine SignalR security contract:
 *  - SignalR Security Considerations (Origin checks, buffer sizes, connection limits, WS CSRF)
 *  - ASP.NET Core CORS (AllowCredentials + explicit LAN/HTTPS origin allowlists)
 *  - ASP.NET Core Rate Limiting Middleware (login brute-force, room-code & ws-ticket throttling)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const OUT_DIR = resolve('docs/research/broadside-v1/r06-multiplayer-dotnet-angular');
const SHOTS_DIR = join(OUT_DIR, 'screenshots');
mkdirSync(SHOTS_DIR, { recursive: true });

const TARGETS = [
  {
    id: 'dotnet10-signalr-security',
    label: 'Microsoft Learn — SignalR Security Considerations (.NET 10)',
    url: 'https://learn.microsoft.com/en-us/aspnet/core/signalr/security?view=aspnetcore-10.0',
  },
  {
    id: 'dotnet10-cors',
    label: 'Microsoft Learn — Enable CORS in ASP.NET Core (.NET 10)',
    url: 'https://learn.microsoft.com/en-us/aspnet/core/security/cors?view=aspnetcore-10.0',
  },
  {
    id: 'dotnet10-rate-limiting',
    label: 'Microsoft Learn — Rate Limiting Middleware in ASP.NET Core (.NET 10)',
    url: 'https://learn.microsoft.com/en-us/aspnet/core/performance/rate-limit?view=aspnetcore-10.0',
  },
];

async function run() {
  const browser = await chromium.launch({ headless: true });
  const results = [];
  for (const t of TARGETS) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-US' });
    const page = await context.newPage();
    const capturedAt = new Date().toISOString();
    const resp = await page.goto(t.url, { waitUntil: 'domcontentloaded', timeout: 18000 });
    await page.waitForTimeout(1200);
    await page.evaluate(() => window.scrollTo(0, 140));
    await page.waitForTimeout(250);
    const metrics = await page.evaluate(() => ({
      title: document.title,
      overflowX: Math.max(0, Math.round(document.documentElement.scrollWidth - window.innerWidth)),
      headings: Array.from(document.querySelectorAll('h1, h2')).slice(0, 8).map((el) => el.textContent.trim()),
      codeBlocks: document.querySelectorAll('pre code').length,
    }));
    const file = `${t.id}-1280.png`;
    await page.screenshot({ path: join(SHOTS_DIR, file), fullPage: false });
    results.push({
      id: t.id,
      label: t.label,
      url: t.url,
      status: resp?.status() ?? null,
      capturedAt,
      viewport: '1280x800',
      screenshot: `screenshots/${file}`,
      metrics,
    });
    console.log(`[${t.id}] HTTP ${resp?.status()} -> screenshots/${file} (${metrics.headings.slice(0, 3).join(' | ')})`);
    await context.close();
  }
  await browser.close();
  writeFileSync(
    join(OUT_DIR, 'security-addendum-telemetry.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), results }, null, 2) + '\n'
  );
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
