/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { MultiLangBatch } from '../generateTranslationBatches';
import { HR_HU } from './batch3HrHu';
import { HR_DE, HR_ES } from './batch3HrDeEs';
import { HR_RU, HR_ZH } from './batch3HrRuZh';

export const BATCH_3_HR: MultiLangBatch = {
  hu: HR_HU,
  de: HR_DE,
  es: HR_ES,
  ru: HR_RU,
  zh: HR_ZH,
};
