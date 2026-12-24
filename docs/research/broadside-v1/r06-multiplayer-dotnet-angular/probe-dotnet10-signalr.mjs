#!/usr/bin/env node
/**
 * Broadside Bay (broadside-v1) — R06 Real .NET 10.0 + ASP.NET Core SignalR Empirical Probe
 *
 * Compiles and launches a real ephemeral ASP.NET Core 10.0 WebApi + SignalR Hub server in /tmp
 * using ONLY built-in Microsoft.NET.Sdk.Web (zero external NuGet downloads), then executes:
 *   1. Real .NET 10 PBKDF2-HMAC-SHA512 hashing latency benchmark (100k / 210k / 310k / 600k iters)
 *   2. Real cross-machine auth flow: Register -> Login -> 30s single-use WebSocket ticket (+ replay reject)
 *   3. Real two-client RFC 6455 WebSocket SignalR JSON protocol match over /hubs/match
 *   4. Strict Fog-of-War wire-byte audit (proving 0/17 unhit enemy coords leak on wire)
 *   5. 10x concurrent duplicate FireShot idempotency stress test (per-match SemaphoreSlim lock)
 *   6. Anti-cheat rejection suite (bad placement, out-of-turn, duplicate cell, OOB, wrong match)
 *   7. Real abrupt disconnect -> 60s grace countdown broadcast -> reconnect -> SyncMatchState hydration
 *
 * Cleans up the temporary /tmp build directory automatically on exit.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';

const OUT_DIR = resolve('docs/research/broadside-v1/r06-multiplayer-dotnet-angular');
const RS = '\x1e'; // SignalR JSON Hub Protocol record separator

const CSPROJ = `<Project Sdk="Microsoft.NET.Sdk.Web">
  <PropertyGroup>
    <TargetFramework>net10.0</TargetFramework>
    <Nullable>enable</Nullable>
    <ImplicitUsings>enable</ImplicitUsings>
  </PropertyGroup>
</Project>
`;

const PROGRAM_CS = `using System.Collections.Concurrent;
using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.SignalR;

var builder = WebApplication.CreateBuilder(args);
builder.Logging.SetMinimumLevel(LogLevel.Warning);
builder.Services.AddSingleton<AuthService>();
builder.Services.AddSingleton<MatchEngine>();
builder.Services.AddSignalR(o =>
{
    o.KeepAliveInterval = TimeSpan.FromSeconds(10);
    o.ClientTimeoutInterval = TimeSpan.FromSeconds(20);
    o.EnableDetailedErrors = false;
});

var app = builder.Build();
var auth = app.Services.GetRequiredService<AuthService>();
var engine = app.Services.GetRequiredService<MatchEngine>();

// 1. Real .NET 10 PBKDF2-HMAC-SHA512 benchmark endpoint
app.MapGet("/api/bench/password-hash", () =>
{
    var iterationsList = new[] { 100_000, 210_000, 310_000, 600_000 };
    var results = new List<object>();
    var password = "HarborCaptain!2026#Safe";
    // Warmup JIT
    _ = Rfc2898DeriveBytes.Pbkdf2(password, RandomNumberGenerator.GetBytes(16), 10_000, HashAlgorithmName.SHA512, 32);

    foreach (var iters in iterationsList)
    {
        var samples = new List<double>();
        byte[] lastHash = Array.Empty<byte>();
        byte[] lastSalt = Array.Empty<byte>();
        for (int i = 0; i < 5; i++)
        {
            lastSalt = RandomNumberGenerator.GetBytes(16);
            var sw = Stopwatch.StartNew();
            lastHash = Rfc2898DeriveBytes.Pbkdf2(password, lastSalt, iters, HashAlgorithmName.SHA512, 32);
            sw.Stop();
            samples.Add(Math.Round(sw.Elapsed.TotalMilliseconds, 2));
        }
        var verifyOk = CryptographicOperations.FixedTimeEquals(
            lastHash,
            Rfc2898DeriveBytes.Pbkdf2(password, lastSalt, iters, HashAlgorithmName.SHA512, 32));
        var verifyBad = CryptographicOperations.FixedTimeEquals(
            lastHash,
            Rfc2898DeriveBytes.Pbkdf2("WrongPassword!", lastSalt, iters, HashAlgorithmName.SHA512, 32));
        samples.Sort();
        results.Add(new
        {
            algorithm = "PBKDF2-HMAC-SHA512",
            iterations = iters,
            saltBytes = 16,
            derivedKeyBytes = 32,
            minMs = samples[0],
            medianMs = samples[samples.Count / 2],
            maxMs = samples[^1],
            meanMs = Math.Round(samples.Average(), 2),
            verifyValidPassed = verifyOk,
            verifyInvalidRejected = !verifyBad
        });
    }
    return Results.Ok(new { runtime = Environment.Version.ToString(), results });
});

// 2. Real Registration + Login + 30s Single-Use WebSocket Ticket
app.MapPost("/api/auth/register", (AuthRequest req) =>
{
    var (ok, error, session) = auth.Register(req.Username, req.Password, req.AvatarId ?? "captain-coral");
    return ok ? Results.Ok(session) : Results.BadRequest(new { code = error });
});

app.MapPost("/api/auth/login", (AuthRequest req) =>
{
    var (ok, error, session) = auth.Login(req.Username, req.Password);
    return ok ? Results.Ok(session) : Results.Unauthorized();
});

app.MapPost("/api/auth/ws-ticket", (HttpContext ctx) =>
{
    var bearer = ctx.Request.Headers.Authorization.ToString();
    var token = bearer.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase) ? bearer[7..].Trim() : null;
    var user = token is not null ? auth.ValidateSessionToken(token) : null;
    if (user is null) return Results.Unauthorized();
    var ticket = auth.IssueSingleUseWsTicket(user.UserId);
    return Results.Ok(new { ticket = ticket.Code, expiresAtUtc = ticket.ExpiresAtUtc, ttlSeconds = 30, singleUse = true });
});

// Middleware enforcing single-use WS ticket on /hubs/match before SignalR upgrade
app.Use(async (ctx, next) =>
{
    if (ctx.Request.Path.StartsWithSegments("/hubs/match"))
    {
        var ticketCode = ctx.Request.Query["wsTicket"].ToString();
        var user = auth.ConsumeSingleUseWsTicket(ticketCode);
        if (user is null)
        {
            ctx.Response.StatusCode = StatusCodes.Status401Unauthorized;
            await ctx.Response.WriteAsJsonAsync(new { code = "ERR_INVALID_OR_REUSED_WS_TICKET" });
            return;
        }
        ctx.Items["CaptainUser"] = user;
    }
    await next();
});

app.MapHub<MatchHub>("/hubs/match");
app.MapGet("/api/health", () => Results.Ok(new { status = "ok", dotnet = Environment.Version.ToString() }));

app.Run();

// ============================= Domain & Services =============================

record AuthRequest(string Username, string Password, string? AvatarId = null);
record CaptainAccount(string UserId, string Username, string AvatarId, byte[] Salt, byte[] Hash, int Iterations);
record WsTicket(string Code, string UserId, DateTimeOffset ExpiresAtUtc);
record ShipInput(string ShipId, string Name, int Row, int Col, int Length, string Orientation);
record ShipState(string ShipId, string Name, List<string> Cells, HashSet<string> HitCells)
{
    public bool IsSunk => HitCells.Count >= Cells.Count;
}
record ShotCommand(string MatchId, string ClientActionId, long ExpectedTurnSeq, int Row, int Col);

sealed class AuthService
{
    private const int ProductionIterations = 310_000;
    private readonly ConcurrentDictionary<string, CaptainAccount> _byUsername = new(StringComparer.OrdinalIgnoreCase);
    private readonly ConcurrentDictionary<string, CaptainAccount> _byUserId = new();
    private readonly ConcurrentDictionary<string, string> _sessions = new(); // sessionToken -> userId
    private readonly ConcurrentDictionary<string, WsTicket> _wsTickets = new();

    public (bool Ok, string? Error, object? Session) Register(string username, string password, string avatarId)
    {
        if (string.IsNullOrWhiteSpace(username) || username.Length < 3) return (false, "ERR_INVALID_USERNAME", null);
        if (string.IsNullOrWhiteSpace(password) || password.Length < 8) return (false, "ERR_WEAK_PASSWORD", null);

        var salt = RandomNumberGenerator.GetBytes(16);
        var hash = Rfc2898DeriveBytes.Pbkdf2(password, salt, ProductionIterations, HashAlgorithmName.SHA512, 32);
        var account = new CaptainAccount($"cap_{Guid.NewGuid():N}"[..16], username.Trim(), avatarId, salt, hash, ProductionIterations);

        if (!_byUsername.TryAdd(account.Username, account)) return (false, "ERR_USERNAME_TAKEN", null);
        _byUserId[account.UserId] = account;
        var token = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        _sessions[token] = account.UserId;
        return (true, null, new { account.UserId, account.Username, account.AvatarId, sessionToken = token, hashIterations = ProductionIterations });
    }

    public (bool Ok, string? Error, object? Session) Login(string username, string password)
    {
        if (!_byUsername.TryGetValue(username.Trim(), out var account)) return (false, "ERR_BAD_CREDENTIALS", null);
        var candidate = Rfc2898DeriveBytes.Pbkdf2(password, account.Salt, account.Iterations, HashAlgorithmName.SHA512, 32);
        if (!CryptographicOperations.FixedTimeEquals(candidate, account.Hash)) return (false, "ERR_BAD_CREDENTIALS", null);
        var token = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        _sessions[token] = account.UserId;
        return (true, null, new { account.UserId, account.Username, account.AvatarId, sessionToken = token });
    }

    public CaptainAccount? ValidateSessionToken(string token) =>
        _sessions.TryGetValue(token, out var userId) && _byUserId.TryGetValue(userId, out var acc) ? acc : null;

    public WsTicket IssueSingleUseWsTicket(string userId)
    {
        var code = Convert.ToHexString(RandomNumberGenerator.GetBytes(24)).ToLowerInvariant();
        var ticket = new WsTicket(code, userId, DateTimeOffset.UtcNow.AddSeconds(30));
        _wsTickets[code] = ticket;
        return ticket;
    }

    public CaptainAccount? ConsumeSingleUseWsTicket(string code)
    {
        if (string.IsNullOrWhiteSpace(code)) return null;
        if (!_wsTickets.TryRemove(code, out var ticket)) return null; // Atomic single-use removal!
        if (ticket.ExpiresAtUtc < DateTimeOffset.UtcNow) return null;
        return _byUserId.TryGetValue(ticket.UserId, out var acc) ? acc : null;
    }
}

sealed class MatchAggregate
{
    public string MatchId { get; } = $"m_{Guid.NewGuid():N}"[..14];
    public string RoomCode { get; }
    public string Phase { get; set; } = "Lobby"; // Lobby | Deploying | InBattle | Finished
    public string HostUserId { get; }
    public string? GuestUserId { get; set; }
    public string? ActiveTurnUserId { get; set; }
    public string? WinnerUserId { get; set; }
    public long TurnSeq { get; set; } = 0;
    public SemaphoreSlim Gate { get; } = new(1, 1);

    // Strictly server-private fleet truth — NEVER serialized directly to opponent!
    public Dictionary<string, List<ShipState>> Fleets { get; } = new();
    public Dictionary<string, List<object>> ShotsByAttacker { get; } = new();
    public Dictionary<string, HashSet<string>> FiredCellsByAttacker { get; } = new();
    public Dictionary<string, object> IdempotencyCache { get; } = new(); // clientActionId -> cached ShotResolvedDto
    public Dictionary<string, DateTimeOffset?> GraceExpiresByUser { get; } = new();
    public Dictionary<string, string?> ConnectionByUser { get; } = new();

    public MatchAggregate(string roomCode, string hostUserId)
    {
        RoomCode = roomCode;
        HostUserId = hostUserId;
    }

    public string? OpponentOf(string userId) =>
        userId == HostUserId ? GuestUserId : (userId == GuestUserId ? HostUserId : null);

    public bool HasParticipant(string userId) => userId == HostUserId || userId == GuestUserId;
}

sealed class MatchEngine
{
    private const string HarborAlphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // 31 chars, zero 0/O/1/I/L
    private static readonly int[] CanonicalLengths = [5, 4, 3, 3, 2];
    private readonly ConcurrentDictionary<string, MatchAggregate> _byId = new();
    private readonly ConcurrentDictionary<string, MatchAggregate> _byCode = new(StringComparer.OrdinalIgnoreCase);
    private readonly ConcurrentDictionary<string, (string MatchId, string UserId)> _connIndex = new();

    public MatchAggregate CreateRoom(string hostUserId, string connectionId)
    {
        string code;
        do
        {
            var bytes = RandomNumberGenerator.GetBytes(6);
            var chars = new char[6];
            for (int i = 0; i < 6; i++) chars[i] = HarborAlphabet[bytes[i] % HarborAlphabet.Length];
            code = new string(chars);
        } while (_byCode.ContainsKey(code));

        var match = new MatchAggregate(code, hostUserId);
        match.ConnectionByUser[hostUserId] = connectionId;
        match.ShotsByAttacker[hostUserId] = new();
        match.FiredCellsByAttacker[hostUserId] = new();
        _byId[match.MatchId] = match;
        _byCode[code] = match;
        _connIndex[connectionId] = (match.MatchId, hostUserId);
        return match;
    }

    public (bool Ok, string? Error, MatchAggregate? Match) JoinRoom(string code, string guestUserId, string connectionId)
    {
        if (!_byCode.TryGetValue(code.Trim().ToUpperInvariant(), out var match)) return (false, "ERR_ROOM_NOT_FOUND", null);
        match.Gate.Wait();
        try
        {
            if (match.HostUserId == guestUserId) return (false, "ERR_CANNOT_JOIN_OWN_ROOM", null);
            if (match.GuestUserId is not null && match.GuestUserId != guestUserId) return (false, "ERR_ROOM_FULL", null);
            match.GuestUserId = guestUserId;
            match.Phase = "Deploying";
            match.ConnectionByUser[guestUserId] = connectionId;
            match.ShotsByAttacker.TryAdd(guestUserId, new());
            match.FiredCellsByAttacker.TryAdd(guestUserId, new());
            _connIndex[connectionId] = (match.MatchId, guestUserId);
            return (true, null, match);
        }
        finally { match.Gate.Release(); }
    }

    public async Task<(bool Ok, string? Error, bool BothReady)> DeployFleetAsync(string matchId, string userId, List<ShipInput> ships)
    {
        if (!_byId.TryGetValue(matchId, out var match)) return (false, "ERR_MATCH_NOT_FOUND", false);
        await match.Gate.WaitAsync();
        try
        {
            if (!match.HasParticipant(userId)) return (false, "ERR_FORBIDDEN_MATCH", false);
            if (ships.Count != 5) return (false, "ERR_INVALID_PLACEMENT", false);
            var lengths = ships.Select(s => s.Length).OrderByDescending(x => x).ToArray();
            if (!lengths.SequenceEqual(CanonicalLengths)) return (false, "ERR_INVALID_PLACEMENT", false);

            var occupied = new HashSet<string>();
            var parsed = new List<ShipState>();
            foreach (var s in ships)
            {
                var cells = new List<string>();
                for (int i = 0; i < s.Length; i++)
                {
                    int r = s.Orientation == "V" ? s.Row + i : s.Row;
                    int c = s.Orientation == "H" ? s.Col + i : s.Col;
                    if (r < 0 || r > 9 || c < 0 || c > 9) return (false, "ERR_INVALID_PLACEMENT", false);
                    var coord = $"{(char)('A' + r)}{c + 1}";
                    if (!occupied.Add(coord)) return (false, "ERR_INVALID_PLACEMENT", false);
                    cells.Add(coord);
                }
                parsed.Add(new ShipState(s.ShipId, s.Name, cells, new HashSet<string>()));
            }
            match.Fleets[userId] = parsed;
            var bothReady = match.GuestUserId is not null
                && match.Fleets.ContainsKey(match.HostUserId)
                && match.Fleets.ContainsKey(match.GuestUserId);
            if (bothReady)
            {
                match.Phase = "InBattle";
                match.ActiveTurnUserId = match.HostUserId;
                match.TurnSeq = 1;
            }
            return (true, null, bothReady);
        }
        finally { match.Gate.Release(); }
    }

    public async Task<(bool Ok, string? Error, bool IsReplay, object? ResultPayload, MatchAggregate? Match)> FireShotAsync(string userId, ShotCommand cmd)
    {
        if (!_byId.TryGetValue(cmd.MatchId, out var match)) return (false, "ERR_FORBIDDEN_MATCH", false, null, null);
        await match.Gate.WaitAsync();
        try
        {
            if (!match.HasParticipant(userId)) return (false, "ERR_FORBIDDEN_MATCH", false, null, match);

            // Idempotency check BEFORE turn/cell validation so network retries return exact cached result!
            if (match.IdempotencyCache.TryGetValue(cmd.ClientActionId, out var cached))
            {
                return (true, null, true, cached, match);
            }

            if (match.Phase != "InBattle") return (false, "ERR_MATCH_NOT_IN_BATTLE", false, null, match);
            if (match.ActiveTurnUserId != userId) return (false, "ERR_NOT_YOUR_TURN", false, null, match);
            if (cmd.Row < 0 || cmd.Row > 9 || cmd.Col < 0 || cmd.Col > 9) return (false, "ERR_INVALID_COORDINATE", false, null, match);

            var coord = $"{(char)('A' + cmd.Row)}{cmd.Col + 1}";
            if (!match.FiredCellsByAttacker[userId].Add(coord)) return (false, "ERR_CELL_ALREADY_FIRED", false, null, match);

            var defenderId = match.OpponentOf(userId)!;
            var defenderFleet = match.Fleets[defenderId];
            ShipState? hitShip = null;
            foreach (var ship in defenderFleet)
            {
                if (ship.Cells.Contains(coord))
                {
                    ship.HitCells.Add(coord);
                    hitShip = ship;
                    break;
                }
            }

            string outcome = hitShip is null ? "Miss" : (hitShip.IsSunk ? "Sunk" : "Hit");
            object? sunkReveal = hitShip is not null && hitShip.IsSunk
                ? new { shipId = hitShip.ShipId, name = hitShip.Name, cells = hitShip.Cells }
                : null;

            var allSunk = defenderFleet.All(s => s.IsSunk);
            match.TurnSeq++;
            if (allSunk)
            {
                match.Phase = "Finished";
                match.WinnerUserId = userId;
            }
            else
            {
                match.ActiveTurnUserId = defenderId;
            }

            var payload = new
            {
                matchId = match.MatchId,
                clientActionId = cmd.ClientActionId,
                attackerUserId = userId,
                coordinate = coord,
                row = cmd.Row,
                col = cmd.Col,
                outcome,
                sunkShipReveal = sunkReveal,
                turnSeq = match.TurnSeq,
                nextTurnUserId = match.ActiveTurnUserId,
                phase = match.Phase,
                winnerUserId = match.WinnerUserId,
                serverTimestampUtc = DateTimeOffset.UtcNow
            };

            match.ShotsByAttacker[userId].Add(payload);
            match.IdempotencyCache[cmd.ClientActionId] = payload;
            return (true, null, false, payload, match);
        }
        finally { match.Gate.Release(); }
    }

    // STRICT FOG-OF-WAR SANITIZED PROJECTION — unhit enemy ship coordinates NEVER enter this object!
    public object BuildSanitizedSnapshot(MatchAggregate match, string viewerUserId)
    {
        var opponentId = match.OpponentOf(viewerUserId);
        var ownShips = match.Fleets.TryGetValue(viewerUserId, out var mine)
            ? mine.Select(s => new { s.ShipId, s.Name, s.Cells, hitCells = s.HitCells.ToArray(), s.IsSunk }).ToArray()
            : Array.Empty<object>();

        var enemySunkOnly = (opponentId is not null && match.Fleets.TryGetValue(opponentId, out var enemyFleet))
            ? enemyFleet
                .Where(s => s.IsSunk || match.Phase == "Finished")
                .Select(s => new { s.ShipId, s.Name, s.Cells, s.IsSunk })
                .ToArray()
            : Array.Empty<object>();

        var enemyRemainingCount = (opponentId is not null && match.Fleets.TryGetValue(opponentId, out var ef))
            ? ef.Count(s => !s.IsSunk)
            : 5;

        return new
        {
            matchId = match.MatchId,
            roomCode = match.RoomCode,
            viewerUserId,
            phase = match.Phase,
            turnSeq = match.TurnSeq,
            activeTurnUserId = match.ActiveTurnUserId,
            isMyTurn = match.ActiveTurnUserId == viewerUserId,
            ownBoard = new { ships = ownShips },
            opponentBoard = new
            {
                firedShots = match.ShotsByAttacker.GetValueOrDefault(viewerUserId) ?? new List<object>(),
                revealedSunkShips = enemySunkOnly,
                shipsRemainingCount = enemyRemainingCount
            },
            serverTimestampUtc = DateTimeOffset.UtcNow
        };
    }

    public (MatchAggregate? Match, string? UserId, DateTimeOffset? GraceExpiresUtc) MarkDisconnected(string connectionId)
    {
        if (!_connIndex.TryRemove(connectionId, out var binding)) return (null, null, null);
        if (!_byId.TryGetValue(binding.MatchId, out var match)) return (null, null, null);
        match.Gate.Wait();
        try
        {
            if (match.ConnectionByUser.GetValueOrDefault(binding.UserId) == connectionId)
            {
                match.ConnectionByUser[binding.UserId] = null;
                var graceEnd = DateTimeOffset.UtcNow.AddSeconds(60);
                match.GraceExpiresByUser[binding.UserId] = graceEnd;
                return (match, binding.UserId, graceEnd);
            }
            return (null, null, null);
        }
        finally { match.Gate.Release(); }
    }

    public (bool Ok, string? Error, MatchAggregate? Match) ReattachConnection(string matchId, string userId, string newConnectionId)
    {
        if (!_byId.TryGetValue(matchId, out var match)) return (false, "ERR_MATCH_NOT_FOUND", null);
        match.Gate.Wait();
        try
        {
            if (!match.HasParticipant(userId)) return (false, "ERR_FORBIDDEN_MATCH", null);
            match.ConnectionByUser[userId] = newConnectionId;
            match.GraceExpiresByUser[userId] = null;
            _connIndex[newConnectionId] = (match.MatchId, userId);
            return (true, null, match);
        }
        finally { match.Gate.Release(); }
    }

    public MatchAggregate? GetById(string matchId) => _byId.TryGetValue(matchId, out var m) ? m : null;
}

sealed class MatchHub(MatchEngine engine) : Hub
{
    private CaptainAccount CurrentUser => (CaptainAccount)Context.GetHttpContext()!.Items["CaptainUser"]!;

    public async Task<object> CreateRoom()
    {
        var match = engine.CreateRoom(CurrentUser.UserId, Context.ConnectionId);
        await Groups.AddToGroupAsync(Context.ConnectionId, $"room:{match.RoomCode}");
        return new { ok = true, connectionId = Context.ConnectionId, matchId = match.MatchId, roomCode = match.RoomCode, snapshot = engine.BuildSanitizedSnapshot(match, CurrentUser.UserId) };
    }

    public async Task<object> JoinRoom(string roomCode)
    {
        var (ok, error, match) = engine.JoinRoom(roomCode, CurrentUser.UserId, Context.ConnectionId);
        if (!ok || match is null) return new { ok = false, code = error };
        await Groups.AddToGroupAsync(Context.ConnectionId, $"room:{match.RoomCode}");
        await Clients.OthersInGroup($"room:{match.RoomCode}").SendAsync("OpponentJoined", new
        {
            matchId = match.MatchId,
            opponentUserId = CurrentUser.UserId,
            opponentUsername = CurrentUser.Username,
            phase = match.Phase
        });
        return new { ok = true, connectionId = Context.ConnectionId, matchId = match.MatchId, snapshot = engine.BuildSanitizedSnapshot(match, CurrentUser.UserId) };
    }

    public async Task<object> DeployFleet(string matchId, List<ShipInput> ships)
    {
        var (ok, error, bothReady) = await engine.DeployFleetAsync(matchId, CurrentUser.UserId, ships);
        if (!ok) return new { ok = false, code = error };
        var match = engine.GetById(matchId)!;
        if (bothReady)
        {
            // Send strictly viewer-scoped fog-of-war snapshots individually (NEVER broadcast shared ship state!)
            foreach (var uid in new[] { match.HostUserId, match.GuestUserId! })
            {
                var connId = match.ConnectionByUser.GetValueOrDefault(uid);
                if (connId is not null)
                {
                    await Clients.Client(connId).SendAsync("BattleStarted", engine.BuildSanitizedSnapshot(match, uid));
                }
            }
        }
        return new { ok = true, bothReady };
    }

    public async Task<object> FireShot(ShotCommand cmd)
    {
        var (ok, error, isReplay, payload, match) = await engine.FireShotAsync(CurrentUser.UserId, cmd);
        if (!ok || match is null) return new { ok = false, code = error };
        if (!isReplay)
        {
            // ShotResolvedDto contains zero unhit ship coords; only the fired cell + optional sunk reveal.
            await Clients.Group($"room:{match.RoomCode}").SendAsync("ShotResolved", payload);
        }
        return new { ok = true, isIdempotentReplay = isReplay, result = payload };
    }

    public async Task<object> SyncMatchState(string matchId, long lastKnownTurnSeq)
    {
        var (ok, error, match) = engine.ReattachConnection(matchId, CurrentUser.UserId, Context.ConnectionId);
        if (!ok || match is null) return new { ok = false, code = error };
        // Crucial SignalR rule: groups are NOT preserved across full disconnects; re-join explicitly!
        await Groups.AddToGroupAsync(Context.ConnectionId, $"room:{match.RoomCode}");
        await Clients.OthersInGroup($"room:{match.RoomCode}").SendAsync("OpponentConnectionChanged", new
        {
            matchId = match.MatchId,
            userId = CurrentUser.UserId,
            state = "Connected",
            graceSecondsRemaining = 0,
            resumedAtUtc = DateTimeOffset.UtcNow
        });
        return new
        {
            ok = true,
            newConnectionId = Context.ConnectionId,
            missedTurnsDelta = match.TurnSeq - lastKnownTurnSeq,
            snapshot = engine.BuildSanitizedSnapshot(match, CurrentUser.UserId)
        };
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        var (match, userId, graceExpiresUtc) = engine.MarkDisconnected(Context.ConnectionId);
        if (match is not null && userId is not null)
        {
            await Clients.Group($"room:{match.RoomCode}").SendAsync("OpponentConnectionChanged", new
            {
                matchId = match.MatchId,
                userId,
                state = "Reconnecting",
                graceSecondsRemaining = 60,
                graceExpiresAtUtc = graceExpiresUtc
            });
        }
        await base.OnDisconnectedAsync(exception);
    }
}
`;

// Minimal RFC 6455 SignalR JSON Hub Protocol Client using Node 24's built-in WebSocket
class SignalRTestClient {
  constructor(url) {
    this.url = url;
    this.ws = null;
    this.invId = 0;
    this.pending = new Map();
    this.events = [];
    this.rawFrames = [];
    this.waiters = [];
  }

  async connect() {
    this.ws = new WebSocket(this.url);
    await new Promise((res, rej) => {
      this.ws.addEventListener('open', res, { once: true });
      this.ws.addEventListener('error', rej, { once: true });
    });

    const handshakeDone = new Promise((res, rej) => {
      const onFirst = (ev) => {
        const chunks = String(ev.data).split(RS).filter(Boolean);
        const hs = JSON.parse(chunks[0]);
        if (hs.error) rej(new Error(hs.error));
        else res();
      };
      this.ws.addEventListener('message', onFirst, { once: true });
    });
    this.ws.send(JSON.stringify({ protocol: 'json', version: 1 }) + RS);
    await handshakeDone;

    this.ws.addEventListener('message', (ev) => {
      const raw = String(ev.data);
      for (const chunk of raw.split(RS).filter(Boolean)) {
        this.rawFrames.push(chunk);
        const msg = JSON.parse(chunk);
        if (msg.type === 3 && msg.invocationId) {
          const p = this.pending.get(msg.invocationId);
          if (p) {
            this.pending.delete(msg.invocationId);
            if (msg.error) p.reject(new Error(msg.error));
            else p.resolve({ result: msg.result, rttMs: Number((performance.now() - p.t0).toFixed(2)) });
          }
        } else if (msg.type === 1 && msg.target) {
          const evt = { target: msg.target, args: msg.arguments, receivedAt: performance.now(), raw: chunk };
          this.events.push(evt);
          for (let i = this.waiters.length - 1; i >= 0; i--) {
            if (this.waiters[i].pred(evt)) {
              const w = this.waiters.splice(i, 1)[0];
              w.resolve(evt);
            }
          }
        }
      }
    });
  }

  invoke(target, ...args) {
    const invocationId = String(++this.invId);
    const t0 = performance.now();
    const promise = new Promise((resolve, reject) => {
      this.pending.set(invocationId, { resolve, reject, t0 });
      setTimeout(() => {
        if (this.pending.has(invocationId)) {
          this.pending.delete(invocationId);
          reject(new Error(`SignalR invoke timeout: ${target}`));
        }
      }, 8000);
    });
    this.ws.send(JSON.stringify({ type: 1, invocationId, target, arguments: args }) + RS);
    return promise;
  }

  waitForEvent(target, pred = () => true, timeoutMs = 5000) {
    const existing = this.events.find((e) => e.target === target && pred(e));
    if (existing) return Promise.resolve(existing);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Timeout waiting for event ${target}`)), timeoutMs);
      this.waiters.push({
        pred: (e) => e.target === target && pred(e),
        resolve: (e) => {
          clearTimeout(timer);
          resolve(e);
        },
      });
    });
  }

  close() {
    if (this.ws && this.ws.readyState < 2) this.ws.close();
  }
}

async function fetchJson(url, opts = {}) {
  const res = await fetch(url, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json };
}

function fleetA() {
  return [
    { shipId: 'skydeck-monarch', name: 'Skydeck Monarch', row: 0, col: 0, length: 5, orientation: 'H' }, // A1..A5
    { shipId: 'suncrest-ironclad', name: 'Suncrest Ironclad', row: 2, col: 0, length: 4, orientation: 'H' }, // C1..C4
    { shipId: 'reef-runner', name: 'Reef Runner', row: 4, col: 0, length: 3, orientation: 'H' }, // E1..E3
    { shipId: 'galehound', name: 'Galehound', row: 6, col: 0, length: 3, orientation: 'H' }, // G1..G3
    { shipId: 'skipjack', name: 'Skipjack', row: 8, col: 0, length: 2, orientation: 'H' }, // I1..I2
  ];
}

function fleetB() {
  return [
    { shipId: 'skydeck-monarch', name: 'Skydeck Monarch', row: 0, col: 5, length: 5, orientation: 'H' }, // A6..A10
    { shipId: 'suncrest-ironclad', name: 'Suncrest Ironclad', row: 2, col: 6, length: 4, orientation: 'H' }, // C7..C10
    { shipId: 'reef-runner', name: 'Reef Runner', row: 5, col: 7, length: 3, orientation: 'H' }, // F8..F10
    { shipId: 'galehound', name: 'Galehound', row: 7, col: 7, length: 3, orientation: 'H' }, // H8..H10
    { shipId: 'skipjack', name: 'Skipjack', row: 9, col: 8, length: 2, orientation: 'H' }, // J9..J10
  ];
}

const FLEET_B_CELLS = [
  'A6', 'A7', 'A8', 'A9', 'A10',
  'C7', 'C8', 'C9', 'C10',
  'F8', 'F9', 'F10',
  'H8', 'H9', 'H10',
  'J9', 'J10',
];

async function waitForHealth(baseUrl) {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${baseUrl}/api/health`);
      if (r.ok) return await r.json();
    } catch {
      // server still starting
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Timed out waiting for .NET 10 Kestrel server');
}

async function run() {
  const workDir = mkdtempSync(join(tmpdir(), 'broadside-r06-dotnet10-'));
  let proc = null;
  try {
    writeFileSync(join(workDir, 'ProbeServer.csproj'), CSPROJ);
    writeFileSync(join(workDir, 'Program.cs'), PROGRAM_CS);

    console.log(`[1/7] Building real .NET 10 ASP.NET Core SignalR probe in ${workDir}...`);
    const tBuild = performance.now();
    try {
      execFileSync('dotnet', ['build', '-c', 'Release', '--nologo', '-v', 'm'], {
        cwd: workDir,
        encoding: 'utf8',
        stdio: 'pipe',
        env: { ...process.env, DOTNET_CLI_HOME: workDir, NUGET_PACKAGES: join(workDir, 'nuget'), DOTNET_SKIP_FIRST_TIME_EXPERIENCE: '1' },
      });
    } catch (buildErr) {
      console.error('DOTNET BUILD STDOUT:\n', buildErr.stdout?.toString());
      console.error('DOTNET BUILD STDERR:\n', buildErr.stderr?.toString());
      throw buildErr;
    }
    const buildMs = Number((performance.now() - tBuild).toFixed(1));
    console.log(`      Built cleanly in ${buildMs}ms.`);

    const port = 51960 + Math.floor(Math.random() * 200);
    const baseUrl = `http://127.0.0.1:${port}`;
    const wsBase = `ws://127.0.0.1:${port}`;

    proc = spawn('dotnet', ['run', '--no-build', '-c', 'Release', '--urls', baseUrl], {
      cwd: workDir,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, DOTNET_CLI_HOME: workDir, NUGET_PACKAGES: join(workDir, 'nuget') },
    });
    proc.stderr.on('data', (d) => process.stderr.write(`[kestrel-err] ${d}`));

    const health = await waitForHealth(baseUrl);
    console.log(`[2/7] Server healthy on ${baseUrl} (.NET ${health.dotnet}). Running PBKDF2-HMAC-SHA512 benchmark...`);
    const benchResp = await fetchJson(`${baseUrl}/api/bench/password-hash`);

    console.log(`[3/7] Testing real registration, login, and single-use WS ticket (+ replay attack rejection)...`);
    const regA = await fetchJson(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      body: JSON.stringify({ username: 'CaptainCoral', password: 'CoralPassword!99', avatarId: 'captain-coral' }),
    });
    const regB = await fetchJson(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      body: JSON.stringify({ username: 'SkipperFinn', password: 'FinnPassword!88', avatarId: 'skipper-finn' }),
    });
    const badLogin = await fetchJson(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ username: 'CaptainCoral', password: 'WrongPassword!00' }),
    });
    const goodLoginA = await fetchJson(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ username: 'CaptainCoral', password: 'CoralPassword!99' }),
    });

    const ticketA = await fetchJson(`${baseUrl}/api/auth/ws-ticket`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${goodLoginA.json.sessionToken}` },
    });
    const ticketB = await fetchJson(`${baseUrl}/api/auth/ws-ticket`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${regB.json.sessionToken}` },
    });

    // Connect both clients over real SignalR WebSockets
    const clientA = new SignalRTestClient(`${wsBase}/hubs/match?wsTicket=${ticketA.json.ticket}`);
    const clientB = new SignalRTestClient(`${wsBase}/hubs/match?wsTicket=${ticketB.json.ticket}`);
    await clientA.connect();
    await clientB.connect();

    // Replay attack test: attempting to reuse ticketA must fail HTTP 401!
    const replayAttempt = await fetch(`${baseUrl}/hubs/match?wsTicket=${ticketA.json.ticket}`);
    const wsTicketReplayRejected = replayAttempt.status === 401;

    console.log(`[4/7] Creating 6-char Harbor Room, joining, testing anti-cheat placement & fog-of-war...`);
    const created = await clientA.invoke('CreateRoom');
    const roomCode = created.result.roomCode;
    const matchId = created.result.matchId;
    const roomCodeValidAlphabet = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/.test(roomCode);

    const joined = await clientB.invoke('JoinRoom', roomCode);
    await clientA.waitForEvent('OpponentJoined');

    // Anti-cheat: invalid overlapping/OOB placement must reject cleanly
    const badOverlap = fleetA();
    badOverlap[1].row = 0; // overlaps A1..A4
    const badOverlapRes = await clientA.invoke('DeployFleet', matchId, badOverlap);
    const badOob = fleetA();
    badOob[0].col = 8; // A9..A13 out of bounds
    const badOobRes = await clientA.invoke('DeployFleet', matchId, badOob);

    // Valid deployments
    await clientA.invoke('DeployFleet', matchId, fleetA());
    await clientB.invoke('DeployFleet', matchId, fleetB());
    const startEvtA = await clientA.waitForEvent('BattleStarted');
    await clientB.waitForEvent('BattleStarted');

    // Wire-byte Fog-of-War Audit BEFORE any shots: check ALL raw frames received by clientA
    const framesBeforeShots = clientA.rawFrames.join('\n');
    const leakedBeforeShots = FLEET_B_CELLS.filter((c) => new RegExp(`"${c}"`).test(framesBeforeShots));

    console.log(`[5/7] Executing 10x concurrent idempotent FireShot race + anti-cheat move rejections...`);
    // Fire 10 simultaneous identical requests to J9 (hit on Skipjack!)
    const idempActionId = randomUUID();
    const raceResults = await Promise.all(
      Array.from({ length: 10 }, () =>
        clientA.invoke('FireShot', { matchId, clientActionId: idempActionId, expectedTurnSeq: 1, row: 9, col: 8 })
      )
    );
    const nonReplays = raceResults.filter((r) => r.result.ok && !r.result.isIdempotentReplay).length;
    const replays = raceResults.filter((r) => r.result.ok && r.result.isIdempotentReplay).length;
    const distinctTurnSeqs = [...new Set(raceResults.map((r) => r.result.result.turnSeq))];

    // Anti-cheat tests
    const outOfTurnRes = await clientA.invoke('FireShot', { matchId, clientActionId: randomUUID(), expectedTurnSeq: 2, row: 0, col: 0 });
    const oobShotRes = await clientB.invoke('FireShot', { matchId, clientActionId: randomUUID(), expectedTurnSeq: 2, row: 10, col: 10 });
    const forgedMatchRes = await clientB.invoke('FireShot', { matchId: 'm_forged123456', clientActionId: randomUUID(), expectedTurnSeq: 2, row: 0, col: 0 });

    // Valid return shot by B (miss at D5 -> row 3, col 4), then A tries duplicate cell J9 with NEW clientActionId
    const shotB1 = await clientB.invoke('FireShot', { matchId, clientActionId: randomUUID(), expectedTurnSeq: 2, row: 3, col: 4 });
    const dupCellRes = await clientA.invoke('FireShot', { matchId, clientActionId: randomUUID(), expectedTurnSeq: 3, row: 9, col: 8 });

    // A finishes sinking Skipjack at J10 (row 9, col 9) -> verify ONLY J9/J10 revealed, remaining 15 hidden!
    const sinkShotA = await clientA.invoke('FireShot', { matchId, clientActionId: randomUUID(), expectedTurnSeq: 3, row: 9, col: 9 });
    const framesAfterSink = clientA.rawFrames.join('\n');
    const unhitRemainingCellsB = FLEET_B_CELLS.filter((c) => c !== 'J9' && c !== 'J10');
    const leakedAfterSink = unhitRemainingCellsB.filter((c) => new RegExp(`"${c}"`).test(framesAfterSink));

    console.log(`[6/7] Measuring live SignalR WebSocket RTT across 20 alternating valid shots...`);
    const rtts = [];
    // B fires row 1 col 0..9, A fires row 1 col 0..9 (all open water misses, safe alternating turn pace)
    for (let c = 0; c < 10; c++) {
      const rB = await clientB.invoke('FireShot', { matchId, clientActionId: randomUUID(), expectedTurnSeq: 0, row: 1, col: c });
      rtts.push(rB.rttMs);
      const rA = await clientA.invoke('FireShot', { matchId, clientActionId: randomUUID(), expectedTurnSeq: 0, row: 3, col: c });
      rtts.push(rA.rttMs);
    }
    rtts.sort((a, b) => a - b);
    const p50 = rtts[Math.floor(rtts.length * 0.5)];
    const p95 = rtts[Math.floor(rtts.length * 0.95)];
    const maxRtt = rtts[rtts.length - 1];
    const meanRtt = Number((rtts.reduce((a, b) => a + b, 0) / rtts.length).toFixed(2));

    console.log(`[7/7] Testing abrupt disconnect -> 60s grace countdown -> reconnect -> SyncMatchState hydration...`);
    const oldConnIdB = joined.result.connectionId;
    const tDisconnect = performance.now();
    clientB.close();
    const discEvt = await clientA.waitForEvent('OpponentConnectionChanged', (e) => e.args?.[0]?.state === 'Reconnecting');
    const disconnectDetectMs = Number((performance.now() - tDisconnect).toFixed(2));

    // Reconnect B with brand-new single-use ticket & brand-new WebSocket connection
    const tReconnect = performance.now();
    const ticketB2 = await fetchJson(`${baseUrl}/api/auth/ws-ticket`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${regB.json.sessionToken}` },
    });
    const clientB2 = new SignalRTestClient(`${wsBase}/hubs/match?wsTicket=${ticketB2.json.ticket}`);
    await clientB2.connect();
    const syncRes = await clientB2.invoke('SyncMatchState', matchId, 10);
    const reconnectHydrateMs = Number((performance.now() - tReconnect).toFixed(2));
    const reconnEvt = await clientA.waitForEvent('OpponentConnectionChanged', (e) => e.args?.[0]?.state === 'Connected');

    // Verify reconnected B still gets live group broadcasts after group re-attachment!
    const postReconnShotB = await clientB2.invoke('FireShot', { matchId, clientActionId: randomUUID(), expectedTurnSeq: 0, row: 9, col: 0 });
    const postReconnEvtA = await clientA.waitForEvent('ShotResolved', (e) => e.args?.[0]?.coordinate === 'J1');

    // Verify hydrated snapshot for B has zero unhit Captain A coordinates leaked
    const fleetACells = ['A1', 'A2', 'A3', 'A4', 'A5', 'C1', 'C2', 'C3', 'C4', 'E1', 'E2', 'E3', 'G1', 'G2', 'G3', 'I1', 'I2'];
    const syncJsonStr = JSON.stringify(syncRes.result.snapshot);
    const leakedToBOnSync = fleetACells.filter((c) => new RegExp(`"${c}"`).test(syncJsonStr));

    clientA.close();
    clientB2.close();

    const telemetry = {
      generatedAt: new Date().toISOString(),
      dotnetVersion: health.dotnet,
      probeBuildMs: buildMs,
      passwordHashBenchmark: benchResp.json.results,
      authSecurityChecks: {
        registerPassed: regA.status === 200 && regB.status === 200,
        badPasswordRejected401: badLogin.status === 401,
        validLoginPassed200: goodLoginA.status === 200,
        wsTicketTtlSeconds: ticketA.json.ttlSeconds,
        wsTicketSingleUseReplayRejected401: wsTicketReplayRejected,
      },
      roomAndPlacementChecks: {
        sampleRoomCode: roomCode,
        roomCodeValid31CharAlphabet: roomCodeValidAlphabet,
        overlapPlacementRejectedCode: badOverlapRes.result.code,
        outOfBoundsPlacementRejectedCode: badOobRes.result.code,
      },
      fogOfWarWireAudit: {
        enemyFleetTotalCells: FLEET_B_CELLS.length,
        leakedBeforeShotsCount: leakedBeforeShots.length,
        sunkShipRevealOutcome: sinkShotA.result.result.outcome,
        sunkShipRevealedCells: sinkShotA.result.result.sunkShipReveal?.cells,
        unhitRemainingCellsChecked: unhitRemainingCellsB.length,
        leakedAfterSinkCount: leakedAfterSink.length,
        leakedOnReconnectSyncCount: leakedToBOnSync.length,
        zeroLeakGuaranteePassed:
          leakedBeforeShots.length === 0 && leakedAfterSink.length === 0 && leakedToBOnSync.length === 0,
      },
      idempotencyConcurrencyStress: {
        concurrentDuplicateRequests: 10,
        authoritativeMutationsExecuted: nonReplays,
        idempotentReplaysReturned: replays,
        distinctTurnSeqs,
        exactSingleMutationPassed: nonReplays === 1 && replays === 9 && distinctTurnSeqs.length === 1,
      },
      antiCheatRejections: {
        outOfTurnCode: outOfTurnRes.result.code,
        outOfBoundsCode: oobShotRes.result.code,
        forgedMatchIdCode: forgedMatchRes.result.code,
        duplicateCellNewActionIdCode: dupCellRes.result.code,
        allRejectedDeterministically:
          outOfTurnRes.result.code === 'ERR_NOT_YOUR_TURN' &&
          oobShotRes.result.code === 'ERR_INVALID_COORDINATE' &&
          forgedMatchRes.result.code === 'ERR_FORBIDDEN_MATCH' &&
          dupCellRes.result.code === 'ERR_CELL_ALREADY_FIRED',
      },
      signalRLatencyMs: {
        samples: rtts.length,
        min: rtts[0],
        p50,
        mean: meanRtt,
        p95,
        max: maxRtt,
        arcBudgetMs: 460,
        headroomVsArcMs: Number((460 - p95).toFixed(2)),
      },
      disconnectReconnectResync: {
        oldConnectionId: oldConnIdB,
        newConnectionId: syncRes.result.newConnectionId,
        connectionIdChanged: oldConnIdB !== syncRes.result.newConnectionId,
        disconnectNotifyMs: disconnectDetectMs,
        graceSecondsBroadcast: discEvt.args[0].graceSecondsRemaining,
        reconnectAndHydrateMs: reconnectHydrateMs,
        hydratedTurnSeq: syncRes.result.snapshot.turnSeq,
        missedTurnsDeltaReported: syncRes.result.missedTurnsDelta,
        opponentReconnectedEventReceived: reconnEvt.args[0].state === 'Connected',
        postReconnectGroupBroadcastVerified: postReconnShotB.result.ok && postReconnEvtA.args[0].coordinate === 'J1',
      },
    };

    writeFileSync(join(OUT_DIR, 'dotnet10-signalr-telemetry.json'), JSON.stringify(telemetry, null, 2) + '\n');
    console.log('\n=== REAL .NET 10 + SIGNALR EMPIRICAL PROBE SUMMARY ===');
    console.log(JSON.stringify(telemetry, null, 2));

    const allPassed =
      telemetry.authSecurityChecks.wsTicketSingleUseReplayRejected401 &&
      telemetry.fogOfWarWireAudit.zeroLeakGuaranteePassed &&
      telemetry.idempotencyConcurrencyStress.exactSingleMutationPassed &&
      telemetry.antiCheatRejections.allRejectedDeterministically &&
      telemetry.disconnectReconnectResync.postReconnectGroupBroadcastVerified;

    if (!allPassed) {
      throw new Error('One or more .NET 10 SignalR contract assertions failed!');
    }
  } finally {
    if (proc) proc.kill('SIGTERM');
    rmSync(workDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
