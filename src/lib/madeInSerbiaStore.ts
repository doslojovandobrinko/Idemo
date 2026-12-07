/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { safeStorage } from './safeStorage';
import { DEFAULT_MADE_IN_SERBIA_PRODUCERS } from '../data/madeInSerbiaProducers';
import type {
  MadeInSerbiaProducer,
  SavedProducerPlanItem,
  ProducerPlannerState,
} from './madeInSerbiaConfig';
import { getCachedMadeInSerbiaCatalog } from './madeInSerbiaService';

const PRODUCERS_STORAGE_KEY = 'idemo_made_in_serbia_producers_v1';
const PRODUCERS_ARCHIVE_KEY = 'idemo_made_in_serbia_local_archive_v1';
const SAVED_PLAN_ITEMS_STORAGE_KEY = 'idemo_made_in_serbia_planner_items_v1';

export const MADE_IN_SERBIA_UPDATED_EVENT = 'idemo_made_in_serbia_updated';
export const MADE_IN_SERBIA_PLANNER_UPDATED_EVENT = 'idemo_made_in_serbia_planner_updated';

function emitWindowEvent(name: string): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(name));
  }
}

function cloneDefaultProducers(): MadeInSerbiaProducer[] {
  return JSON.parse(JSON.stringify(DEFAULT_MADE_IN_SERBIA_PRODUCERS));
}

function mergeMissingBaselineProducers(stored: MadeInSerbiaProducer[]): MadeInSerbiaProducer[] {
  const existingIds = new Set(stored.map((p) => p.id));
  const missing = cloneDefaultProducers().filter((p) => !existingIds.has(p.id));
  return missing.length > 0 ? [...stored, ...missing] : stored;
}

export function isMadeInSerbiaSupabaseReadActive(): boolean {
  const cached = getCachedMadeInSerbiaCatalog();
  return Boolean(cached?.supabaseReadEnabled);
}

export function getMadeInSerbiaReplyWindowHours(): number {
  const cached = getCachedMadeInSerbiaCatalog();
  return cached?.replyWindowHours && cached.replyWindowHours > 0 ? cached.replyWindowHours : 12;
}

export function hasLocalMadeInSerbiaDrafts(): boolean {
  try {
    const raw = safeStorage.getItem(PRODUCERS_STORAGE_KEY);
    return Boolean(raw && raw.trim().length > 2);
  } catch {
    return false;
  }
}

export function getLocalMadeInSerbiaDrafts(): MadeInSerbiaProducer[] {
  try {
    const raw = safeStorage.getItem(PRODUCERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MadeInSerbiaProducer[]) : [];
  } catch {
    return [];
  }
}

export function archiveLocalMadeInSerbiaDrafts(): void {
  try {
    const raw = safeStorage.getItem(PRODUCERS_STORAGE_KEY);
    if (raw) {
      safeStorage.setItem(
        PRODUCERS_ARCHIVE_KEY,
        JSON.stringify({ archivedAt: new Date().toISOString(), payload: JSON.parse(raw) })
      );
      safeStorage.removeItem(PRODUCERS_STORAGE_KEY);
      emitWindowEvent(MADE_IN_SERBIA_UPDATED_EVENT);
    }
  } catch {
    // Graceful no-op
  }
}

/**
 * Single Source of Truth (SSOT) reader for canonical Made in Serbia producer entries.
 * When the reversible Supabase flag (`made_in_serbia_supabase_read`) is enabled and cached,
 * reads authoritative Supabase records offline-first; otherwise reads local Studio drafts
 * merged with canonical editorial baseline entries.
 */
export function getMadeInSerbiaProducers(): MadeInSerbiaProducer[] {
  const cached = getCachedMadeInSerbiaCatalog();
  if (cached?.supabaseReadEnabled && Array.isArray(cached.products) && cached.products.length > 0) {
    return cached.products;
  }
  try {
    const raw = safeStorage.getItem(PRODUCERS_STORAGE_KEY);
    if (!raw) return cloneDefaultProducers();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return cloneDefaultProducers();
    }
    return mergeMissingBaselineProducers(parsed as MadeInSerbiaProducer[]);
  } catch {
    return cloneDefaultProducers();
  }
}

export function saveMadeInSerbiaProducers(producers: MadeInSerbiaProducer[]): void {
  try {
    safeStorage.setItem(PRODUCERS_STORAGE_KEY, JSON.stringify(producers));
    emitWindowEvent(MADE_IN_SERBIA_UPDATED_EVENT);
  } catch {
    // Graceful no-op if storage unavailable
  }
}

export function upsertMadeInSerbiaProducer(producer: MadeInSerbiaProducer): MadeInSerbiaProducer[] {
  const current = getMadeInSerbiaProducers();
  const stamped: MadeInSerbiaProducer = {
    ...producer,
    updatedAt: new Date().toISOString().slice(0, 10),
  };
  const idx = current.findIndex((p) => p.id === stamped.id);
  const next = idx >= 0
    ? current.map((p, i) => (i === idx ? stamped : p))
    : [...current, stamped];
  saveMadeInSerbiaProducers(next);
  return next;
}

export function deleteMadeInSerbiaProducer(producerId: string): MadeInSerbiaProducer[] {
  const next = getMadeInSerbiaProducers().filter((p) => p.id !== producerId);
  saveMadeInSerbiaProducers(next);
  return next;
}

export function resetMadeInSerbiaProducersToBaseline(): MadeInSerbiaProducer[] {
  const baseline = cloneDefaultProducers();
  saveMadeInSerbiaProducers(baseline);
  return baseline;
}

/**
 * Visitor Planner storage for Made in Serbia ideas, tasting requests, and confirmed sessions.
 * Keeps Saved idea, Submitted request, Partner alternative, and Mutually confirmed session
 * clearly distinct and synced with the existing Concierge flow.
 */
export function getSavedProducerPlanItems(): SavedProducerPlanItem[] {
  try {
    const raw = safeStorage.getItem(SAVED_PLAN_ITEMS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedProducerPlanItem[]) : [];
  } catch {
    return [];
  }
}

export function saveProducerPlanItems(items: SavedProducerPlanItem[]): void {
  try {
    safeStorage.setItem(SAVED_PLAN_ITEMS_STORAGE_KEY, JSON.stringify(items));
    emitWindowEvent(MADE_IN_SERBIA_PLANNER_UPDATED_EVENT);
  } catch {
    // Graceful no-op
  }
}

export function upsertSavedProducerPlanItem(item: SavedProducerPlanItem): SavedProducerPlanItem[] {
  const current = getSavedProducerPlanItems();
  const idx = current.findIndex((entry) => entry.id === item.id);
  const next = idx >= 0
    ? current.map((entry, i) => (i === idx ? item : entry))
    : [item, ...current];
  saveProducerPlanItems(next);
  return next;
}

export function removeSavedProducerPlanItem(itemId: string): SavedProducerPlanItem[] {
  const next = getSavedProducerPlanItems().filter((entry) => entry.id !== itemId);
  saveProducerPlanItems(next);
  return next;
}

export function updateSavedProducerPlanState(
  itemId: string,
  state: ProducerPlannerState,
  confirmedDetails?: { agreedDate?: string; agreedLocalTime?: string; agreedVenue?: string }
): SavedProducerPlanItem[] {
  const current = getSavedProducerPlanItems();
  const next = current.map((entry) =>
    entry.id === itemId
      ? {
          ...entry,
          state,
          ...(confirmedDetails || {}),
        }
      : entry
  );
  saveProducerPlanItems(next);
  return next;
}

export function isProducerSavedInPlanner(producerId: string): boolean {
  return getSavedProducerPlanItems().some((entry) => entry.producerId === producerId);
}
