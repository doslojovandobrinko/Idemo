/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner Handbook — Contextual Quick Help Sheet & Standardised `?` Button
 *
 * Uses the shared `HandbookQuickHelpSheet` presentation shell with 7-language
 * Partner operational content, optional lifecycle guidance note, and direct
 * "All topics" deep jump into the originating Partner Handbook chapter.
 */

import React from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Compass,
  FileText,
  Handshake,
  KeyRound,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { HandbookQuickHelpSheet } from '../../handbookEngine/HandbookQuickHelpSheet';
import { resolveHandbookLang, type HandbookPageId } from './partnerHandbookContent';
import {
  PARTNER_QUICK_HELP_TOPICS,
  PARTNER_QUICK_HELP_UI,
  type PartnerLifecycleGuidanceState,
  type PartnerQuickHelpTopicId,
} from './partnerQuickHelpContent';

const TOPIC_ICONS: Record<PartnerQuickHelpTopicId, readonly React.ReactNode[]> = {
  community_pin: [<KeyRound size={18} strokeWidth={1.75} />, <ShieldCheck size={18} strokeWidth={1.75} />, <UserCheck size={18} strokeWidth={1.75} />],
  first_time_activation: [<ShieldCheck size={18} strokeWidth={1.75} />, <KeyRound size={18} strokeWidth={1.75} />, <UserCheck size={18} strokeWidth={1.75} />],
  returning_login: [<UserCheck size={18} strokeWidth={1.75} />, <KeyRound size={18} strokeWidth={1.75} />, <Compass size={18} strokeWidth={1.75} />],
  passport_steps: [<ClipboardList size={18} strokeWidth={1.75} />, <CheckCircle2 size={18} strokeWidth={1.75} />, <ShieldCheck size={18} strokeWidth={1.75} />],
  passport_overview: [<ClipboardList size={18} strokeWidth={1.75} />, <Compass size={18} strokeWidth={1.75} />, <ShieldCheck size={18} strokeWidth={1.75} />],
  credentials_media: [<FileText size={18} strokeWidth={1.75} />, <UserCheck size={18} strokeWidth={1.75} />, <ShieldCheck size={18} strokeWidth={1.75} />],
  propose_recommendation: [<Compass size={18} strokeWidth={1.75} />, <FileText size={18} strokeWidth={1.75} />, <CheckCircle2 size={18} strokeWidth={1.75} />],
  private_openings: [<Sparkles size={18} strokeWidth={1.75} />, <ClipboardList size={18} strokeWidth={1.75} />, <ShieldCheck size={18} strokeWidth={1.75} />],
  open_requests: [<MessageSquare size={18} strokeWidth={1.75} />, <Compass size={18} strokeWidth={1.75} />, <CheckCircle2 size={18} strokeWidth={1.75} />],
  proposals_handshake: [<FileText size={18} strokeWidth={1.75} />, <UserCheck size={18} strokeWidth={1.75} />, <Handshake size={18} strokeWidth={1.75} />],
};

export interface PartnerQuickHelpSheetProps {
  topic: PartnerQuickHelpTopicId | null;
  language?: string | null;
  lifecycleState?: PartnerLifecycleGuidanceState | null;
  onClose: () => void;
  onOpenHandbookPage?: (pageId: HandbookPageId) => void;
}

export const PartnerQuickHelpSheet: React.FC<PartnerQuickHelpSheetProps> = ({
  topic,
  language,
  lifecycleState,
  onClose,
  onOpenHandbookPage,
}) => {
  if (!topic) return null;

  const lang = resolveHandbookLang(language);
  const ui = PARTNER_QUICK_HELP_UI[lang];
  const entry = PARTNER_QUICK_HELP_TOPICS[lang][topic];
  const icons = TOPIC_ICONS[topic];

  const lifecycleNoteText = lifecycleState ? ui.lifecycleNotes[lifecycleState] : undefined;
  const noteObj = entry.note
    ? { text: entry.note, tone: entry.noteTone ?? 'neutral' as const }
    : lifecycleNoteText
      ? { text: lifecycleNoteText, tone: 'neutral' as const }
      : undefined;

  return (
    <HandbookQuickHelpSheet
      isOpen={true}
      onClose={onClose}
      kicker={ui.kicker}
      title={entry.title}
      benefit={entry.benefit}
      items={entry.items.map((text, idx) => ({
        icon: icons[idx] ?? <CheckCircle2 size={18} strokeWidth={1.75} />,
        text,
      }))}
      note={noteObj}
      gotItLabel={ui.gotIt}
      allTopicsLabel={onOpenHandbookPage ? ui.allTopics : undefined}
      onOpenAllTopics={
        onOpenHandbookPage ? () => onOpenHandbookPage(entry.targetPageId) : undefined
      }
      closeAriaLabel={ui.closeAria}
      testId="partner-quick-help-sheet"
      gotItTestId="partner-quick-help-got-it-btn"
      allTopicsTestId="partner-quick-help-all-topics-btn"
    />
  );
};

export interface PartnerAtelierHelpButtonProps {
  topic: PartnerQuickHelpTopicId;
  onOpenTopic: (topic: PartnerQuickHelpTopicId) => void;
  ariaLabel?: string;
  testId?: string;
  className?: string;
}

/**
 * Standardised dark-sage circular `?` button: 24px visual diameter (#596B50 base,
 * #FAF9F5 question mark) centered inside a minimum 44×44px accessible touch target.
 */
export const PartnerAtelierHelpButton: React.FC<PartnerAtelierHelpButtonProps> = ({
  topic,
  onOpenTopic,
  ariaLabel,
  testId,
  className = '',
}) => {
  return (
    <button
      type="button"
      data-testid={testId || `partner-help-${topic}`}
      aria-label={ariaLabel || `Help: ${topic.replace(/_/g, ' ')}`}
      onClick={(e) => {
        e.stopPropagation();
        onOpenTopic(topic);
      }}
      className={`inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#596B50] focus-visible:ring-offset-1 focus-visible:ring-offset-[#FAF9F5] transition-transform active:scale-95 ${className}`}
    >
      <span
        aria-hidden="true"
        className="w-6 h-6 rounded-full bg-[#596B50] hover:bg-[#4C5C44] text-[#FAF9F5] font-sans text-[13px] font-bold leading-none flex items-center justify-center shadow-[0_1px_2px_rgba(25,25,25,0.18)]"
      >
        ?
      </span>
    </button>
  );
};

export default PartnerQuickHelpSheet;
