// node scripts/build-seed-from-review.js game5   (or: all)
// Rewrites data/seed/data/<game>.csv from data/review/<game>.json, keeping the
// CSV's existing columns and dropping cards whose action is "remove".
// Then run `npm run db:generate-seed` to refresh worker/seed.sql.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import Papa from 'papaparse';

const root = new URL('..', import.meta.url).pathname;
const arg = process.argv[2];
if (!arg) throw new Error('Pass a game id such as game5, or "all".');
const ids =
  arg === 'all'
    ? readdirSync(`${root}data/review`)
        .filter((file) => /^game\d+\.json$/.test(file))
        .map((file) => file.replace('.json', ''))
    : [arg];

for (const id of ids) {
  const csvPath = `${root}data/seed/data/${id}.csv`;
  const review = JSON.parse(
    readFileSync(`${root}data/review/${id}.json`, 'utf8'),
  );
  const text = readFileSync(csvPath, 'utf8');
  const newline = text.includes('\r\n') ? '\r\n' : '\n';
  const columns = Papa.parse(text, { header: true, preview: 1 }).meta.fields;
  const rows = review.cards
    .filter((card) => card.action !== 'remove')
    .map((card) =>
      Object.fromEntries(columns.map((key) => [key, card[key] ?? ''])),
    );
  writeFileSync(csvPath, Papa.unparse(rows, { columns, newline }) + newline);
  console.log(`${id}: ${rows.length} cards written`);
}
