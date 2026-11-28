// node scripts/check-main-sync.js
// Main (game1) mirrors the Charades (game2) word list: every live card must
// appear in both decks with the same Name and Category. Exits 1 on any drift.
import { readFileSync } from 'node:fs';

const keys = (id) =>
  new Set(
    JSON.parse(readFileSync(`data/review/${id}.json`, 'utf8'))
      .cards.filter((card) => card.action !== 'remove')
      .map((card) => `${card.Name}|${card.Category}`.toLowerCase()),
  );
const main = keys('game1');
const charades = keys('game2');
const onlyMain = [...main].filter((key) => !charades.has(key));
const onlyCharades = [...charades].filter((key) => !main.has(key));
if (onlyMain.length || onlyCharades.length) {
  console.error(`Only in Main: ${onlyMain.join(', ') || '-'}`);
  console.error(`Only in Charades: ${onlyCharades.join(', ') || '-'}`);
  process.exit(1);
}
console.log(`Main and Charades match (${main.size} words).`);
