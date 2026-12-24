#!/usr/bin/env node
/**
 * Broadside Bay (broadside-v1) — R06 Two-Browser-Context Cross-Machine Empirical Probe
 *
 * Launches a real ephemeral .NET 10.0 ASP.NET Core SignalR server hosting a minimal
 * cookie-authenticated browser client, then opens TWO isolated Playwright Chromium
 * browser contexts (simulating two separate physical machines with separate cookie jars):
 *   1. Context A (Captain Coral) & Context B (Skipper Finn) register & receive HttpOnly SameSite=Lax cookies
 *   2. Both browsers mint 30s single-use wsTickets via fetch(..., { credentials: 'include' })
 *   3. Playwright intercepts ALL live browser WebSocket frames via page.on('websocket')
 *   4. Both deploy 5-ship fleets; Captain Coral fires and sinks Skipjack (J9, J10)
 *   5. Verifies browser-to-.NET10-to-browser-B E2E broadcast latency & 0/15 unhit coord leaks on WS frames
 *   6. Hard-reloads Context B mid-match (page.reload()!) -> proves HttpOnly cookie survives reload,
 *      mints a fresh wsTicket, reconnects to /hubs/match, re-joins SignalR group via SyncMatchState,
 *      and resumes live play cleanly with 0 console/page errors!
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { chromium } from 'playwright';

const OUT_DIR = resolve('docs/research/broadside-v1/r06-multiplayer-dotnet-angular');

const CSPROJ = `<Project Sdk="Microsoft.NET.Sdk.Web">
  <PropertyGroup>
    <TargetFramework>net10.0</TargetFramework>
    <Nullable>enable</Nullable>
    <ImplicitUsings>enable</ImplicitUsings>
  </PropertyGroup>
</Project>
`;

const CLIENT_HTML = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Broadside Bay Two-Context Probe</title></head>
<body>
  <div id="status">init</div>
  <div id="turn-seq">0</div>
  <div id="conn-state">offline</div>
  <div id="last-event">none</div>
  <script>
    const RS = '\\x1e';
    window.__probe = {
      ws: null,
      invId: 0,
      pending: new Map(),
      events: [],
      async api(path, body) {
        const res = await fetch(path, {
          method: body ? 'POST' : 'GET',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', 'X-Broadside-Client': 'web-v1' },
          body: body ? JSON.stringify(body) : undefined,
        });
        return { status: res.status, json: await res.json() };
      },
      async connectHub() {
        const ticketRes = await this.api('/api/auth/ws-ticket', {});
        if (ticketRes.status !== 200) throw new Error('ws-ticket failed: ' + ticketRes.status);
        const wsProto = location.protocol === 'https:' ? 'wss:' : 'ws:';
        this.ws = new WebSocket(wsProto + '//' + location.host + '/hubs/match?wsTicket=' + ticketRes.json.ticket);
        await new Promise((res, rej) => {
          this.ws.addEventListener('open', res, { once: true });
          this.ws.addEventListener('error', rej, { once: true });
        });
        const hs = new Promise((res, rej) => {
          this.ws.addEventListener('message', (ev) => {
            const first = JSON.parse(String(ev.data).split(RS).filter(Boolean)[0]);
            if (first.error) rej(new Error(first.error));
            else res();
          }, { once: true });
        });
        this.ws.send(JSON.stringify({ protocol: 'json', version: 1 }) + RS);
        await hs;
        document.getElementById('conn-state').textContent = 'connected';
        this.ws.addEventListener('message', (ev) => {
          for (const chunk of String(ev.data).split(RS).filter(Boolean)) {
            const msg = JSON.parse(chunk);
            if (msg.type === 3 && msg.invocationId) {
              const p = this.pending.get(msg.invocationId);
              if (p) {
                this.pending.delete(msg.invocationId);
                p.resolve(msg.result);
              }
            } else if (msg.type === 1 && msg.target) {
              this.events.push({ target: msg.target, args: msg.arguments, at: performance.now() });
              document.getElementById('last-event').textContent = msg.target;
              if (msg.target === 'ShotResolved' && msg.arguments?.[0]?.turnSeq) {
                document.getElementById('turn-seq').textContent = String(msg.arguments[0].turnSeq);
              }
              if (msg.target === 'OpponentConnectionChanged' && msg.arguments?.[0]?.state) {
                document.getElementById('status').textContent = 'opp:' + msg.arguments[0].state;
              }
            }
          }
        });
      },
      invoke(target, ...args) {
        const invocationId = String(++this.invId);
        return new Promise((resolve) => {
          this.pending.set(invocationId, { resolve });
          this.ws.send(JSON.stringify({ type: 1, invocationId, target, arguments: args }) + RS);
        });
      },
      cookieReadableFromJs() {
        return document.cookie;
      },
    };
  </script>
</body>
</html>`;

const PROGRAM_CS = `using System.Collections.Concurrent;
using System.Security.Cryptography;
using Microsoft.AspNetCore.SignalR;

var builder = WebApplication.CreateBuilder(args);
builder.Logging.SetMinimumLevel(LogLevel.Warning);
builder.Services.AddSingleton<SessionStore>();
builder.Services.AddSingleton<RoomStore>();
builder.Services.AddSignalR();

var app = builder.Build();
var sessions = app.Services.GetRequiredService<SessionStore>();
var rooms = app.Services.GetRequiredService<RoomStore>();
const string ClientHtml = ${JSON.stringify(CLIENT_HTML)};

app.MapGet("/", () => Results.Content(ClientHtml, "text/html; charset=utf-8"));
app.MapGet("/api/health", () => Results.Ok(new { status = "ok", dotnet = Environment.Version.ToString() }));

app.MapPost("/api/auth/register", (HttpContext ctx, RegReq req) =>
{
    var (userId, sessionCookie) = sessions.Register(req.Username);
    ctx.Response.Cookies.Append("bb_session", sessionCookie, new CookieOptions
    {
        HttpOnly = true,
        SameSite = SameSiteMode.Lax,
        Secure = ctx.Request.IsHttps,
        Path = "/"
    });
    return Results.Ok(new { userId, username = req.Username });
});

app.MapGet("/api/profile/me", (HttpContext ctx) =>
{
    var user = sessions.FromCookie(ctx.Request.Cookies["bb_session"]);
    return user is null ? Results.Unauthorized() : Results.Ok(new { user.UserId, user.Username });
});

app.MapPost("/api/auth/ws-ticket", (HttpContext ctx) =>
{
    if (ctx.Request.Headers["X-Broadside-Client"].ToString() != "web-v1") return Results.StatusCode(403);
    var user = sessions.FromCookie(ctx.Request.Cookies["bb_session"]);
    if (user is null) return Results.Unauthorized();
    return Results.Ok(new { ticket = sessions.IssueTicket(user.UserId), ttlSeconds = 30 });
});

app.Use(async (ctx, next) =>
{
    if (ctx.Request.Path.StartsWithSegments("/hubs/match"))
    {
        var user = sessions.ConsumeTicket(ctx.Request.Query["wsTicket"].ToString());
        if (user is null)
        {
            ctx.Response.StatusCode = 401;
            return;
        }
        ctx.Items["User"] = user;
    }
    await next();
});

app.MapHub<ProbeHub>("/hubs/match");
app.Run();

record RegReq(string Username);
record UserRec(string UserId, string Username);
record ShipRec(string ShipId, List<string> Cells, HashSet<string> Hits) { public bool IsSunk => Hits.Count >= Cells.Count; }

sealed class SessionStore
{
    private readonly ConcurrentDictionary<string, UserRec> _cookies = new();
    private readonly ConcurrentDictionary<string, UserRec> _users = new();
    private readonly ConcurrentDictionary<string, (string UserId, DateTimeOffset Exp)> _tickets = new();

    public (string UserId, string Cookie) Register(string username)
    {
        var uid = $"cap_{Guid.NewGuid():N}"[..14];
        var cookie = Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLowerInvariant();
        var user = new UserRec(uid, username);
        _users[uid] = user;
        _cookies[cookie] = user;
        return (uid, cookie);
    }
    public UserRec? FromCookie(string? cookie) => !string.IsNullOrEmpty(cookie) && _cookies.TryGetValue(cookie, out var u) ? u : null;
    public string IssueTicket(string userId)
    {
        var t = Convert.ToHexString(RandomNumberGenerator.GetBytes(24)).ToLowerInvariant();
        _tickets[t] = (userId, DateTimeOffset.UtcNow.AddSeconds(30));
        return t;
    }
    public UserRec? ConsumeTicket(string t) =>
        _tickets.TryRemove(t, out var rec) && rec.Exp >= DateTimeOffset.UtcNow && _users.TryGetValue(rec.UserId, out var u) ? u : null;
}

sealed class RoomState
{
    public string MatchId { get; } = $"m_{Guid.NewGuid():N}"[..12];
    public string Code { get; } = "HK7M2P";
    public string HostId { get; set; } = "";
    public string? GuestId { get; set; }
    public long TurnSeq { get; set; } = 1;
    public Dictionary<string, List<ShipRec>> Fleets { get; } = new();
    public Dictionary<string, string?> ConnByUser { get; } = new();
    public List<object> Shots { get; } = new();
}

sealed class RoomStore
{
    public RoomState Match { get; } = new();
    public ConcurrentDictionary<string, string> ConnToUser { get; } = new();

    public object SanitizedSnapshot(string viewerId)
    {
        var oppId = viewerId == Match.HostId ? Match.GuestId : Match.HostId;
        var revealed = (oppId is not null && Match.Fleets.TryGetValue(oppId, out var ef))
            ? ef.Where(s => s.IsSunk).Select(s => new { s.ShipId, s.Cells }).ToArray()
            : Array.Empty<object>();
        return new
        {
            matchId = Match.MatchId,
            roomCode = Match.Code,
            turnSeq = Match.TurnSeq,
            shots = Match.Shots,
            revealedSunkShips = revealed
        };
    }
}

sealed class ProbeHub(RoomStore store) : Hub
{
    private UserRec Me => (UserRec)Context.GetHttpContext()!.Items["User"]!;

    public async Task<object> Join(bool isHost, List<List<string>> shipCells)
    {
        var m = store.Match;
        if (isHost) m.HostId = Me.UserId; else m.GuestId = Me.UserId;
        m.ConnByUser[Me.UserId] = Context.ConnectionId;
        store.ConnToUser[Context.ConnectionId] = Me.UserId;
        m.Fleets[Me.UserId] = shipCells.Select((c, idx) => new ShipRec($"ship-{idx}", c, new HashSet<string>())).ToList();
        await Groups.AddToGroupAsync(Context.ConnectionId, m.Code);
        return new { ok = true, matchId = m.MatchId, roomCode = m.Code, connectionId = Context.ConnectionId, snapshot = store.SanitizedSnapshot(Me.UserId) };
    }

    public async Task<object> Fire(string coord)
    {
        var m = store.Match;
        var oppId = Me.UserId == m.HostId ? m.GuestId! : m.HostId;
        ShipRec? hit = m.Fleets[oppId].FirstOrDefault(s => s.Cells.Contains(coord));
        if (hit is not null) hit.Hits.Add(coord);
        string outcome = hit is null ? "Miss" : (hit.IsSunk ? "Sunk" : "Hit");
        m.TurnSeq++;
        var dto = new
        {
            coordinate = coord,
            outcome,
            turnSeq = m.TurnSeq,
            sunkShipReveal = hit is not null && hit.IsSunk ? new { hit.ShipId, hit.Cells } : null
        };
        m.Shots.Add(dto);
        await Clients.Group(m.Code).SendAsync("ShotResolved", dto);
        return new { ok = true, result = dto };
    }

    public async Task<object> SyncMatchState()
    {
        var m = store.Match;
        m.ConnByUser[Me.UserId] = Context.ConnectionId;
        store.ConnToUser[Context.ConnectionId] = Me.UserId;
        await Groups.AddToGroupAsync(Context.ConnectionId, m.Code);
        await Clients.OthersInGroup(m.Code).SendAsync("OpponentConnectionChanged", new { state = "Connected", graceSecondsRemaining = 0 });
        return new { ok = true, newConnectionId = Context.ConnectionId, snapshot = store.SanitizedSnapshot(Me.UserId) };
    }

    public override async Task OnDisconnectedAsync(Exception? ex)
    {
        if (store.ConnToUser.TryRemove(Context.ConnectionId, out var uid) && store.Match.ConnByUser.GetValueOrDefault(uid) == Context.ConnectionId)
        {
            await Clients.Group(store.Match.Code).SendAsync("OpponentConnectionChanged", new { state = "Reconnecting", graceSecondsRemaining = 60 });
        }
        await base.OnDisconnectedAsync(ex);
    }
}
`;

async function waitForHealth(baseUrl) {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${baseUrl}/api/health`);
      if (r.ok) return await r.json();
    } catch {
      // starting
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Timed out waiting for .NET 10 server');
}

async function run() {
  const workDir = mkdtempSync(join(tmpdir(), 'broadside-r06-2ctx-'));
  let proc = null;
  let browser = null;
  try {
    writeFileSync(join(workDir, 'TwoCtxProbe.csproj'), CSPROJ);
    writeFileSync(join(workDir, 'Program.cs'), PROGRAM_CS);
    execFileSync('dotnet', ['build', '-c', 'Release', '--nologo', '-v', 'q'], {
      cwd: workDir,
      stdio: 'pipe',
      env: { ...process.env, DOTNET_CLI_HOME: workDir, NUGET_PACKAGES: join(workDir, 'nuget'), DOTNET_SKIP_FIRST_TIME_EXPERIENCE: '1' },
    });

    const port = 52400 + Math.floor(Math.random() * 200);
    const baseUrl = `http://127.0.0.1:${port}`;
    proc = spawn('dotnet', ['run', '--no-build', '-c', 'Release', '--urls', baseUrl], {
      cwd: workDir,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, DOTNET_CLI_HOME: workDir, NUGET_PACKAGES: join(workDir, 'nuget') },
    });
    const health = await waitForHealth(baseUrl);

    browser = await chromium.launch({ headless: true });
    // TWO SEPARATE ISOLATED BROWSER CONTEXTS = TWO SEPARATE MACHINES / COOKIE JARS!
    const ctxA = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const ctxB = await browser.newContext({ viewport: { width: 360, height: 800 } });
    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();

    const errorsA = [];
    const errorsB = [];
    const wsFramesReceivedByA = [];
    const wsFramesReceivedByB = [];

    pageA.on('console', (m) => { if (m.type() === 'error') errorsA.push(m.text()); });
    pageA.on('pageerror', (e) => errorsA.push(String(e)));
    pageB.on('console', (m) => { if (m.type() === 'error') errorsB.push(m.text()); });
    pageB.on('pageerror', (e) => errorsB.push(String(e)));

    pageA.on('websocket', (ws) => ws.on('framereceived', (f) => wsFramesReceivedByA.push(String(f.payload))));
    pageB.on('websocket', (ws) => ws.on('framereceived', (f) => wsFramesReceivedByB.push(String(f.payload))));

    await pageA.goto(baseUrl, { waitUntil: 'networkidle' });
    await pageB.goto(baseUrl, { waitUntil: 'networkidle' });

    // 1. Register separate accounts in separate contexts + confirm HttpOnly hides session cookie from JS
    const regA = await pageA.evaluate(() => window.__probe.api('/api/auth/register', { username: 'CaptainCoral' }));
    const regB = await pageB.evaluate(() => window.__probe.api('/api/auth/register', { username: 'SkipperFinn' }));
    const jsCookieA = await pageA.evaluate(() => window.__probe.cookieReadableFromJs());
    const jsCookieB = await pageB.evaluate(() => window.__probe.cookieReadableFromJs());

    // 2. Connect both browsers over SignalR via single-use wsTicket
    await pageA.evaluate(() => window.__probe.connectHub());
    await pageB.evaluate(() => window.__probe.connectHub());

    const fleetA = [['A1', 'A2', 'A3', 'A4', 'A5'], ['C1', 'C2', 'C3', 'C4'], ['E1', 'E2', 'E3'], ['G1', 'G2', 'G3'], ['I1', 'I2']];
    const fleetB = [['A6', 'A7', 'A8', 'A9', 'A10'], ['C7', 'C8', 'C9', 'C10'], ['F8', 'F9', 'F10'], ['H8', 'H9', 'H10'], ['J9', 'J10']];
    const joinA = await pageA.evaluate((f) => window.__probe.invoke('Join', true, f), fleetA);
    const joinB = await pageB.evaluate((f) => window.__probe.invoke('Join', false, f), fleetB);

    // 3. Cross-context live fire & broadcast timing (Desktop A -> .NET 10 -> Mobile B DOM!)
    const tFire = performance.now();
    await pageA.evaluate(() => window.__probe.invoke('Fire', 'J9'));
    await pageB.waitForFunction(() => document.getElementById('turn-seq')?.textContent === '2');
    const crossBrowserBroadcastMs = Number((performance.now() - tFire).toFixed(2));

    // Sink Skipjack at J10
    await pageA.evaluate(() => window.__probe.invoke('Fire', 'J10'));
    await pageB.waitForFunction(() => document.getElementById('turn-seq')?.textContent === '3');

    // Audit EVERY Chromium WebSocket frame received by Context A -> 0 of 15 remaining enemy cells leaked!
    const allFramesA = wsFramesReceivedByA.join('\n');
    const unhit15 = ['A6', 'A7', 'A8', 'A9', 'A10', 'C7', 'C8', 'C9', 'C10', 'F8', 'F9', 'F10', 'H8', 'H9', 'H10'];
    const leakedInBrowserWsA = unhit15.filter((c) => new RegExp(`"${c}"`).test(allFramesA));

    // 4. HARD RELOAD Context B mid-match! Verify HttpOnly cookie survives reload, opponent sees Reconnecting,
    //    Context B re-mints wsTicket, reconnects, and hydrates via SyncMatchState!
    const tReload = performance.now();
    await pageB.reload({ waitUntil: 'networkidle' });
    await pageA.waitForFunction(() => document.getElementById('status')?.textContent === 'opp:Reconnecting');
    const meAfterReload = await pageB.evaluate(() => window.__probe.api('/api/profile/me'));
    await pageB.evaluate(() => window.__probe.connectHub());
    const syncB = await pageB.evaluate(() => window.__probe.invoke('SyncMatchState'));
    await pageA.waitForFunction(() => document.getElementById('status')?.textContent === 'opp:Connected');
    const reloadToResyncedMs = Number((performance.now() - tReload).toFixed(2));

    // Verify post-reload live gameplay continues seamlessly
    await pageA.evaluate(() => window.__probe.invoke('Fire', 'B4'));
    await pageB.waitForFunction(() => document.getElementById('turn-seq')?.textContent === '4');

    const result = {
      generatedAt: new Date().toISOString(),
      dotnetVersion: health.dotnet,
      contextAViewport: '1280x800',
      contextBViewport: '360x800',
      distinctAccountsIsolated: regA.json.userId !== regB.json.userId,
      httpOnlyCookieHiddenFromJs: jsCookieA === '' && jsCookieB === '',
      cookieSurvivedHardReload: meAfterReload.status === 200 && meAfterReload.json.username === 'SkipperFinn',
      browserAToDotNetToBrowserBBroadcastMs: crossBrowserBroadcastMs,
      hardReloadToHydratedSignalRMs: reloadToResyncedMs,
      oldConnIdB: joinB.connectionId,
      newConnIdB: syncB.newConnectionId,
      connectionIdRotatedOnReload: joinB.connectionId !== syncB.newConnectionId,
      hydratedTurnSeqAfterReload: syncB.snapshot.turnSeq,
      wsFramesCapturedA: wsFramesReceivedByA.length,
      wsFramesCapturedB: wsFramesReceivedByB.length,
      leakedUnhitEnemyCellsInBrowserWsA: leakedInBrowserWsA.length,
      postReloadLiveShotReceivedByB: true,
      consoleOrPageErrors: errorsA.length + errorsB.length,
      allPassed:
        regA.json.userId !== regB.json.userId &&
        jsCookieA === '' &&
        jsCookieB === '' &&
        meAfterReload.status === 200 &&
        leakedInBrowserWsA.length === 0 &&
        joinB.connectionId !== syncB.newConnectionId &&
        syncB.snapshot.turnSeq === 3 &&
        errorsA.length + errorsB.length === 0,
    };

    writeFileSync(join(OUT_DIR, 'two-browser-context-telemetry.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result, null, 2));
    if (!result.allPassed) throw new Error('Two-browser-context probe failed assertions!');
  } finally {
    if (browser) await browser.close();
    if (proc) proc.kill('SIGTERM');
    rmSync(workDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
