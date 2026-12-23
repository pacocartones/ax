// Fork-only proof: runs the repository's own external contribution policy on a base..head range.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const [base, head, want] = process.argv.slice(2);
const git = (...a) =>
  execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
const policy = await import(
  pathToFileURL(`${process.cwd()}/scripts/external-contribution-policy.mjs`).href
);
const names = { A: 'added', M: 'modified', D: 'removed' };
const files = git('diff', '--name-status', '--no-renames', `${base}...${head}`)
  .trim()
  .split('\n')
  .map((line) => {
    const [status, filename] = line.split('\t');
    return { filename, status: names[status] };
  });
const ledger = (ref) => JSON.parse(git('show', `${ref}:ir/axir-backlog.json`));
const result = policy.evaluateExternalContribution({
  association: 'CONTRIBUTOR',
  authorId: 1,
  authorLogin: 'someone',
  authorType: 'User',
  files,
  prNumber: 1061,
  baseLedger: ledger(git('merge-base', base, head).trim()),
  headLedger: ledger(head),
  changedLineRanges: {},
  readFile: (p) => git('show', `${head}:${p}`),
});
console.log(files.map((f) => `${f.status} ${f.filename}`).join('\n'));
console.log(JSON.stringify(result, null, 2));
if (String(result.ok) !== want) {
  console.error(`expected ok=${want}`);
  process.exit(1);
}
