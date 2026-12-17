/**
 * IDEMO — Permanent Recurrence Prevention Suite:
 * Recommendation Media, Identity & Multi-Language Translation Alignment Guard
 *
 * Prevents any recurrence of the 2026-12-17 WP-09/Phase 2B/2C numeric-ID translation
 * misalignment where valid canonical photos (e.g., ID 26 Stara Planina, ID 81 Via Ferrata
 * Kablar, ID 85 Tara River Rafting) were paired with wrong-entity translations.
 *
 * Run with: npx tsx src/tests/recommendationMediaTranslationAlignment.test.ts
 */

import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { INITIAL_RECOMMENDATIONS } from '../data/recommendations/serbia';
import { CANONICAL_PRIMARY_MEDIA_MAP } from '../data/canonicalPrimaryMediaMap';
import { srCanonicalTranslations } from '../data/translations/serbia/srTranslations';
import { zhCanonicalTranslations } from '../data/translations/serbia/zhTranslations';
import { deCanonicalTranslations } from '../data/translations/serbia/deTranslations';
import { ruCanonicalTranslations } from '../data/translations/serbia/ruTranslations';
import { esCanonicalTranslations } from '../data/translations/serbia/esTranslations';
import { getDirectStaticImageUrl } from '../utils/assetHelper';

function fold(input: string): string {
  return String(input || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'dj');
}

// Explicit canonical entity anchor rules for all 48 previously misaligned IDs
// Each rule verifies that SR/DE/ES contain the true entity anchor AND NEVER the old wrong entity.
const REPAIRED_48_ANCHORS: Array<{
  id: string;
  enMustMatch: RegExp;
  srMustMatch: RegExp;
  deMustMatch: RegExp;
  esMustMatch: RegExp;
  ruMustMatch: RegExp;
  zhMustMatch: RegExp;
  forbiddenSr?: RegExp;
}> = [
  { id: '2', enMustMatch: /manasija/i, srMustMatch: /manasij/i, deMustMatch: /manasija/i, esMustMatch: /manasija/i, ruMustMatch: /манаси/i, zhMustMatch: /马纳西亚/, forbiddenSr: /kalemegdan/i },
  { id: '12', enMustMatch: /banjska stena/i, srMustMatch: /banjska stena/i, deMustMatch: /banjska stena/i, esMustMatch: /banjska stena/i, ruMustMatch: /баньска/i, zhMustMatch: /巴尼斯卡|Banjska/, forbiddenSr: /znak pitanja/i },
  { id: '13', enMustMatch: /djavolja|đavolja/i, srMustMatch: /djavolja|đavolja/i, deMustMatch: /djavolja|đavolja|teufels/i, esMustMatch: /djavolja|đavolja|diablo/i, ruMustMatch: /джаволя/i, zhMustMatch: /魔鬼城/, forbiddenSr: /tri sesira|tri šešira/i },
  { id: '16', enMustMatch: /romuliana/i, srMustMatch: /romulij|gamzigrad/i, deMustMatch: /romuliana/i, esMustMatch: /romuliana/i, ruMustMatch: /ромулиан/i, zhMustMatch: /罗慕利亚纳/, forbiddenSr: /studenic/i },
  { id: '17', enMustMatch: /viminacium/i, srMustMatch: /viminacij/i, deMustMatch: /viminacium/i, esMustMatch: /viminacium/i, ruMustMatch: /виминаци/i, zhMustMatch: /维米纳西姆/, forbiddenSr: /zica|žiča/i },
  { id: '18', enMustMatch: /djerdap|đerdap/i, srMustMatch: /djerdap|đerdap/i, deMustMatch: /djerdap|đerdap|eiserne/i, esMustMatch: /djerdap|đerdap|hierro/i, ruMustMatch: /джердап/i, zhMustMatch: /铁门峡谷/, forbiddenSr: /aleksandrovic/i },
  { id: '19', enMustMatch: /golubac/i, srMustMatch: /golubac|golubač/i, deMustMatch: /golubac/i, esMustMatch: /golubac/i, ruMustMatch: /голубац/i, zhMustMatch: /戈卢巴茨/, forbiddenSr: /vinca|vinča/i },
  { id: '20', enMustMatch: /lepenski/i, srMustMatch: /lepenski/i, deMustMatch: /lepenski/i, esMustMatch: /lepenski/i, ruMustMatch: /лепенски/i, zhMustMatch: /勒潘斯基/, forbiddenSr: /sirmijum/i },
  { id: '21', enMustMatch: /fruska gora/i, srMustMatch: /fruska gora/i, deMustMatch: /fruska gora/i, esMustMatch: /fruska gora/i, ruMustMatch: /фрушка/i, zhMustMatch: /弗鲁什格拉/, forbiddenSr: /petrovaradin/i },
  { id: '22', enMustMatch: /mokra gora/i, srMustMatch: /mokra gora/i, deMustMatch: /mokra gora/i, esMustMatch: /mokra gora/i, ruMustMatch: /мокра/i, zhMustMatch: /莫克拉戈拉/, forbiddenSr: /kalemegdan/i },
  { id: '25', enMustMatch: /rajacke|rajačke/i, srMustMatch: /rajacke|rajačke/i, deMustMatch: /rajacke|rajačke/i, esMustMatch: /rajacke|rajačke/i, ruMustMatch: /раяцк/i, zhMustMatch: /拉雅茨/, forbiddenSr: /zvonko bogdan/i },
  { id: '26', enMustMatch: /stara planina/i, srMustMatch: /stara planina/i, deMustMatch: /stara planina/i, esMustMatch: /stara planina/i, ruMustMatch: /стара-планина/i, zhMustMatch: /斯塔拉山脉/, forbiddenSr: /pirotski cilim|pirotski ćilim/i },
  { id: '27', enMustMatch: /homa/i, srMustMatch: /homa/i, deMustMatch: /homa/i, esMustMatch: /homa/i, ruMustMatch: /homa/i, zhMustMatch: /Homa/, forbiddenSr: /kovac|kovač/i },
  { id: '29', enMustMatch: /kalemegdanska terasa/i, srMustMatch: /kalemegdanska terasa/i, deMustMatch: /kalemegdanska terasa/i, esMustMatch: /kalemegdanska terasa/i, ruMustMatch: /kalemegdanska terasa/i, zhMustMatch: /卡莱梅格丹露台/, forbiddenSr: /salasi/i },
  { id: '30', enMustMatch: /drvengrad/i, srMustMatch: /drvengrad/i, deMustMatch: /drvengrad/i, esMustMatch: /drvengrad/i, ruMustMatch: /дрвенград/i, zhMustMatch: /木头村|Drvengrad/, forbiddenSr: /nacionalni park tara/i },
  { id: '32', enMustMatch: /tara/i, srMustMatch: /tara/i, deMustMatch: /tara/i, esMustMatch: /tara/i, ruMustMatch: /тара/i, zhMustMatch: /塔拉国家公园/, forbiddenSr: /gardos|gardoš/i },
  { id: '33', enMustMatch: /tri sesira|tri šešira/i, srMustMatch: /tri sesira|tri šešira/i, deMustMatch: /tri sesira|tri šešira/i, esMustMatch: /tri sesira|tri šešira/i, ruMustMatch: /tri šešira|три шляпы/i, zhMustMatch: /三帽/, forbiddenSr: /leskovack/i },
  { id: '34', enMustMatch: /subotica/i, srMustMatch: /subotica/i, deMustMatch: /subotica/i, esMustMatch: /subotica/i, ruMustMatch: /суботиц/i, zhMustMatch: /苏博蒂察/, forbiddenSr: /golubac|golubač/i },
  { id: '36', enMustMatch: /kovacica|kovačica/i, srMustMatch: /kovacic|kovačic/i, deMustMatch: /kovacica|kovačica/i, esMustMatch: /kovacica|kovačica/i, ruMustMatch: /ковачиц/i, zhMustMatch: /柯瓦奇察/, forbiddenSr: /romuliana/i },
  { id: '37', enMustMatch: /ambar/i, srMustMatch: /ambar/i, deMustMatch: /ambar/i, esMustMatch: /ambar/i, ruMustMatch: /ambar/i, zhMustMatch: /Ambar/, forbiddenSr: /oplenac/i },
  { id: '42', enMustMatch: /salon 1905/i, srMustMatch: /salon 1905/i, deMustMatch: /salon 1905/i, esMustMatch: /salon 1905/i, ruMustMatch: /salon 1905/i, zhMustMatch: /Salon 1905/, forbiddenSr: /pazarski/i },
  { id: '44', enMustMatch: /sirogojno/i, srMustMatch: /sirogojno/i, deMustMatch: /sirogojno/i, esMustMatch: /sirogojno/i, ruMustMatch: /сирогойно/i, zhMustMatch: /斯罗格伊诺/, forbiddenSr: /lepenski/i },
  { id: '45', enMustMatch: /nis|niš/i, srMustMatch: /niska|niška/i, deMustMatch: /nis|niš/i, esMustMatch: /nis|niš/i, ruMustMatch: /нишск/i, zhMustMatch: /尼什要塞/, forbiddenSr: /djavolja|đavolja/i },
  { id: '46', enMustMatch: /resava/i, srMustMatch: /resavsk/i, deMustMatch: /resava/i, esMustMatch: /resava/i, ruMustMatch: /ресавск/i, zhMustMatch: /雷萨瓦洞穴/, forbiddenSr: /djerdap|đerdap/i },
  { id: '47', enMustMatch: /comunale/i, srMustMatch: /comunale/i, deMustMatch: /comunale/i, esMustMatch: /comunale/i, ruMustMatch: /comunale/i, zhMustMatch: /Comunale/, forbiddenSr: /dva jelena/i },
  { id: '48', enMustMatch: /lazarev/i, srMustMatch: /lazarev/i, deMustMatch: /lazarev/i, esMustMatch: /lazar/i, ruMustMatch: /лазар/i, zhMustMatch: /拉扎列夫/, forbiddenSr: /kovacic/i },
  { id: '52', enMustMatch: /pirot/i, srMustMatch: /pirot/i, deMustMatch: /pirot/i, esMustMatch: /pirot/i, ruMustMatch: /пирот/i, zhMustMatch: /皮罗特/, forbiddenSr: /zupa|župa/i },
  { id: '54', enMustMatch: /saint sava/i, srMustMatch: /svetog save/i, deMustMatch: /sava/i, esMustMatch: /san sava/i, ruMustMatch: /святого саввы/i, zhMustMatch: /圣萨瓦/, forbiddenSr: /subotic/i },
  { id: '55', enMustMatch: /sumadij|šumadij/i, srMustMatch: /sumadij|šumadij/i, deMustMatch: /sumadij|šumadij/i, esMustMatch: /sumadij|šumadij/i, ruMustMatch: /шумади/i, zhMustMatch: /舒马迪亚/, forbiddenSr: /carska bara/i },
  { id: '56', enMustMatch: /oplenac/i, srMustMatch: /oplenac/i, deMustMatch: /oplenac/i, esMustMatch: /oplenac/i, ruMustMatch: /опленац/i, zhMustMatch: /奥普莱纳茨/, forbiddenSr: /niska|niška/i },
  { id: '57', enMustMatch: /kopaonik/i, srMustMatch: /kopaonik/i, deMustMatch: /kopaonik/i, esMustMatch: /kopaonik/i, ruMustMatch: /копаоник/i, zhMustMatch: /科帕奥尼克/, forbiddenSr: /jerme/i },
  { id: '58', enMustMatch: /zemun/i, srMustMatch: /zemun/i, deMustMatch: /zemun/i, esMustMatch: /zemun/i, ruMustMatch: /земун/i, zhMustMatch: /泽蒙/, forbiddenSr: /bermet/i },
  { id: '62', enMustMatch: /carska bara/i, srMustMatch: /carska bara/i, deMustMatch: /carska bara/i, esMustMatch: /carska bara/i, ruMustMatch: /царска-бара/i, zhMustMatch: /沙皇沼泽/, forbiddenSr: /vratnjansk/i },
  { id: '63', enMustMatch: /rakija/i, srMustMatch: /rakij/i, deMustMatch: /rakija/i, esMustMatch: /rakija/i, ruMustMatch: /ракии/i, zhMustMatch: /拉基亚/, forbiddenSr: /spasic|spasić/i },
  { id: '67', enMustMatch: /pirot.*kilim/i, srMustMatch: /pirotsk.*cilim|pirotsk.*ćilim/i, deMustMatch: /pirot.*kelim/i, esMustMatch: /kilim.*pirot/i, ruMustMatch: /пиротск.*килим/i, zhMustMatch: /皮罗特基里姆/, forbiddenSr: /ravanica/i },
  { id: '70', enMustMatch: /guca|guča/i, srMustMatch: /guci|guči|guca|guča/i, deMustMatch: /guca|guča/i, esMustMatch: /guca|guča/i, ruMustMatch: /гуч/i, zhMustMatch: /古恰/, forbiddenSr: /hercegovina/i },
  { id: '72', enMustMatch: /salas|salaš/i, srMustMatch: /salas|salaš/i, deMustMatch: /salas|salaš/i, esMustMatch: /salas|salaš/i, ruMustMatch: /салаш/i, zhMustMatch: /农庄|Salaš/, forbiddenSr: /rogljevo/i },
  { id: '75', enMustMatch: /tara.*banjska stena/i, srMustMatch: /tar.*banjsk/i, deMustMatch: /tara.*banjska/i, esMustMatch: /tara.*banjska/i, ruMustMatch: /тар.*баньска/i, zhMustMatch: /塔拉.*巴尼斯卡/, forbiddenSr: /pirota/i },
  { id: '76', enMustMatch: /drina.*rafting/i, srMustMatch: /rafting.*drin/i, deMustMatch: /drina.*rafting/i, esMustMatch: /rafting.*drina/i, ruMustMatch: /рафтинг.*дрин/i, zhMustMatch: /德里纳河.*漂流/, forbiddenSr: /zlatiborski/i },
  { id: '77', enMustMatch: /durmitor/i, srMustMatch: /durmitor/i, deMustMatch: /durmitor/i, esMustMatch: /durmitor/i, ruMustMatch: /дурмитор/i, zhMustMatch: /杜米托尔/, forbiddenSr: /perkelt/i },
  { id: '78', enMustMatch: /fruska gora.*bike/i, srMustMatch: /e-bajk.*frusk/i, deMustMatch: /e-bike.*frusk/i, esMustMatch: /bicicleta.*frusk/i, ruMustMatch: /электровелосипед.*фрушк/i, zhMustMatch: /弗鲁什格拉.*电动单车/, forbiddenSr: /cvarci|čvarci/i },
  { id: '79', enMustMatch: /drina regatta/i, srMustMatch: /drinska regata/i, deMustMatch: /drina-regatta/i, esMustMatch: /regata del drina/i, ruMustMatch: /дринская регата/i, zhMustMatch: /德里纳河私人漂流/, forbiddenSr: /mantije/i },
  { id: '80', enMustMatch: /ada ciganlija/i, srMustMatch: /ada ciganlija/i, deMustMatch: /ada ciganlija/i, esMustMatch: /ada ciganlija/i, ruMustMatch: /ада-циганлия/i, zhMustMatch: /阿达齐甘利亚/, forbiddenSr: /sjenicki|sjenički/i },
  { id: '81', enMustMatch: /via ferrata kablar/i, srMustMatch: /via ferrata kablar/i, deMustMatch: /via ferrata kablar/i, esMustMatch: /via ferrata kablar|vía ferrata kablar/i, ruMustMatch: /виа феррата каблар/i, zhMustMatch: /卡布拉尔铁道攀登/, forbiddenSr: /homoljski/i },
  { id: '82', enMustMatch: /horseback.*zlatibor/i, srMustMatch: /jahanje.*zlatibor/i, deMustMatch: /reiten.*zlatibor/i, esMustMatch: /equitacion.*zlatibor|equitación.*zlatibor/i, ruMustMatch: /конные.*златибор/i, zhMustMatch: /兹拉蒂博尔.*骑马/, forbiddenSr: /sljivovica|šljivovica/i },
  { id: '84', enMustMatch: /kayaking.*belgrade/i, srMustMatch: /kajaking.*beograd/i, deMustMatch: /kajak.*belgrad/i, esMustMatch: /kayak.*belgrado/i, ruMustMatch: /каякинг.*белград/i, zhMustMatch: /贝尔格莱德.*皮划艇/, forbiddenSr: /negotinska/i },
  { id: '85', enMustMatch: /tara river rafting|splavarenje tarom/i, srMustMatch: /splavarenje tarom|rafting.*tar/i, deMustMatch: /splavarenje tarom|rafting.*tara/i, esMustMatch: /splavarenje tarom|rafting.*tara/i, ruMustMatch: /сплав.*тара|splavarenje tarom/i, zhMustMatch: /塔拉河.*漂流/, forbiddenSr: /vrsac|vršac/i },
  { id: '101', enMustMatch: /nisville|nišville/i, srMustMatch: /nisville|nišville/i, deMustMatch: /nisville|nišville/i, esMustMatch: /nisville|nišville/i, ruMustMatch: /nišville/i, zhMustMatch: /尼什维尔|Nišville/, forbiddenSr: /guca|guča/i },
];

const MOJIBAKE_RE = /Ä‡|ÄŤ|Ĺˇ|Ĺ˝|Ä‘|Ä\x90|KĂĽ|çš®|ĺˇ”|â€”|â€™|\uFFFD/;

function run() {
  console.log('=== IDEMO Recommendation Media & Translation Alignment Guard ===');

  // [1] Zero duplicate recommendation IDs
  const byId = new Map<string, (typeof INITIAL_RECOMMENDATIONS)[number]>();
  for (const rec of INITIAL_RECOMMENDATIONS) {
    assert.ok(!byId.has(rec.id), `Duplicate recommendation ID detected: ${rec.id}`);
    byId.set(rec.id, rec);
  }
  console.log(`[1] PASS: ${byId.size} unique Serbia recommendation IDs (0 duplicates)`);

  // [2] Zero orphan keys across all 5 canonical translation maps
  const langMaps = [
    ['sr', srCanonicalTranslations],
    ['zh', zhCanonicalTranslations],
    ['de', deCanonicalTranslations],
    ['ru', ruCanonicalTranslations],
    ['es', esCanonicalTranslations],
  ] as const;

  for (const [lang, map] of langMaps) {
    const orphans = Object.keys(map).filter((id) => !byId.has(id));
    assert.equal(orphans.length, 0, `Orphan ${lang} translation keys found: ${orphans.join(', ')}`);
  }
  console.log('[2] PASS: 0 orphan translation keys across sr/zh/de/ru/es');

  // [3] All 48 previously misaligned IDs verified across EN, SR, DE, ES, RU, ZH
  for (const rule of REPAIRED_48_ANCHORS) {
    const rec = byId.get(rule.id);
    assert.ok(rec, `Missing canonical recommendation ID ${rule.id}`);
    assert.match(fold(rec.title), rule.enMustMatch, `EN title mismatch on ID ${rule.id}: ${rec.title}`);

    const sr = rec.translations?.sr?.title || '';
    const de = rec.translations?.de?.title || '';
    const es = rec.translations?.es?.title || '';
    const ru = rec.translations?.ru?.title || '';
    const zh = rec.translations?.zh?.title || '';

    assert.match(fold(sr), rule.srMustMatch, `SR title misaligned on ID ${rule.id}: "${sr}" (EN: "${rec.title}")`);
    assert.match(fold(de), rule.deMustMatch, `DE title misaligned on ID ${rule.id}: "${de}" (EN: "${rec.title}")`);
    assert.match(fold(es), rule.esMustMatch, `ES title misaligned on ID ${rule.id}: "${es}" (EN: "${rec.title}")`);
    assert.match(ru.toLowerCase(), rule.ruMustMatch, `RU title misaligned on ID ${rule.id}: "${ru}" (EN: "${rec.title}")`);
    assert.match(zh, rule.zhMustMatch, `ZH title misaligned on ID ${rule.id}: "${zh}" (EN: "${rec.title}")`);

    if (rule.forbiddenSr) {
      assert.doesNotMatch(
        fold(sr),
        rule.forbiddenSr,
        `Forbidden legacy wrong-entity SR title reappeared on ID ${rule.id}: "${sr}"`
      );
    }
  }
  console.log(`[3] PASS: All ${REPAIRED_48_ANCHORS.length} previously corrupted IDs strictly aligned across EN/SR/DE/ES/RU/ZH`);

  // [4] Zero duplicate translated titles across distinct IDs within each locale
  for (const [lang, map] of langMaps) {
    const seenTitleToId = new Map<string, string>();
    for (const [id, entry] of Object.entries(map)) {
      const key = entry.title.trim().toLowerCase();
      assert.ok(key.length > 0, `Blank ${lang} title for ID ${id}`);
      const existing = seenTitleToId.get(key);
      assert.ok(
        !existing,
        `Duplicate ${lang} translated title "${entry.title}" shared by IDs ${existing} and ${id}`
      );
      seenTitleToId.set(key, id);
    }
  }
  // Verify ZH stutter typo cleanups
  assert.doesNotMatch(zhCanonicalTranslations['41'].title, /雪茄雪茄/, 'ZH ID 41 stutter typo regression');
  assert.doesNotMatch(zhCanonicalTranslations['83'].title, /骑行骑行/, 'ZH ID 83 stutter typo regression');
  console.log('[4] PASS: 0 duplicate translated titles across distinct IDs + ZH typo cleanups verified');

  // [5] Zero UTF-8 mojibake across all Serbia recommendations and translations
  for (const rec of INITIAL_RECOMMENDATIONS) {
    const fields = [rec.title, rec.shortDescription, rec.longDescription, rec.location];
    for (const val of fields) {
      assert.doesNotMatch(val || '', MOJIBAKE_RE, `UTF-8 mojibake detected in EN field on ID ${rec.id}: ${val}`);
    }
    if (rec.translations) {
      for (const [lang, t] of Object.entries(rec.translations)) {
        for (const val of [t?.title, t?.shortDescription, t?.longDescription, t?.location]) {
          assert.doesNotMatch(
            val || '',
            MOJIBAKE_RE,
            `UTF-8 mojibake detected in ${lang} translation on ID ${rec.id}: ${val}`
          );
        }
      }
    }
  }
  console.log('[5] PASS: 0 UTF-8 mojibake / replacement chars across all 192+ Serbia records & translations');

  // [6] Canonical media & screenshot-example regression checks (IDs 26, 81, 85)
  for (const [id, mediaPath] of Object.entries(CANONICAL_PRIMARY_MEDIA_MAP)) {
    const resolved = getDirectStaticImageUrl(mediaPath);
    assert.ok(
      resolved.startsWith('https://xapjtuvhrncxdlgqhckc.supabase.co/storage/v1/object/public/idemo-public-assets/'),
      `Canonical media for ID ${id} failed to resolve to Supabase CDN: ${mediaPath} -> ${resolved}`
    );
  }
  assert.ok(CANONICAL_PRIMARY_MEDIA_MAP['26'].includes('stara_planina'), 'ID 26 media must remain Stara Planina');
  assert.ok(CANONICAL_PRIMARY_MEDIA_MAP['81'].includes('via_ferrata_kablar'), 'ID 81 media must remain Via Ferrata Kablar');
  assert.ok(CANONICAL_PRIMARY_MEDIA_MAP['85'].includes('splavarenje_tarom'), 'ID 85 media must remain Tara River Rafting');
  console.log('[6] PASS: All CANONICAL_PRIMARY_MEDIA_MAP entries resolve to Supabase CDN & IDs 26/81/85 match photo + text');

  // [7] Supabase SSOT repair SQL & rollback integrity
  const forwardSqlPath = path.join(
    process.cwd(),
    'supabase/migrations/20261217020000_serbia_translation_id_misalignment_repair_ssot.sql'
  );
  const rollbackSqlPath = path.join(
    process.cwd(),
    'supabase/migrations/rollbacks/20261217020000_serbia_translation_id_misalignment_repair_ssot_rollback.sql'
  );
  assert.ok(fs.existsSync(forwardSqlPath), 'Missing forward SQL migration');
  assert.ok(fs.existsSync(rollbackSqlPath), 'Missing paired rollback SQL migration');

  const sql = fs.readFileSync(forwardSqlPath, 'utf8');
  assert.ok(sql.includes("UPPER(BTRIM(COALESCE(country_code, ''))) = 'RS'"), 'SQL must enforce explicit RS country isolation');
  assert.ok(sql.includes('title_sr = CASE'), 'SQL must sync top-level legacy title_sr column');
  assert.ok(sql.includes('short_description_sr = CASE'), 'SQL must sync top-level legacy short_description_sr column');
  assert.ok(sql.includes('long_description_sr = CASE'), 'SQL must sync top-level legacy long_description_sr column');
  assert.ok(sql.includes('location_sr = CASE'), 'SQL must sync top-level legacy location_sr column');
  assert.ok(!/SET[\s\S]*image_url\s*=/.test(sql), 'Principle 40 violation: translation repair SQL must NEVER mutate image_url');
  for (const rule of REPAIRED_48_ANCHORS) {
    assert.ok(sql.includes(`"${rule.id}": {`), `Forward SQL missing repaired source_id ${rule.id}`);
  }
  console.log('[7] PASS: Supabase SSOT repair SQL & rollback verified (explicit RS isolation, _sr column sync, 0 image mutations)');

  console.log('\nALL 7 ALIGNMENT & RECURRENCE-PREVENTION CHECKS PASSED.');
}

run();
