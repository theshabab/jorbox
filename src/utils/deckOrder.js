// Remembers each game's shuffled order and the player's place in it for the
// browser tab, so a refresh or retry does not reshuffle and lose the position.
// Storage can be unavailable (private mode, blocked site data); play still works.
const key = (gameId) => `jorbox:deck:${gameId}`;
const positionKey = (gameId) => `${key(gameId)}:positions`;

function read(gameId) {
  try {
    const stored = JSON.parse(sessionStorage.getItem(key(gameId)));
    if (!stored || typeof stored !== 'object' || Array.isArray(stored))
      return null;
    return {
      order: Array.isArray(stored.order)
        ? [...new Set(stored.order.filter((id) => typeof id === 'string'))]
        : [],
      positions:
        stored.positions &&
        typeof stored.positions === 'object' &&
        !Array.isArray(stored.positions)
          ? stored.positions
          : {},
    };
  } catch {
    return null;
  }
}

function write(storageKey, value) {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(value));
  } catch {
    // Ignore: the order simply will not survive a reload.
  }
}

// Positions change on every card. Keep this tiny record separate from the
// thousands of shuffled IDs, which only change when a deck is opened/shuffled.
function readPositions(gameId, legacy) {
  try {
    const positions = JSON.parse(sessionStorage.getItem(positionKey(gameId)));
    if (positions && typeof positions === 'object' && !Array.isArray(positions))
      return positions;
  } catch {
    // Recover from unavailable storage or a damaged position record.
  }
  return (legacy === undefined ? read(gameId) : legacy)?.positions || {};
}

export function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Keeps the stored order for cards that still exist and shuffles new cards in at the end.
export function deckOrder(gameId, cards, reshuffle = false) {
  const stored = reshuffle ? null : read(gameId);
  const ids = new Set(cards.map((card) => card.id));
  const kept = (stored?.order || []).filter((id) => ids.has(id));
  const known = new Set(kept);
  const order = [
    ...kept,
    ...shuffle(
      cards.filter((card) => !known.has(card.id)).map((card) => card.id),
    ),
  ];
  const positions = reshuffle ? {} : readPositions(gameId, stored);
  write(key(gameId), { order });
  write(positionKey(gameId), positions);
  return order;
}

export function loadPosition(gameId, filter) {
  const positions = readPositions(gameId);
  const value =
    positions && Object.hasOwn(positions, filter) ? positions[filter] : null;
  return typeof value === 'string' ? value : null;
}

export function savePosition(gameId, filter, cardId) {
  const positions = readPositions(gameId);
  if (Object.hasOwn(positions, filter) && positions[filter] === cardId) return;
  write(positionKey(gameId), { ...positions, [filter]: cardId });
}

// The last game played on this device, offered as "Continue" on the home screen.
const LAST_KEY = 'jorbox:last-game';
export function rememberLastGame(gameId) {
  try {
    localStorage.setItem(LAST_KEY, gameId);
  } catch {
    // Not remembered; the home screen just shows every game.
  }
}
export function lastGameId() {
  try {
    return localStorage.getItem(LAST_KEY);
  } catch {
    return null;
  }
}
