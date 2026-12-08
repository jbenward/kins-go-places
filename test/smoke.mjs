// Offline smoke test: runs main.js against test/fake-kin.mjs. Usage: node test/smoke.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'kin-smoke-'));
mkdirSync(join(root, 'files', 'shared', 'kin-people'), { recursive: true });
writeFileSync(join(root, 'files', 'shared', 'kin-people', 'kin_ava.json'), JSON.stringify({ people: [{ name: 'Maya', relation: 'sister' }] }));
const base = { ...process.env, FAKE_ROOT: root, KIN_BIN: join(here, 'fake-kin.mjs') };
const calls = () => readFileSync(join(root, 'calls.log'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const run = (input, chat = 60) => { execFileSync('node', [join(here, '..', 'main.js')], { input: JSON.stringify(input), env: { ...base, FAKE_CHAT: String(chat) } }); return calls().pop(); };
const places = () => JSON.parse(readFileSync(join(root, 'files', 'places', 'kin_ava.json'), 'utf8'));
let failures = 0;
const check = (name, ok) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`); if (!ok) failures++; };

run({ trigger: 'action', action: 'setup_places', input: { kin_id: 'kin_ava' } });
check('setup saves 5 + 5', places().haunts.length === 5 && places().someday.length === 5);
check('prompt offers Other Life people', calls().some((c) => c[0] === 'ask' && c[1].includes('Maya (sister)')));
check('"alone" is stored as no companion', places().haunts.find((p) => p.name === 'Ash Street Books').with === '');
let end = run({ trigger: 'schedule', cron: '23 19 * * 0' }, 20);
check('gate skips a quiet week', /skipped/.test(end[1]));
end = run({ trigger: 'schedule', cron: '23 19 * * 0' }, 60);
check('busy week logs changes', /\d+ changes?/.test(end[1]));
const kyoto = places().someday.find((p) => p.name === 'Kyoto');
run({ trigger: 'action', action: 'been_there', input: { kin_id: 'kin_ava', place_id: kyoto.id } });
check('been there moves Kyoto off Someday', !places().someday.some((p) => p.name === 'Kyoto') && places().been[0].name === 'Kyoto');
end = run({ trigger: 'action', action: 'my_places', input: { which: 'all' }, kin: 'kin_ava' });
check('my_places lists favorites', end[1].startsWith('Your favorite places'));
process.exit(failures ? 1 : 0);
