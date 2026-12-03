// NEON DRIFT RACING — storage.js
// Best laps and best race totals, one entry per circuit, in localStorage.
// Everything here is defensive: a hosted or private-browsing page may refuse
// storage entirely, and the game must still run.

import { STORAGE_KEY } from './config.js';

function readAll() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAll(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Storage unavailable — best times simply do not persist this session.
  }
}

export function loadBest(trackId) {
  const all = readAll();
  return all[trackId] || { bestLap: null, bestTotal: null, races: 0, wins: 0 };
}

export function saveResult(trackId, lapMs, totalMs, position) {
  const all = readAll();
  const prev = all[trackId] || { bestLap: null, bestTotal: null, races: 0, wins: 0 };
  const next = {
    bestLap: prev.bestLap == null ? lapMs : Math.min(prev.bestLap, lapMs),
    bestTotal: prev.bestTotal == null ? totalMs : Math.min(prev.bestTotal, totalMs),
    races: (prev.races || 0) + 1,
    wins: (prev.wins || 0) + (position === 1 ? 1 : 0),
  };
  all[trackId] = next;
  writeAll(all);
  return {
    best: next,
    newBestLap: lapMs != null && (prev.bestLap == null || lapMs < prev.bestLap),
    newBestTotal: totalMs != null && (prev.bestTotal == null || totalMs < prev.bestTotal),
  };
}

export function loadAllBest() {
  return readAll();
}
