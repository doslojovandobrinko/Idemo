/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — The Traveller's Companion Shared Contextual Assistance Context
 *
 * Connects any visitor-facing CompanionHelpButton to the single shared lazy
 * TravellersCompanionModal instance without prop drilling or eager handbook
 * loading. Preserves originating focus target for accessible return on close.
 */

import React, { createContext, useContext } from 'react';
import type { CompanionHelpContextId } from './companionContextMap';

export type CompanionPresentationMode = 'quick-help' | 'full-handbook';

export interface OpenContextualCompanionArgs {
  contextId?: CompanionHelpContextId;
  originEl?: HTMLElement | null;
  mode?: CompanionPresentationMode;
}

export interface TravellersCompanionContextValue {
  language: string;
  openCompanion: (args?: OpenContextualCompanionArgs) => void;
  triggerHaptic?: (pattern?: number | number[]) => void;
}

const TravellersCompanionContext = createContext<TravellersCompanionContextValue | null>(null);

export const TravellersCompanionProvider: React.FC<{
  value: TravellersCompanionContextValue;
  children: React.ReactNode;
}> = ({ value, children }) => (
  <TravellersCompanionContext.Provider value={value}>
    {children}
  </TravellersCompanionContext.Provider>
);

export function useTravellersCompanionHelp(): TravellersCompanionContextValue | null {
  return useContext(TravellersCompanionContext);
}
