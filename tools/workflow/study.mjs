// Real UTC timestamps survive workflow handoffs. Long gaps cannot stand in for experiments.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

function check(valid, message) {
  if (!valid) throw new Error(message);
}

function key(value) {
  check(typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(value), 'Use a lowercase edition and study slug.');
  return value;
}

function target(value) {
  const n = Number(value);
  check(Number.isInteger(n) && n >= 1 && n <= 22, 'Target must be 1–22 minutes.');
  return n;
}

export function minutes({ events }) {
  let total = 0;
  let previous;
  for (const { at, resumed } of events) {
    const current = Date.parse(at);
    check(
      Number.isFinite(current) && current <= Date.now() && (previous === undefined || current >= previous),
      'Invalid or reversed timestamp.'
    );
    if (previous !== undefined && !resumed) total += Math.min(7 * 60000, current - previous);
    previous = current;
  }
  return total / 60000;
}

export function verify(log, report, evidence, required) {
  check(target(log.target) === target(required), 'Study target mismatch.');
  check(minutes(log) >= required, 'Research minutes below target. Continue the experiment and record findings.');
  check(
    new Set(log.events.map((e) => e.note.trim()).filter((n) => n.length >= 10)).size >= 3,
    'Record at least three distinct observations.'
  );
  const urls = report.match(/https?:\/\/[^\s<>()\]]+/g) ?? [];
  check(new Set(urls.map((x) => x.replace(/[.,]+$/, ''))).size >= 3, 'Include three distinct linked sources.');
  check(
    evidence.some((s) => /\.(?:png|webp|jpeg|jpg|csv|webm|mp4|wav|svg|html|mjs|js|ts|py|glb|gltf|glsl|wgsl)$/i.test(s)),
    'Add comparison evidence or an executable probe.'
  );
}

function study(edition, slug) {
  const dir = join('docs', 'research', key(edition), key(slug));
  const file = join(dir, 'log.json');
  const log = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  if (log) check(log.edition === edition && log.slug === slug, 'Mismatched study identity.');
  function validate(candidate, requested) {
    const report = join(dir, 'report.md');
    const files = readdirSync(dir, { withFileTypes: true })
      .filter((f) => f.isFile() && statSync(join(dir, f.name)).size > 0)
      .map((f) => f.name);
    verify(candidate, existsSync(report) ? readFileSync(report, 'utf8') : '', files, requested);
  }
  function save(value) {
    minutes(value); // Validate before overwriting a receipt on a machine with a different clock.
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
  }
  return { dir, log, validate, save };
}

function main([command, edition, slug, ...args]) {
  if (command === 'audit') {
    const required = target(slug);
    check(args.length > 0 && new Set(args).size === args.length, 'List distinct study slugs to audit.');
    let total = 0;
    for (const name of args) {
      const { log, validate } = study(edition, name);
      check(log?.finished && log.events.at(-1)?.at === log.finished, 'Unfinished study ' + name);
      validate(log, required);
      total += minutes(log);
      console.log(name, minutes(log).toFixed(2), 'minutes');
    }
    console.log('Validated', args.length, 'studies and', total.toFixed(2), 'documented study minutes.');
    return;
  }
  const { dir, log, validate, save } = study(edition, slug);
  const at = new Date().toISOString();
  const value = log ?? { edition, slug, events: [] };
  if (command === 'begin') {
    const requested = target(args[0]);
    check(!log || log.target === requested, 'Existing target differs. Use a new edition.');
    if (!log) {
      value.target = requested;
      value.events.push({ at, note: 'Begin' });
      save(value);
    } else if (!log.finished) {
      value.events.push({ at, note: 'Resume', resumed: true });
      save(value);
    }
  } else {
    check(log, 'Begin this study first.');
    if (command === 'note') {
      check(!log.finished, 'Study already complete. Use a new edition for a new experiment.');
      const note = args.join(' ').trim();
      check(note.length >= 10 && !log.events.some((e) => e.note === note), 'Add a specific new observation.');
      value.events.push({ at, note });
      save(value);
    } else if (command === 'finish') {
      if (!log.finished) {
        value.events.push({ at, note: 'End' });
        value.finished = at;
      }
      validate(value, value.target);
      save(value);
    } else {
      check(command === 'status', 'Use begin, note, status, finish or audit.');
    }
  }
  console.log(
    dir,
    value.finished ? 'complete' : 'open',
    minutes(value).toFixed(2),
    '/',
    value.target,
    'minutes logged through',
    value.events.at(-1).at
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
