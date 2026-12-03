#!/usr/bin/env node
// pnpm versions:check
// Fails when the stack falls behind:
//   - any dependency a MAJOR version behind latest stable (unless documented in versions-policy.json and not past reviewBy)
//   - Node.js not on the current Active LTS, or within N days of end-of-life
// Minor/patch lag is reported as a warning (Renovate handles those weekly).
// Usage: node scripts/versions-check.mjs [path/to/package.json ...]
import { execFile } from 'node:child_process';
import { readFileSync, existsSync, readdirSync, statSync, appendFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const root = process.cwd();
const policy = existsSync(join(root, 'versions-policy.json'))
  ? JSON.parse(readFileSync(join(root, 'versions-policy.json'), 'utf8'))
  : { blockedMajors: {}, node: { eolWarningDays: 90, requireActiveLts: true } };
const today = new Date();

function findPackageJsons(dir, depth = 0, out = []) {
  if (depth > 3) return out;
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const p = join(dir, name);
    if (name === 'package.json') out.push(p);
    else if (statSync(p).isDirectory()) findPackageJsons(p, depth + 1, out);
  }
  return out;
}

const parse = (v) => (v.match(/(\d+)\.(\d+)\.(\d+)/) ?? []).slice(1).map(Number);
const isPrerelease = (v) => /-/.test(v);

async function latestOf(pkg) {
  const { stdout } = await run('npm', ['view', pkg, 'dist-tags.latest'], { timeout: 60_000 });
  return stdout.trim();
}

async function pool(items, limit, fn) {
  const results = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (i < items.length) {
        const idx = i++;
        results[idx] = await fn(items[idx]);
      }
    }),
  );
  return results;
}

const files = process.argv.slice(2).length ? process.argv.slice(2) : findPackageJsons(root);
const deps = new Map(); // name -> { range, files[] }
for (const f of files) {
  const pj = JSON.parse(readFileSync(f, 'utf8'));
  for (const [name, range] of Object.entries({ ...pj.dependencies, ...pj.devDependencies })) {
    if (/^(workspace|file|link|catalog):/.test(range)) continue;
    const e = deps.get(name) ?? { range, files: [] };
    e.files.push(f.replace(root + '/', ''));
    deps.set(name, e);
  }
}

const rows = await pool([...deps.entries()], 8, async ([name, { range, files }]) => {
  try {
    const latest = await latestOf(name);
    const [cM, cm, cp] = parse(range);
    const [lM, lm, lp] = parse(latest);
    let status = 'current';
    if (lM > cM) status = 'major';
    else if (lm > cm) status = 'minor';
    else if (lp > cp) status = 'patch';
    const block = policy.blockedMajors?.[name];
    let note = '';
    if (status === 'major' && block && cM === block.allowedMajor) {
      const expired = new Date(block.reviewBy) < today;
      status = expired ? 'major' : 'blocked';
      note = `${block.reason} (review by ${block.reviewBy}${expired ? ', EXPIRED' : ''})`;
    }
    if (!policy.allowPrerelease && isPrerelease(range.replace(/^[\^~]/, ''))) {
      status = 'prerelease';
      note = 'pre-release in use';
    }
    return { name, range, latest, status, note, files };
  } catch (e) {
    return { name, range, latest: '?', status: 'error', note: String(e.message).split('\n')[0], files };
  }
});

// Node.js LTS check (schedule published by the Node.js release team)
const nodeIssues = [];
const nvmrc = existsSync(join(root, '.nvmrc')) ? readFileSync(join(root, '.nvmrc'), 'utf8').trim() : null;
const rootPkg = existsSync(join(root, 'package.json'))
  ? JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  : {};
const nodeSpec = nvmrc ?? rootPkg.engines?.node ?? process.versions.node;
const nodeMajor = parse(`${nodeSpec}.0.0`.replace(/[^\d.]/g, ''))[0];
let nodeLine = `Node ${nodeMajor}`;
try {
  const res = await fetch('https://raw.githubusercontent.com/nodejs/Release/main/schedule.json');
  const schedule = await res.json();
  const lines = Object.entries(schedule)
    .map(([k, v]) => ({ major: Number(k.slice(1)), ...v }))
    .filter((l) => l.lts && new Date(l.lts) <= today && new Date(l.end) > today);
  const activeLts = lines
    .filter((l) => !l.maintenance || new Date(l.maintenance) > today)
    .sort((a, b) => b.major - a.major)[0];
  const mine = schedule[`v${nodeMajor}`];
  if (mine) {
    const daysLeft = Math.round((new Date(mine.end) - today) / 86_400_000);
    nodeLine += ` (${mine.codename ?? 'no codename'}, end-of-life ${mine.end}, ${daysLeft} days left)`;
    if (daysLeft <= (policy.node?.eolWarningDays ?? 90))
      nodeIssues.push(`Node ${nodeMajor} reaches end-of-life in ${daysLeft} days`);
  }
  if (activeLts) {
    nodeLine += `; current Active LTS: Node ${activeLts.major} (${activeLts.codename})`;
    if (policy.node?.requireActiveLts && nodeMajor !== activeLts.major)
      nodeIssues.push(`Node ${nodeMajor} is not the Active LTS (Node ${activeLts.major})`);
  }
} catch (e) {
  nodeLine += ' (could not fetch the Node.js release schedule)';
}

// Report
const order = { major: 0, prerelease: 1, error: 2, blocked: 3, minor: 4, patch: 5, current: 6 };
rows.sort((a, b) => order[a.status] - order[b.status] || a.name.localeCompare(b.name));
const icon = {
  major: '❌',
  prerelease: '❌',
  error: '⚠️',
  blocked: '⏸️',
  minor: '🔸',
  patch: '🔹',
  current: '✅',
};
const lines = [
  '## Stack freshness report',
  '',
  `**Runtime:** ${nodeLine}`,
  ...nodeIssues.map((i) => `- ❌ ${i}`),
  '',
  '| | Package | In use | Latest | Note |',
  '|---|---|---|---|---|',
  ...rows
    .filter((r) => r.status !== 'current')
    .map((r) => `| ${icon[r.status]} | \`${r.name}\` | ${r.range} | ${r.latest} | ${r.note} |`),
  '',
  `✅ ${rows.filter((r) => r.status === 'current').length} of ${rows.length} packages are on the latest version.`,
];
const report = lines.join('\n');
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report + '\n');

const failures = rows.filter((r) => ['major', 'prerelease'].includes(r.status)).length + nodeIssues.length;
if (failures) {
  console.error(
    `\n${failures} freshness problem(s). Upgrade, or document an exception with a reviewBy date in versions-policy.json.`,
  );
  process.exit(1);
}
