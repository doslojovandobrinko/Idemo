/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { DEFAULT_MADE_IN_SERBIA_PRODUCERS } from '../data/madeInSerbiaProducers';
import {
  MADE_IN_SERBIA_COPY,
  MadeInSerbiaLang,
  MadeInSerbiaProducer,
  buildProducerEnquiryPayload,
  findSuggestedProducerStopForPlan,
  getActivePublishedDeliveryOffers,
  getActivePublishedStockists,
  getActivePublishedTastingSessions,
  getExpiredPublishedTastingSessions,
  getLinkedProducersForRecommendation,
  getLocalizedProducerFields,
  getPrimaryProducerAction,
  isTastingSessionExpired,
} from '../lib/madeInSerbiaConfig';
import {
  getMadeInSerbiaProducers,
  getSavedProducerPlanItems,
  removeSavedProducerPlanItem,
  resetMadeInSerbiaProducersToBaseline,
  updateSavedProducerPlanState,
  upsertMadeInSerbiaProducer,
  upsertSavedProducerPlanItem,
} from '../lib/madeInSerbiaStore';
import { getOptimizedImageUrl } from '../utils/assetHelper';
import type { CuratedTimeBoxedPlan } from '../lib/timeBoxedPlanEngine';

const ALL_LANGS: MadeInSerbiaLang[] = ['en', 'sr', 'es', 'de', 'ru', 'zh'];

function run() {
  // 1. Canonical baseline entries & verified regulatory guidance
  const bermet = DEFAULT_MADE_IN_SERBIA_PRODUCERS.find((p) => p.id === 'mis-karlovci-bermet');
  const prsuta = DEFAULT_MADE_IN_SERBIA_PRODUCERS.find((p) => p.id === 'mis-mackat-prsuta');
  const rakia = DEFAULT_MADE_IN_SERBIA_PRODUCERS.find((p) => p.id === 'mis-sumadija-rakia');
  const kilim = DEFAULT_MADE_IN_SERBIA_PRODUCERS.find((p) => p.id === 'mis-pirot-kilim');
  const honey = DEFAULT_MADE_IN_SERBIA_PRODUCERS.find((p) => p.id === 'mis-homolje-honey');
  assert.ok(bermet, 'Karlovci bermet canonical entry must exist');
  assert.ok(prsuta, 'Mačkat pršuta canonical entry must exist');
  assert.ok(rakia, 'Šumadija plum rakia canonical entry must exist');
  assert.ok(kilim, 'Pirot kilim canonical entry must exist');
  assert.ok(honey, 'Homolje mountain honey canonical entry must exist');

  assert.equal(bermet.makerVerified, false, 'Unconfirmed bermet maker must not be marked verified');
  assert.equal(prsuta.makerVerified, false, 'Unconfirmed pršuta maker must not be marked verified');
  assert.equal(rakia.makerVerified, false, 'Unconfirmed rakia maker must not be marked verified');
  assert.equal(kilim.makerVerified, false, 'Unconfirmed Pirot kilim maker must not be marked verified');
  assert.equal(honey.makerVerified, false, 'Unconfirmed Homolje honey maker must not be marked verified');
  assert.equal(rakia.stockists.length, 0, 'Rakia must not fabricate stockists before Studio verification');
  assert.equal(kilim.tastingSessions.length, 0, 'Pirot kilim must not fabricate sessions before Studio verification');
  assert.equal(honey.stockists.length, 0, 'Homolje honey must not fabricate stockists before Studio verification');
  assert.ok(
    prsuta.travelGuidance.some((g) => g.verifiedSource.includes('2019/2122')),
    'Mačkat pršuta must cite verified EU Regulation (EU) 2019/2122'
  );
  assert.ok(
    bermet.travelGuidance.some((g) => g.kind === 'airline_liquids'),
    'Karlovci bermet must include verified cabin-liquid baggage guidance'
  );
  assert.ok(
    rakia.travelGuidance.some((g) => g.kind === 'airline_liquids'),
    'Šumadija plum rakia must include verified cabin-liquid baggage guidance'
  );
  assert.ok(
    honey.travelGuidance.some((g) => g.verifiedSource.includes('2019/2122')),
    'Homolje mountain honey must cite verified EU Regulation (EU) 2019/2122 (2 kg allowance)'
  );
  assert.ok(
    kilim.travelGuidance.some((g) => g.kind === 'handling'),
    'Pirot kilim must include verified wool packing/handling guidance'
  );

  // 2. Made in Serbia imagery resolves to canonical Supabase Storage CDN (idemo-public-assets)
  const expectedCdnPrefix = '/storage/v1/object/public/idemo-public-assets/media/made-in-serbia/';
  assert.ok(
    getOptimizedImageUrl('/media/made-in-serbia/made_in_serbia_tile.jpg').endsWith(
      `${expectedCdnPrefix}made_in_serbia_tile.jpg`
    )
  );
  assert.ok(
    getOptimizedImageUrl(bermet.heroImage).endsWith(
      `${expectedCdnPrefix}karlovci_bermet_cellar.jpg`
    )
  );
  assert.ok(
    getOptimizedImageUrl(prsuta.heroImage).endsWith(
      `${expectedCdnPrefix}mackat_prsuta_board.jpg`
    )
  );
  assert.ok(
    getOptimizedImageUrl(rakia.heroImage).endsWith(
      `${expectedCdnPrefix}sumadija_plum_rakia.jpg`
    )
  );
  assert.ok(
    getOptimizedImageUrl(kilim.heroImage).endsWith(
      `${expectedCdnPrefix}pirot_kilim_loom.jpg`
    )
  );
  assert.ok(
    getOptimizedImageUrl(honey.heroImage).endsWith(
      `${expectedCdnPrefix}homolje_mountain_honey.jpg`
    )
  );

  // 3. Single-primary-action hierarchy across all 4 offer combinations
  assert.equal(
    getPrimaryProducerAction(bermet),
    'tasting_dates',
    'Producer with upcoming published sessions must elevate See tasting dates'
  );
  assert.equal(
    getPrimaryProducerAction(prsuta),
    'where_to_buy',
    'Producer with no published sessions but verified stockists must elevate Where to taste or buy'
  );

  const deliveryOnlyProducer: MadeInSerbiaProducer = {
    ...prsuta,
    id: 'mis-test-delivery-only',
    stockists: [],
    tastingSessions: [],
    deliveryOffers: prsuta.deliveryOffers.map((d) => ({ ...d, status: 'published' })),
  };
  assert.equal(
    getPrimaryProducerAction(deliveryOnlyProducer),
    'editorial_only',
    'V1 defers Delivery; delivery-only entries must resolve to editorial_only'
  );

  const editorialOnlyProducer: MadeInSerbiaProducer = {
    ...prsuta,
    id: 'mis-test-editorial-only',
    stockists: [],
    tastingSessions: [],
    deliveryOffers: [],
  };
  assert.equal(getPrimaryProducerAction(editorialOnlyProducer), 'editorial_only');

  // 4. Expired tasting session handling (online & offline device clock)
  const pastSession = {
    ...bermet.tastingSessions[0],
    id: 'ses-expired-test',
    date: '2024-05-01',
    localTime: '15:00',
    requestDeadline: '2024-04-30T18:00',
    status: 'published' as const,
  };
  const clockNow = new Date('2026-12-06T12:00:00Z');
  assert.equal(isTastingSessionExpired(pastSession, clockNow), true);

  const producerWithExpiredOnly: MadeInSerbiaProducer = {
    ...bermet,
    tastingSessions: [pastSession],
  };
  assert.equal(getActivePublishedTastingSessions(producerWithExpiredOnly, clockNow).length, 0);
  assert.equal(getExpiredPublishedTastingSessions(producerWithExpiredOnly, clockNow).length, 1);
  assert.equal(
    getPrimaryProducerAction(producerWithExpiredOnly, clockNow),
    'where_to_buy',
    'Once tasting sessions expire, primary CTA must cleanly fall back to Where to taste or buy'
  );

  // 5. Distinct origin (Mačkat) vs Belgrade retail stockist
  const belgradeStockist = getActivePublishedStockists(prsuta).find((s) =>
    s.city.toLowerCase().includes('belgrade')
  );
  assert.ok(belgradeStockist, 'Mačkat pršuta should model a Belgrade stockist distinctly');
  assert.equal(prsuta.originPlace, 'Mačkat');
  assert.notEqual(
    belgradeStockist.city.toLowerCase(),
    prsuta.originPlace.toLowerCase(),
    'Actual place of production must remain distinct from Belgrade retail location'
  );

  // 6. Bidirectional linking & single Studio update propagation (without deleting producer on offer expiry)
  resetMadeInSerbiaProducersToBaseline();
  const initialSremskiLinks = getLinkedProducersForRecommendation('6', getMadeInSerbiaProducers());
  assert.ok(
    initialSremskiLinks.some((p) => p.id === 'mis-karlovci-bermet'),
    'Sremski Karlovci (#6) must link back to Karlovci bermet'
  );
  const initialZlatiborLinks = getLinkedProducersForRecommendation('44', getMadeInSerbiaProducers());
  assert.ok(
    initialZlatiborLinks.some((p) => p.id === 'mis-mackat-prsuta'),
    'Sirogojno / Zlatibor (#44) must link back to Mačkat pršuta'
  );
  assert.ok(
    getLinkedProducersForRecommendation('63', getMadeInSerbiaProducers()).some((p) => p.id === 'mis-sumadija-rakia'),
    'Oplenac (#63) must link back to Šumadija plum rakia'
  );
  assert.ok(
    getLinkedProducersForRecommendation('67', getMadeInSerbiaProducers()).some((p) => p.id === 'mis-pirot-kilim'),
    'Pirot Kilim Weaving (#67) must link back to Pirot kilim'
  );
  assert.ok(
    getLinkedProducersForRecommendation('107', getMadeInSerbiaProducers()).some((p) => p.id === 'mis-homolje-honey'),
    'Krupaj Spring (#107) must link back to Homolje mountain honey'
  );

  // Update canonical producer in Studio: add link to #9 and expire stockist without deleting producer
  const updatedBermet: MadeInSerbiaProducer = {
    ...bermet,
    linkedRecommendationIds: [...bermet.linkedRecommendationIds, '9'],
    stockists: bermet.stockists.map((s) => ({ ...s, status: 'expired' })),
  };
  upsertMadeInSerbiaProducer(updatedBermet);
  const refreshed = getMadeInSerbiaProducers();
  assert.ok(
    getLinkedProducersForRecommendation('9', refreshed).some((p) => p.id === 'mis-karlovci-bermet'),
    'Single Studio update must immediately propagate bidirectional link to recommendation #9'
  );
  const refreshedBermet = refreshed.find((p) => p.id === 'mis-karlovci-bermet')!;
  assert.equal(getActivePublishedStockists(refreshedBermet).length, 0);
  assert.equal(refreshedBermet.publicationStatus, 'published', 'Expiring an offer must keep producer entry intact');
  resetMadeInSerbiaProducersToBaseline();

  // 7. Planner optional stop suggestion & distinct saved/requested/confirmed states
  const mockKarlovciPlan = {
    id: 'plan-test-karlovci',
    editorialTitle: 'Vojvodina Baroque & Wine Afternoon',
    stops: [{ id: '6', title: 'Sremski Karlovci', location: 'Sremski Karlovci' } as any],
    totalMinutes: 180,
    compactTimeLabel: '3 hrs',
    compactTravelSummary: 'Direct drive',
  } as CuratedTimeBoxedPlan;

  const suggested = findSuggestedProducerStopForPlan(
    mockKarlovciPlan,
    DEFAULT_MADE_IN_SERBIA_PRODUCERS,
    4
  );
  assert.equal(suggested?.id, 'mis-karlovci-bermet');

  const testItemId = 'test_mis_planner_item';
  upsertSavedProducerPlanItem({
    id: testItemId,
    producerId: 'mis-karlovci-bermet',
    producerName: 'Karlovci bermet',
    originDisplay: 'Sremski Karlovci · Vojvodina',
    heroImage: bermet.heroImage,
    kind: 'idea',
    state: 'saved_idea',
    savedAt: new Date().toISOString(),
  });
  assert.equal(
    getSavedProducerPlanItems().find((i) => i.id === testItemId)?.state,
    'saved_idea'
  );

  updateSavedProducerPlanState(testItemId, 'requested', {
    agreedDate: '2026-12-12',
    agreedLocalTime: '16:00',
    agreedVenue: 'Sremski Karlovci Cellar Tasting Room',
  });
  assert.equal(
    getSavedProducerPlanItems().find((i) => i.id === testItemId)?.state,
    'requested'
  );

  updateSavedProducerPlanState(testItemId, 'confirmed', {
    agreedDate: '2026-12-12',
    agreedLocalTime: '16:30',
    agreedVenue: 'Sremski Karlovci Historic Cellar',
  });
  const confirmedItem = getSavedProducerPlanItems().find((i) => i.id === testItemId);
  assert.equal(confirmedItem?.state, 'confirmed');
  assert.equal(confirmedItem?.agreedDate, '2026-12-12');
  assert.equal(confirmedItem?.agreedLocalTime, '16:30');
  assert.equal(confirmedItem?.agreedVenue, 'Sremski Karlovci Historic Cellar');
  removeSavedProducerPlanItem(testItemId);

  // 8. Prefilled Concierge tasting & delivery payloads preserve Principle 41 header + no-commission terms
  const activeSession = getActivePublishedTastingSessions(bermet)[0];
  assert.ok(activeSession, 'Expected at least one preview session on Karlovci bermet');
  const tastingPayload = buildProducerEnquiryPayload({
    producer: bermet,
    kind: 'tasting',
    session: activeSession,
    partySize: 4,
    visitorName: 'Mina',
    personalNote: 'Prefer English tasting notes',
    language: 'en',
  });
  assert.equal(tastingPayload.linkedRecommendationId, '6');
  assert.equal(tastingPayload.partySize, 4);
  assert.ok(tastingPayload.structuredNotes.startsWith('[Guest: Mina | Party: 4'));
  assert.ok(tastingPayload.structuredNotes.includes('IDEMO takes no commission'));

  const deliveryOffer = bermet.deliveryOffers[0];
  assert.equal(getActivePublishedDeliveryOffers(bermet).length, 0, 'Unconfirmed delivery stays draft by default');
  const deliveryPayload = buildProducerEnquiryPayload({
    producer: bermet,
    kind: 'delivery',
    deliveryOffer,
    partySize: 2,
    visitorName: 'Elena',
    preferredDate: '2026-12-15',
    language: 'de',
  });
  assert.equal(deliveryPayload.kind, 'delivery');
  assert.ok(deliveryPayload.structuredNotes.includes('Belgrade Hotel Delivery Partner'));
  assert.ok(deliveryPayload.structuredNotes.includes('IDEMO takes no commission'));

  // 9. Complete 6-language localization coverage
  for (const lang of ALL_LANGS) {
    const copy = MADE_IN_SERBIA_COPY[lang];
    assert.ok(copy.categoryTitle.length > 0, `Missing categoryTitle for ${lang}`);
    assert.ok(copy.seeTastingDates.length > 0, `Missing seeTastingDates for ${lang}`);
    assert.ok(copy.whereToTasteOrBuy.length > 0, `Missing whereToTasteOrBuy for ${lang}`);
    assert.ok(copy.requestDelivery.length > 0, `Missing requestDelivery for ${lang}`);
    assert.ok(copy.plannerStateSaved !== copy.plannerStateRequested, `Saved/Requested labels must differ in ${lang}`);
    assert.ok(copy.plannerStateRequested !== copy.plannerStateConfirmed, `Requested/Confirmed labels must differ in ${lang}`);

    const bLoc = getLocalizedProducerFields(bermet, lang);
    const pLoc = getLocalizedProducerFields(prsuta, lang);
    const rLoc = getLocalizedProducerFields(rakia, lang);
    const kLoc = getLocalizedProducerFields(kilim, lang);
    const hLoc = getLocalizedProducerFields(honey, lang);
    assert.ok(bLoc.productName.length > 0, `Missing bermet name in ${lang}`);
    assert.ok(pLoc.productName.length > 0, `Missing prsuta name in ${lang}`);
    assert.ok(rLoc.productName.length > 0, `Missing rakia name in ${lang}`);
    assert.ok(kLoc.productName.length > 0, `Missing Pirot kilim name in ${lang}`);
    assert.ok(hLoc.productName.length > 0, `Missing Homolje honey name in ${lang}`);
    assert.ok(prsuta.travelGuidance[0].text[lang].length > 0, `Missing EU customs note in ${lang}`);
    assert.ok(rakia.travelGuidance[0].text[lang].length > 0, `Missing rakia liquid note in ${lang}`);
    assert.ok(kilim.travelGuidance[0].text[lang].length > 0, `Missing kilim handling note in ${lang}`);
    assert.ok(honey.travelGuidance[0].text[lang].length > 0, `Missing honey EU allowance note in ${lang}`);
  }

  console.log('ALL MADE IN SERBIA TESTS PASSED (9/9)');
}

run();
