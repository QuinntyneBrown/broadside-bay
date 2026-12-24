import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const program = fileURLToPath(new URL('study.mjs', import.meta.url));

function session(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'broadside-study-'));
  t.after(() => rmSync(cwd, { force: true, recursive: true }));
  const exec = (...args) => spawnSync(process.execPath, [program, ...args], { cwd, encoding: 'utf8' });
  return { cwd, exec };
}

test('begin, note, status and resume preserve observations and exclude interruption gaps', async (t) => {
  const { cwd, exec } = session(t);
  const { minutes } = await import('./study.mjs');

  const begin = exec('begin', 'broadside-v1', 'ocean-shaders', '15');
  assert.equal(begin.status, 0, begin.stderr);
  assert.match(begin.stdout, /docs\/research\/broadside-v1\/ocean-shaders open/);

  const note = exec(
    'note',
    'broadside-v1',
    'ocean-shaders',
    'Gerstner wave steepness reads crisply at 360px when crest foam width stays under 0.14'
  );
  assert.equal(note.status, 0, note.stderr);

  const dup = exec(
    'note',
    'broadside-v1',
    'ocean-shaders',
    'Gerstner wave steepness reads crisply at 360px when crest foam width stays under 0.14'
  );
  assert.notEqual(dup.status, 0, 'duplicate observations should be rejected');

  const status = exec('status', 'broadside-v1', 'ocean-shaders');
  assert.equal(status.status, 0, status.stderr);
  assert.match(status.stdout, /\/ 15 minutes logged/);

  const file = join(cwd, 'docs/research/broadside-v1/ocean-shaders/log.json');
  const before = JSON.parse(readFileSync(file, 'utf8'));
  assert.equal(before.edition, 'broadside-v1');
  assert.equal(before.slug, 'ocean-shaders');
  assert.equal(before.target, 15);
  assert.match(before.events[0].at, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);

  const resumedRun = exec('begin', 'broadside-v1', 'ocean-shaders', '15');
  assert.equal(resumedRun.status, 0, resumedRun.stderr);

  const saved = JSON.parse(readFileSync(file, 'utf8'));
  assert.equal(saved.events.filter((entry) => entry.note.includes('Gerstner')).length, 1);
  assert.equal(saved.events.at(-1).resumed, true, 'record the handoff boundary');
  assert.deepEqual(saved.events.slice(0, -1), before.events);
  assert.equal(minutes(saved), minutes(before));

  // Historical fixture: a 2-minute pause and a 60-minute offline interruption both earn zero.
  const resumed = structuredClone(saved);
  const times = [0, 3, 5, 9, 69, 70];
  resumed.events = times.map((m, i) => ({
    ...(i === 2 || i === 4 ? saved.events.at(-1) : { note: 'Measured ocean probe ' + i }),
    at: new Date(Date.UTC(2026, 0, 1, 0, m)).toISOString(),
  }));
  assert.equal(minutes(resumed), 8);

  assert.match(exec('finish', 'broadside-v1', 'ocean-shaders').stderr, /minutes/i);
  assert.match(exec('begin', 'broadside-v1', 'ocean-shaders', '18').stderr, /target/i);
});

test('paths and targets are confined to lowercase slugs and integer minutes 1-22', (t) => {
  const { exec } = session(t);

  assert.equal(exec('begin', 'broadside-v1', 'min-target', '1').status, 0);
  assert.equal(exec('begin', 'broadside-v1', 'max-target', '22').status, 0);

  for (const args of [
    ['begin', '../private', 'fleet', '15'],
    ['note', 'broadside-v1', '../tmp', 'Path traversal must fail'],
    ['begin', 'BroadsideV1', 'fleet', '15'],
    ['begin', 'broadside-v1', 'fleet', '0'],
    ['begin', 'broadside-v1', 'fleet', '23'],
    ['begin', 'broadside-v1', 'fleet', '15.5'],
    ['begin', 'broadside-v1', 'fleet', 'NaN'],
    ['unknown', 'broadside-v1', 'fleet'],
  ]) {
    assert.notEqual(exec(...args).status, 0, `expected failure for ${args.join(' ')}`);
  }
});

test('a complete study requires measured time capped at 7m/gap, >=3 observations, >=3 URLs and nonempty evidence', async () => {
  const { verify, minutes } = await import('./study.mjs');
  const start = Date.parse('2026-01-01T00:00:00Z');
  const log = {
    target: 15,
    events: [0, 5, 10, 15].map((m, i) => ({
      at: new Date(start + m * 60000).toISOString(),
      note: 'Naval silhouette observation number ' + i,
    })),
  };
  const report = [
    'https://threejs.org/examples/#webgpu_water',
    'https://www.seaofthieves.com/media',
    'https://poki.com/en/battleship',
  ].join('\n');

  assert.equal(minutes(log), 15);
  assert.doesNotThrow(() => verify(log, report, ['comparison.png'], 15));

  // Missing evidence, wrong target, duplicate URLs, and fewer than 3 observations all fail.
  assert.throws(() => verify(log, report, [], 15), /evidence/i);
  assert.throws(() => verify(log, report, ['log.json', 'report.md'], 15), /evidence/i);
  assert.throws(() => verify(log, report, ['probe.mjs'], 16), /target|minutes/i);
  assert.throws(() => verify(log, 'https://same.org/a '.repeat(3), ['probe.mjs'], 15), /sources/i);

  const tooFewNotes = structuredClone(log);
  tooFewNotes.events = [
    { at: new Date(start).toISOString(), note: 'Begin' },
    { at: new Date(start + 5 * 60000).toISOString(), note: 'First measured hull note' },
    { at: new Date(start + 10 * 60000).toISOString(), note: 'Second measured hull note' },
    { at: new Date(start + 15 * 60000).toISOString(), note: 'End' },
  ];
  assert.throws(() => verify(tooFewNotes, report, ['comparison.png'], 15), /observations/i);

  // Max 7-minute credit per gap: a single 20-minute jump only credits 7 minutes.
  const longGap = {
    target: 15,
    events: [
      { at: new Date(start).toISOString(), note: 'First observation at start' },
      { at: new Date(start + 20 * 60000).toISOString(), note: 'Second observation after gap' },
      { at: new Date(start + 21 * 60000).toISOString(), note: 'Third observation after one min' },
    ],
  };
  assert.equal(minutes(longGap), 8);
  assert.throws(() => verify(longGap, report, ['comparison.png'], 15), /minutes/i);

  // Reversed or future timestamps fail.
  assert.throws(() => minutes({ ...log, events: [...log.events].reverse() }), /timestamp/i);
  assert.throws(
    () =>
      minutes({
        target: 15,
        events: [{ at: new Date(Date.now() + 600000).toISOString(), note: 'Future timestamp test' }],
      }),
    /timestamp/i
  );
});

test('finish rejects empty evidence files and audit validates completed studies while rejecting missing or duplicate slugs', (t) => {
  const { cwd, exec } = session(t);

  assert.equal(exec('begin', 'broadside-v1', 'fleet-models', '15').status, 0);
  const dir = join(cwd, 'docs/research/broadside-v1/fleet-models');
  const file = join(dir, 'log.json');
  const log = JSON.parse(readFileSync(file, 'utf8'));

  // Seed historical fixture observations only in a temporary directory.
  log.events = [905, 605, 305, 5].map((seconds) => ({
    at: new Date(Date.now() - seconds * 1000).toISOString(),
    note: 'Toy-armada silhouette sample at ' + seconds,
  }));
  writeFileSync(file, JSON.stringify(log));
  writeFileSync(
    join(dir, 'report.md'),
    'https://threejs.org/docs https://www.blender.org/download https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API'
  );

  // An empty (0-byte) evidence file must be rejected.
  writeFileSync(join(dir, 'empty-shot.png'), '');
  assert.notEqual(exec('finish', 'broadside-v1', 'fleet-models').status, 0);

  // Replacing with a nonempty evidence file allows finish and audit to pass.
  writeFileSync(join(dir, 'frame-budget.csv'), 'ship,triangles\nSkydeckMonarch,2400\nSkipjack,900\n');
  const finished = exec('finish', 'broadside-v1', 'fleet-models');
  assert.equal(finished.status, 0, finished.stderr);
  assert.match(finished.stdout, /complete/);

  const completed = readFileSync(file, 'utf8');
  assert.equal(exec('begin', 'broadside-v1', 'fleet-models', '15').status, 0);
  assert.equal(readFileSync(file, 'utf8'), completed, 'finished studies are immutable on resume');
  assert.notEqual(
    exec('note', 'broadside-v1', 'fleet-models', 'Late note after completion should fail').status,
    0
  );

  // Add a second completed study to verify multi-slug audit.
  assert.equal(exec('begin', 'broadside-v1', 'lobby-ux', '15').status, 0);
  const dir2 = join(cwd, 'docs/research/broadside-v1/lobby-ux');
  const file2 = join(dir2, 'log.json');
  const log2 = JSON.parse(readFileSync(file2, 'utf8'));
  log2.events = [905, 605, 305, 5].map((seconds) => ({
    at: new Date(Date.now() - seconds * 1000).toISOString(),
    note: 'Lobby flow observation at ' + seconds,
  }));
  writeFileSync(file2, JSON.stringify(log2));
  writeFileSync(
    join(dir2, 'report.md'),
    'https://angular.dev/guide/signals https://playwright.dev/docs/pom https://www.w3.org/TR/WCAG22/'
  );
  writeFileSync(join(dir2, 'lobby-comparison.svg'), '<svg xmlns="http://www.w3.org/2000/svg"></svg>');
  assert.equal(exec('finish', 'broadside-v1', 'lobby-ux').status, 0);

  const auditTwo = exec('audit', 'broadside-v1', '15', 'fleet-models', 'lobby-ux');
  assert.equal(auditTwo.status, 0, auditTwo.stderr);
  assert.match(auditTwo.stdout, /Validated 2 studies/);

  assert.notEqual(exec('audit', 'broadside-v1', '15', 'fleet-models', 'fleet-models').status, 0);
  assert.notEqual(exec('audit', 'broadside-v1', '15', 'fleet-models', 'missing-slug').status, 0);
  assert.notEqual(exec('audit', 'broadside-v1', '20', 'fleet-models').status, 0);
});
