import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import * as serbiaMod from '../src/data/recommendations/serbia/index.ts';

interface ProviderContact {
  website: string | null;
  email: string | null;
  providerGroup: string;
  outreachNote?: string;
}

interface CommonsFastTrack {
  previewUrl: string;
  commonsTitle: string;
  commonsPageUrl: string;
  license: string;
  author: string;
  originalDimensions: string;
  sha256: string;
  editorialNotes: string;
}

const PROVIDER_CONTACTS: Record<string, ProviderContact> = {
  // Track D1 — Medical Clinics & Hospitals (13 items / 12 unique providers)
  'med-clinic-05': { website: 'https://www.divaclinic.com', email: 'kontakt@divaclinic.com', providerGroup: 'Diva Clinic Belgrade' },
  'med-clinic-02': { website: 'https://www.dr-colic.com', email: 'info@dr-colic.com', providerGroup: 'Bolnica Colić Belgrade' },
  'med-clinic-06': { website: 'https://www.svetivid.com', email: 'hospital@svetivid.com', providerGroup: 'Special Hospital Sveti Vid' },
  'med-clinic-07': { website: 'https://www.bolnicaprofesional.rs', email: 'kontakt@bolnicaprofesional.rs', providerGroup: 'Profesional Eye Hospital' },
  'med-clinic-08': { website: 'https://www.acibadembelmedic.rs', email: 'office@acibadembelmedic.rs', providerGroup: 'Acibadem Bel Medic (shared w/ med-clinic-03)' },
  'med-clinic-03': { website: 'https://www.acibadembelmedic.rs', email: 'office@acibadembelmedic.rs', providerGroup: 'Acibadem Bel Medic (shared w/ med-clinic-08)' },
  'med-clinic-15': { website: 'https://www.vrnjcispa.rs', email: 'info@vrnjcispa.rs', providerGroup: 'Special Hospital Merkur (Vrnjačka Banja)' },
  'med-clinic-01': { website: 'https://www.ordinacijacvejanovic.com', email: 'info@ordinacijacvejanovic.com', providerGroup: 'Cvejanović Dental Clinic' },
  'med-clinic-04': { website: 'https://www.ahtmethod.com', email: null, providerGroup: 'AHT Hair Restoration Clinic', outreachNote: 'Use official contact form on ahtmethod.com (no public press email indexed).' },
  'med-clinic-14': { website: 'https://www.poliklinikahuman.rs', email: 'info@poliklinikahuman.rs', providerGroup: 'Poliklinika Human (Niš)' },
  'med-clinic-10': { website: 'https://www.poliklinikaconsilium.com', email: 'info@poliklinikaconsilium.com', providerGroup: 'Poliklinika Consilium (Novi Sad)' },
  'med-clinic-11': { website: 'https://www.vidar.rs', email: 'info@vidar.rs', providerGroup: 'Vidar Orasis Swiss Eye Hospital' },
  '24': { website: 'https://www.cigota.rs', email: 'office@cigota.rs', providerGroup: 'Special Hospital Čigota (shared w/ 88)' },

  // Track D2 — Medical Packages & Category Cards (5 items)
  '35': { website: null, email: null, providerGroup: 'Multi-Provider Category Card (Belgrade Regenerative Clinics)', outreachNote: 'General category card (not a single clinic). Either use an approved Belgrade partner clinic photo OR reclassify to Class A editorial non-clinical wellness architecture.' },
  '94': { website: null, email: null, providerGroup: 'Multi-Region Package (Serbian Thermal Spa Grand Tour)', outreachNote: 'Multi-spa package (not a single clinic). Either source from Merkur/Prolom/Sokobanja press kit OR reclassify to Class A editorial historic thermal pavilion.' },
  '92': { website: 'https://prolombanja.com', email: 'info@prolombanja.com', providerGroup: 'Prolom Banja / Hotel Radan' },
  '88': { website: 'https://www.cigota.rs', email: 'office@cigota.rs', providerGroup: 'Special Hospital Čigota (shared w/ 24)' },
  '90': { website: 'https://sokobanja.rs', email: 'tic@tosokobanja.rs', providerGroup: 'Tourism Organization Sokobanja / Amam' },

  // Track D3 — Named Rural / Ethno Estates (6 active items; 156 Perkov Salaš locked KEEP_AS_IS)
  '159': { website: 'https://katai.rs', email: 'info@katai.rs', providerGroup: 'Salaš Katai (Mali Iđoš)' },
  '157': { website: 'https://suncanareka.rs', email: 'sales@suncanareka.rs', providerGroup: 'Sunčana Reka Ethno Complex' },
  '162': { website: 'https://etnoselo-vk.rs', email: 'recepcija@etnoselo-vk.rs', providerGroup: 'Vrdnička Kula Ethno Village' },
  '163': { website: 'https://zornicakuca.rs', email: 'info@zornicakuca.rs', providerGroup: 'Zornića Kuća (Baćevac)' },
  '164': { website: 'https://gostoljublje.com', email: 'rezervacija@gostoljublje.com', providerGroup: 'Gostoljublje Rural Household' },
  '155': { website: 'https://majkinsalas.co.rs', email: 'majkinsalas@gmail.com', providerGroup: 'Majkin Salaš (Palić)' },

  // Track D4 — Public Cultural Venues, Festivals & Private Hospitality (12 items)
  '69': { website: 'https://www.snp.org.rs', email: null, providerGroup: 'Serbian National Theatre (Novi Sad)', outreachNote: 'Verified Wikimedia Commons CC BY 3.0 architectural photo available for immediate fast-track approval, or request twilight press kit via snp.org.rs.' },
  '68': { website: 'https://festival.bitef.rs', email: 'blagajna@bitef.rs', providerGroup: 'Bitef Theatre & Festival', outreachNote: 'Request press/PR contact via festival.bitef.rs or blagajna@bitef.rs.' },
  '71': { website: 'https://bjf.rs', email: null, providerGroup: 'Belgrade Jazz Festival (Dom omladine Beograda)', outreachNote: 'Managed via Dom omladine Beograda press office (bjf.rs).' },
  '65': { website: 'https://expobelgrade2027.org', email: 'info@expobelgrade2027.org', providerGroup: 'EXPO 2027 Belgrade' },
  'rec-draft-zestival-uzice': { website: 'https://turizamuzica.org.rs', email: 'toursuzice@mts.rs', providerGroup: 'Tourism Organization of Užice (Žestival)' },
  '101': { website: 'https://nisville.com', email: 'nisville@nisville.com', providerGroup: 'Nišville Jazz Festival' },
  '70': { website: 'https://guca.rs', email: 'info@guca.rs', providerGroup: 'Guča Trumpet Festival' },
  '102': { website: 'https://belgradebeerfest.com', email: 'office@belgradebeerfest.com', providerGroup: 'Belgrade Beer Fest' },
  '39': { website: null, email: null, providerGroup: 'Hype Belgrade (Sava Riverfront)', outreachNote: 'Private club — outreach via direct venue concierge / Instagram / phone, or retain interim 63/100 asset.' },
  '31': { website: 'https://drugstorebeograd.com', email: null, providerGroup: 'Drugstore Belgrade', outreachNote: 'Current image scores 81/100; official venue press photo can be requested via drugstorebeograd.com contact channels or retained as-is.' },
  '11': { website: 'https://www.destilerijazaric.com', email: 'info@destilerijazaric.com', providerGroup: 'Distillery Zarić (Kosjerić)' },
  '41': { website: null, email: null, providerGroup: 'Humska Cigar Lounge (Belgrade)', outreachNote: 'ALERT: No active official press directory found under "Humska Cigar Lounge". Review whether to retain current 78/100 image, update venue partner, or retire.' },
};

function sha256File(relPath: string): string {
  const full = path.resolve(relPath);
  if (!fs.existsSync(full)) return '';
  return crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
}

const COMMONS_FAST_TRACKS: Record<string, CommonsFastTrack> = {
  '162': {
    previewUrl: '/docs/audits/phase2c/class_d/previews/cd_162_vrdnicka_kula_commons_v1.webp',
    commonsTitle: 'File:Etno naselje Vrdnička kula 009.jpg',
    commonsPageUrl: 'https://commons.wikimedia.org/wiki/File:Etno_naselje_Vrdni%C4%8Dka_kula_009.jpg',
    license: 'CC BY-SA 4.0',
    author: 'Wikimedia Commons contributor (verified metadata)',
    originalDimensions: '4272×2848 → 1600×1200 (4:3)',
    sha256: sha256File('docs/audits/phase2c/class_d/previews/cd_162_vrdnicka_kula_commons_v1.webp'),
    editorialNotes: 'Authentic daylight photograph of Vrdnička Kula Ethno Village’s real handcrafted timber bungalows set against lush Fruška Gora hillside forest. Pure 4:3 darkroom crop & gentle contrast calibration — zero AI generation.',
  },
  '69': {
    previewUrl: '/docs/audits/phase2c/class_d/previews/cd_69_snp_novi_sad_commons_v1.webp',
    commonsTitle: 'File:Srpsko narodno pozorište - panoramio.jpg',
    commonsPageUrl: 'https://commons.wikimedia.org/wiki/File:Srpsko_narodno_pozori%C5%A1te_-_panoramio.jpg',
    license: 'CC BY 3.0',
    author: 'Wikimedia Commons / Panoramio contributor (verified metadata)',
    originalDimensions: '3264×2448 → 1600×1200 (4:3)',
    sha256: sha256File('docs/audits/phase2c/class_d/previews/cd_69_snp_novi_sad_commons_v1.webp'),
    editorialNotes: 'Authentic daylight architectural photograph of the real white-marble Serbian National Theatre (Srpsko narodno pozorište) facade in Novi Sad under clear sky, with subtle shadow lift for outdoor mobile readability — zero AI generation.',
  },
};

function getTrack(id: string, category: string): { code: 'D1' | 'D2' | 'D3' | 'D4'; label: string } {
  if (id.startsWith('med-clinic-') || id === '24') {
    return { code: 'D1', label: 'D1 · Medical Clinics & Hospitals (Medical Policy Mandate)' };
  }
  if (['35', '94', '92', '88', '90'].includes(id) || category.includes('Medical')) {
    return { code: 'D2', label: 'D2 · Medical Packages & Category Cards' };
  }
  if (['159', '157', '162', '163', '164', '155'].includes(id)) {
    return { code: 'D3', label: 'D3 · Named Rural & Ethno Estates (156 Perkov Salaš Locked As-Is)' };
  }
  return { code: 'D4', label: 'D4 · Cultural Venues, Festivals & Private Hospitality' };
}

function escapeHtml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildSrEmail(name: string, id: string, brief: string): string {
  return `Predmet: IDEMO Srbija — Zahtev za zvanične fotografije: ${name} (${id})

Poštovani,

IDEMO je kurirana digitalna platforma i concierge vodič za putovanja kroz Srbiju, namenjena domaćim i međunarodnim gostima koji traže proverene destinacije, klinike, etno-domaćinstva i kulturne događaje.

Vaš objekat / ustanova (${name}) uvršten(a) je u našu zvaničnu selekciju za Srbiju. Da bismo gostima predstavili isključivo verodostojan prikaz Vašeg realnog ambijenta, ljubazno Vas molimo da nam na office@idemo.group pošaljete 2 do 3 zvanične horizontalne fotografije u visokoj rezoluciji (min. 1600x1200 px, bez vodenih žigova i teksta):

Preporučeni kadrovi: ${brief}

Molimo Vas da u odgovoru dodate kratku saglasnost:
"Potvrđujemo da smo nosioci prava nad dostavljenim fotografijama i dajemo platformi IDEMO neisključivu, besplatnu saglasnost za njihovu uređivačku objavu u IDEMO aplikaciji i web vodičima za Srbiju, uz navođenje našeg zvaničnog naziva."

Srdačan pozdrav,
IDEMO Editorial & Curation Team
office@idemo.group`;
}

function buildEnEmail(name: string, id: string, brief: string): string {
  return `Subject: IDEMO Serbia — Official Press Photography Request: ${name} (${id})

Dear Team,

IDEMO is a curated travel and concierge guide to Serbia for international and regional visitors seeking verified clinics, rural estates, venues, and cultural experiences.

${name} is featured in our curated Serbia collection. In keeping with our strict authenticity policy, we kindly request 2-3 official high-resolution horizontal photographs (minimum 1600x1200 px, natural light, no watermarks or text overlays) sent to office@idemo.group:

Requested Shots: ${brief}

Please include this one-line confirmation in your reply:
"We confirm that we hold rights to the attached photographs and grant IDEMO a non-exclusive, royalty-free license to publish them editorially across the IDEMO mobile app and web travel guides with attribution to our official name."

Warm regards,
IDEMO Editorial & Curation Team
office@idemo.group`;
}

function main() {
  const p2a = JSON.parse(fs.readFileSync('docs/audits/phase2a/phase2a_109_reclassification.json', 'utf8'));
  const classD = p2a.items.filter((x: any) => x.recommendedMethodCode === 'D');

  const p1bMap = new Map<string, any>();
  for (const f of ['batch1', 'batch2', 'batch3', 'batch4']) {
    const raw = JSON.parse(fs.readFileSync(`docs/audits/phase1b/${f}_editorial_results.json`, 'utf8'));
    const arr = raw.evaluations || raw.items || raw.results || (Array.isArray(raw) ? raw : []);
    for (const x of arr) {
      p1bMap.set(String(x.id || x.recommendationId), { ...x, _batch: f });
    }
  }

  const recs = (Object.values(serbiaMod).find((v) => Array.isArray(v)) as any[]) || [];

  const priorityRank: Record<string, number> = { 'P1-CRITICAL': 1, 'P2-HIGH': 2, 'P3-MEDIUM': 3 };
  const trackOrder: Record<string, number> = { D1: 1, D2: 2, D3: 3, D4: 4 };

  const enriched = classD.map((item: any) => {
    const id = String(item.recommendationId);
    const p1b = p1bMap.get(id) || {};
    const rec = recs.find((r) => String(r.id) === id);
    const contact = PROVIDER_CONTACTS[id] || { website: rec?.website || null, email: null, providerGroup: item.name };
    const track = getTrack(id, String(item.category || ''));
    const commons = COMMONS_FAST_TRACKS[id] || null;
    const brief = p1b?.replacement?.briefDetails || item.recommendedComposition || item.requiredReferencePhotographs;
    const visualCritique = p1b?.visualCritique || item.criticalAuthenticityConstraints;

    return {
      id,
      name: item.name,
      category: item.category,
      location: rec?.location || 'Serbia',
      trackCode: track.code,
      trackLabel: track.label,
      priority: item.priority,
      phase1Score: item.phase1Score,
      currentFilename: item.currentFilename,
      currentDimensions: item.currentDimensions,
      currentPreviewUrl: item.referencePreviewUrl,
      visualCritique,
      authenticityConstraint: item.criticalAuthenticityConstraints,
      brief,
      requiredAspectRatio: item.requiredAspectRatio || '4:3 (1600x1200)',
      website: contact.website,
      email: contact.email,
      providerGroup: contact.providerGroup,
      outreachNote: contact.outreachNote || null,
      commonsFastTrack: commons,
      uploadFolder: `docs/audits/phase2c/class_d/provider_uploads/${id}/`,
      srEmail: buildSrEmail(item.name, id, brief),
      enEmail: buildEnEmail(item.name, id, brief),
      medicalMandate: track.code === 'D1' || track.code === 'D2',
    };
  });

  enriched.sort((a: any, b: any) => {
    const td = trackOrder[a.trackCode] - trackOrder[b.trackCode];
    if (td !== 0) return td;
    const pd = (priorityRank[a.priority] || 9) - (priorityRank[b.priority] || 9);
    if (pd !== 0) return pd;
    return a.phase1Score - b.phase1Score;
  });

  const outDir = 'docs/audits/phase2c/class_d';
  fs.mkdirSync(outDir, { recursive: true });

  // 1. Write machine-readable JSON register
  const uniqueGroups = new Set(enriched.map((x: any) => x.providerGroup));
  const register = {
    phase: 'PHASE_2C_CLASS_D_OFFICIAL_PROVIDER_REGISTER',
    generatedAt: new Date().toISOString(),
    governanceStatus: 'PENDING_CREATOR_DECISIONS_AND_OUTREACH',
    approvingHuman: 'Creator (office@idemo.group)',
    explicitApprovalRequired: true,
    publicationAuthorised: false,
    excludedByCreatorOverride: [
      {
        id: '156',
        name: 'Perkov Salaš (Neradin / Fruška Gora)',
        decision: 'KEEP_AS_IS',
        canonicalUrl: '/src/assets/images/perkov_salas_neradin.jpg',
        directive: 'Creator explicitly instructed to keep 156 Perkov Salaš as is when initiating Class D.',
      },
    ],
    counts: {
      activeClassDItems: enriched.length,
      uniqueOutreachGroups: uniqueGroups.size,
      byTrack: {
        D1_medicalClinics: enriched.filter((x: any) => x.trackCode === 'D1').length,
        D2_medicalPackages: enriched.filter((x: any) => x.trackCode === 'D2').length,
        D3_ruralEthno: enriched.filter((x: any) => x.trackCode === 'D3').length,
        D4_culturalHospitality: enriched.filter((x: any) => x.trackCode === 'D4').length,
      },
      byPriority: {
        'P1-CRITICAL': enriched.filter((x: any) => x.priority === 'P1-CRITICAL').length,
        'P2-HIGH': enriched.filter((x: any) => x.priority === 'P2-HIGH').length,
        'P3-MEDIUM': enriched.filter((x: any) => x.priority === 'P3-MEDIUM').length,
      },
      verifiedEmailsReady: enriched.filter((x: any) => Boolean(x.email)).length,
      verifiedCommonsFastTracks: enriched.filter((x: any) => Boolean(x.commonsFastTrack)).length,
    },
    items: enriched,
  };
  fs.writeFileSync(path.join(outDir, 'phase2c_class_d_register.json'), JSON.stringify(register, null, 2));

  // 2. Write CSV outreach tracker
  const csvHeaders = [
    'ID',
    'Track',
    'Priority',
    'Phase1Score',
    'Name',
    'Location',
    'ProviderGroup',
    'Website',
    'VerifiedEmail',
    'CommonsFastTrack',
    'CurrentFilename',
    'CurrentDimensions',
    'UploadFolder',
    'Status',
  ];
  const csvEscape = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csvRows = [
    csvHeaders.join(','),
    ...enriched.map((x: any) =>
      [
        x.id,
        x.trackCode,
        x.priority,
        x.phase1Score,
        x.name,
        x.location,
        x.providerGroup,
        x.website || '',
        x.email || '',
        x.commonsFastTrack ? `${x.commonsFastTrack.commonsTitle} (${x.commonsFastTrack.license})` : '',
        x.currentFilename,
        x.currentDimensions,
        x.uploadFolder,
        'PENDING_CREATOR_TRIAGE',
      ]
        .map(csvEscape)
        .join(','),
    ),
  ];
  fs.writeFileSync(path.join(outDir, 'phase2c_class_d_outreach_tracker.csv'), csvRows.join('\n') + '\n');

  // 3. Write interactive HTML Visual Approval & Outreach Board
  const cardsHtml = enriched
    .map((item: any, idx: number) => {
      const hasCommons = Boolean(item.commonsFastTrack);
      const mailtoHref = item.email
        ? `mailto:${encodeURIComponent(item.email)}?subject=${encodeURIComponent(`IDEMO Serbia — Official Photography Request: ${item.name} (${item.id})`)}&body=${encodeURIComponent(item.srEmail + '\n\n---\n\n' + item.enEmail)}`
        : '';

      const mediaGrid = hasCommons
        ? `
          <div class="media-grid two-col">
            <div class="media-box">
              <div class="media-label">CURRENT LIVE ASSET · Score ${item.phase1Score}/100 (${escapeHtml(item.currentDimensions)})</div>
              <img src="${escapeHtml(item.currentPreviewUrl)}" alt="${escapeHtml(item.name)} current" loading="lazy" />
              <div class="media-foot">${escapeHtml(item.currentFilename)}</div>
            </div>
            <div class="media-box commons-box">
              <div class="media-label commons-label">VERIFIED COMMONS FAST-TRACK · ${escapeHtml(item.commonsFastTrack.license)} (1600×1200 WebP)</div>
              <img src="${escapeHtml(item.commonsFastTrack.previewUrl)}" alt="${escapeHtml(item.name)} commons candidate" loading="lazy" />
              <div class="media-foot">
                <a href="${escapeHtml(item.commonsFastTrack.commonsPageUrl)}" target="_blank" rel="noopener">${escapeHtml(item.commonsFastTrack.commonsTitle)}</a> · SHA-256: <code>${item.commonsFastTrack.sha256.slice(0, 12)}…</code>
              </div>
            </div>
          </div>`
        : `
          <div class="media-grid one-col">
            <div class="media-box">
              <div class="media-label">CURRENT LIVE ASSET · Score ${item.phase1Score}/100 (${escapeHtml(item.currentDimensions)})</div>
              <img src="${escapeHtml(item.currentPreviewUrl)}" alt="${escapeHtml(item.name)} current" loading="lazy" />
              <div class="media-foot">${escapeHtml(item.currentFilename)}</div>
            </div>
            <div class="brief-panel">
              <div class="brief-kicker">${item.medicalMandate ? 'MEDICAL POLICY MANDATE · OFFICIAL PROVIDER PHOTO REQUIRED' : 'OFFICIAL PROVIDER / HOST PHOTO BRIEF'}</div>
              <p class="brief-text">${escapeHtml(item.brief)}</p>
              <div class="contact-box">
                <div><strong>Provider Group:</strong> ${escapeHtml(item.providerGroup)}</div>
                <div><strong>Website:</strong> ${item.website ? `<a href="${escapeHtml(item.website)}" target="_blank" rel="noopener">${escapeHtml(item.website)}</a>` : '<span class="muted">None on file</span>'}</div>
                <div><strong>Verified Email:</strong> ${item.email ? `<code>${escapeHtml(item.email)}</code>` : '<span class="muted">Use website contact form / direct outreach</span>'}</div>
                <div><strong>Upload Drop Folder:</strong> <code>${escapeHtml(item.uploadFolder)}</code></div>
              </div>
              ${item.outreachNote ? `<div class="note-banner">${escapeHtml(item.outreachNote)}</div>` : ''}
            </div>
          </div>`;

      return `
      <article class="card" data-id="${escapeHtml(item.id)}" data-track="${item.trackCode}" data-priority="${item.priority}" data-commons="${hasCommons ? '1' : '0'}" data-sha="${hasCommons ? item.commonsFastTrack.sha256 : ''}">
        <div class="card-head">
          <div>
            <div class="meta-row">
              <span class="badge track-${item.trackCode}">${item.trackCode}</span>
              <span class="badge prio-${item.priority}">${item.priority}</span>
              <span class="badge id-badge">#${String(idx + 1).padStart(2, '0')} · ${escapeHtml(item.id)}</span>
              ${hasCommons ? '<span class="badge commons-badge">COMMONS FAST-TRACK READY</span>' : ''}
              ${item.medicalMandate ? '<span class="badge med-badge">NO AI CLINIC FABRICATION</span>' : ''}
            </div>
            <h2 class="card-title">${escapeHtml(item.name)}</h2>
            <div class="card-sub">${escapeHtml(item.location)} · ${escapeHtml(item.category)}</div>
          </div>
          <div class="score-pill">P1 Score <strong>${item.phase1Score}/100</strong></div>
        </div>

        ${mediaGrid}

        <div class="critique-row">
          <div><strong>Phase 1B Visual Critique:</strong> ${escapeHtml(item.visualCritique)}</div>
          <div class="constraint-line"><strong>Authenticity Constraint:</strong> ${escapeHtml(item.authenticityConstraint)}</div>
          ${hasCommons ? `<div class="constraint-line"><strong>Commons Editorial Note:</strong> ${escapeHtml(item.commonsFastTrack.editorialNotes)} · <strong>Provider Contact:</strong> ${item.website ? `<a href="${escapeHtml(item.website)}" target="_blank" rel="noopener">${escapeHtml(item.website)}</a>` : 'N/A'} ${item.email ? `(${escapeHtml(item.email)})` : ''}</div>` : ''}
        </div>

        <div class="outreach-bar">
          <button type="button" class="btn-util" data-copy-sr="${escapeHtml(item.id)}">Copy SR Email</button>
          <button type="button" class="btn-util" data-copy-en="${escapeHtml(item.id)}">Copy EN Email</button>
          ${mailtoHref ? `<a class="btn-util btn-link" href="${escapeHtml(mailtoHref)}">Open Mailto (${escapeHtml(item.email)})</a>` : ''}
          ${item.website ? `<a class="btn-util btn-link" href="${escapeHtml(item.website)}" target="_blank" rel="noopener">Visit Official Site ↗</a>` : ''}
        </div>

        <div class="decision-bar">
          <div class="decision-buttons">
            ${hasCommons ? `<button type="button" class="btn-act" data-decision="APPROVE_COMMONS">✓ APPROVE COMMONS PHOTO</button>` : ''}
            <button type="button" class="btn-act" data-decision="QUEUE_OUTREACH">✉ QUEUE OFFICIAL OUTREACH</button>
            <button type="button" class="btn-act" data-decision="KEEP_ORIGINAL">↺ KEEP ORIGINAL AS-IS</button>
            ${!item.medicalMandate || item.id === '35' || item.id === '94' ? `<button type="button" class="btn-act" data-decision="RECLASSIFY_CLASS_A">◈ RECLASSIFY TO CLASS A PHOTO</button>` : ''}
            <button type="button" class="btn-act" data-decision="FLAG_REVIEW">⚑ PAUSE / REVIEW LISTING</button>
          </div>
          <div class="comment-wrap">
            <input type="text" class="comment-input" placeholder="Optional Creator note (e.g. own photo coming, partner name, retire listing)..." />
            <span class="status-tag" data-status-for="${escapeHtml(item.id)}">PENDING</span>
          </div>
        </div>
      </article>`;
    })
    .join('\n');

  const emailMapObj: Record<string, { sr: string; en: string; email: string | null; providerGroup: string; sha256: string | null }> = {};
  for (const x of enriched) {
    emailMapObj[x.id] = {
      sr: x.srEmail,
      en: x.enEmail,
      email: x.email,
      providerGroup: x.providerGroup,
      sha256: x.commonsFastTrack ? x.commonsFastTrack.sha256 : null,
    };
  }

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>IDEMO Serbia · Phase 2C Class D — Official Provider Acquisition & Decision Board</title>
  <style>
    :root {
      --bg: #f6f3ee;
      --paper: #ffffff;
      --ink: #1a1816;
      --muted: #665f56;
      --border: #e3dcd1;
      --oxblood: #800020;
      --forest: #1f513b;
      --amber: #8a5a14;
      --slate: #334155;
      --crimson: #991b1b;
    }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: var(--bg); color: var(--ink); line-height: 1.45; }
    .topbar { position: sticky; top: 0; z-index: 30; background: rgba(255,255,255,0.96); backdrop-filter: blur(8px); border-bottom: 1px solid var(--border); padding: 14px 20px; }
    .topbar-inner { max-width: 1320px; margin: 0 auto; display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; }
    .brand h1 { margin: 0; font-size: 18px; letter-spacing: 0.02em; color: var(--oxblood); text-transform: uppercase; }
    .brand p { margin: 2px 0 0; font-size: 12px; color: var(--muted); }
    .stats { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .stat-chip { background: var(--bg); border: 1px solid var(--border); border-radius: 6px; padding: 6px 10px; font-size: 12px; font-weight: 600; }
    .export-btn { background: var(--oxblood); color: #fff; border: none; border-radius: 6px; padding: 10px 14px; font-size: 13px; font-weight: 700; cursor: pointer; }
    .export-btn:hover { opacity: 0.92; }
    .secondary-btn { background: #fff; color: var(--ink); border: 1px solid var(--border); border-radius: 6px; padding: 9px 12px; font-size: 12px; font-weight: 600; cursor: pointer; }
    .secondary-btn:hover { background: var(--bg); }
    .container { max-width: 1320px; margin: 20px auto 60px; padding: 0 20px; }
    .exception-banner { background: #eef6f1; border: 1px solid #b9dac7; border-left: 4px solid var(--forest); border-radius: 8px; padding: 12px 16px; margin-bottom: 16px; font-size: 13px; }
    .controls { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px; align-items: center; justify-content: space-between; }
    .filter-group { display: flex; flex-wrap: wrap; gap: 6px; }
    .filter-btn { background: var(--paper); border: 1px solid var(--border); border-radius: 6px; padding: 7px 11px; font-size: 12px; font-weight: 600; cursor: pointer; color: var(--ink); }
    .filter-btn.active { background: var(--ink); color: #fff; border-color: var(--ink); }
    .card { background: var(--paper); border: 1px solid var(--border); border-radius: 12px; padding: 18px; margin-bottom: 18px; box-shadow: 0 1px 3px rgba(0,0,0,0.03); }
    .card.hidden { display: none; }
    .card-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 12px; }
    .meta-row { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; }
    .badge { font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 4px; letter-spacing: 0.03em; }
    .track-D1 { background: #fdecec; color: #8c1d18; }
    .track-D2 { background: #fef3e2; color: #8a5a14; }
    .track-D3 { background: #eaf4ee; color: #1f513b; }
    .track-D4 { background: #edf2f7; color: #1e3a5f; }
    .prio-P1-CRITICAL { background: #991b1b; color: #fff; }
    .prio-P2-HIGH { background: #b45309; color: #fff; }
    .prio-P3-MEDIUM { background: #475569; color: #fff; }
    .id-badge { background: var(--bg); color: var(--ink); border: 1px solid var(--border); }
    .commons-badge { background: #1f513b; color: #fff; }
    .med-badge { background: #3b0a17; color: #fff; }
    .card-title { margin: 0; font-size: 18px; }
    .card-sub { font-size: 13px; color: var(--muted); margin-top: 2px; }
    .score-pill { background: var(--bg); border: 1px solid var(--border); border-radius: 6px; padding: 6px 10px; font-size: 12px; white-space: nowrap; }
    .media-grid { display: grid; gap: 14px; margin-bottom: 12px; }
    .media-grid.two-col { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .media-grid.one-col { grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); }
    @media (max-width: 860px) { .media-grid.two-col, .media-grid.one-col { grid-template-columns: 1fr; } }
    .media-box { border: 1px solid var(--border); border-radius: 8px; overflow: hidden; background: #161412; display: flex; flex-direction: column; }
    .commons-box { border-color: var(--forest); border-width: 2px; }
    .media-label { background: #221f1c; color: #f5efe6; font-size: 11px; font-weight: 700; padding: 7px 10px; letter-spacing: 0.03em; }
    .commons-label { background: var(--forest); }
    .media-box img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; display: block; background: #161412; }
    .media-foot { background: #faf8f5; color: var(--muted); font-size: 11px; padding: 7px 10px; border-top: 1px solid var(--border); word-break: break-word; }
    .brief-panel { background: #faf8f4; border: 1px solid var(--border); border-radius: 8px; padding: 14px; display: flex; flex-direction: column; justify-content: space-between; gap: 10px; }
    .brief-kicker { font-size: 11px; font-weight: 800; letter-spacing: 0.05em; color: var(--oxblood); }
    .brief-text { margin: 0; font-size: 13px; color: var(--ink); }
    .contact-box { background: #fff; border: 1px solid var(--border); border-radius: 6px; padding: 10px 12px; font-size: 12px; display: grid; gap: 4px; }
    .contact-box a { color: var(--oxblood); text-decoration: none; font-weight: 600; }
    .contact-box code { background: var(--bg); padding: 1px 5px; border-radius: 3px; font-size: 11px; }
    .note-banner { background: #fff8eb; border: 1px solid #ecd4a1; color: #6e450c; border-radius: 6px; padding: 8px 10px; font-size: 12px; }
    .critique-row { background: #fcfbf9; border: 1px solid var(--border); border-radius: 8px; padding: 10px 12px; font-size: 12.5px; margin-bottom: 12px; }
    .constraint-line { margin-top: 6px; color: var(--muted); }
    .outreach-bar { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
    .btn-util { background: #fff; border: 1px solid var(--border); color: var(--ink); border-radius: 6px; padding: 7px 11px; font-size: 12px; font-weight: 600; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; }
    .btn-util:hover { background: var(--bg); border-color: #c5baaa; }
    .btn-link { color: var(--oxblood); }
    .decision-bar { border-top: 1px solid var(--border); padding-top: 12px; display: flex; flex-direction: column; gap: 10px; }
    .decision-buttons { display: flex; flex-wrap: wrap; gap: 8px; }
    .btn-act { min-height: 40px; padding: 8px 13px; border-radius: 6px; border: 1px solid var(--border); background: #fff; color: var(--ink); font-size: 12px; font-weight: 700; cursor: pointer; transition: all 0.12s ease; }
    .btn-act:hover { background: var(--bg); }
    .btn-act.active-APPROVE_COMMONS { background: var(--forest); color: #fff; border-color: var(--forest); }
    .btn-act.active-QUEUE_OUTREACH { background: var(--oxblood); color: #fff; border-color: var(--oxblood); }
    .btn-act.active-KEEP_ORIGINAL { background: var(--slate); color: #fff; border-color: var(--slate); }
    .btn-act.active-RECLASSIFY_CLASS_A { background: var(--amber); color: #fff; border-color: var(--amber); }
    .btn-act.active-FLAG_REVIEW { background: var(--crimson); color: #fff; border-color: var(--crimson); }
    .comment-wrap { display: flex; gap: 10px; align-items: center; }
    .comment-input { flex: 1; padding: 8px 10px; border: 1px solid var(--border); border-radius: 6px; font-size: 12.5px; }
    .status-tag { font-size: 11px; font-weight: 800; padding: 5px 10px; border-radius: 5px; background: var(--bg); color: var(--muted); white-space: nowrap; }
    .status-tag.decided { background: var(--ink); color: #fff; }
    .muted { color: var(--muted); }
    .toast { position: fixed; bottom: 20px; right: 20px; background: var(--ink); color: #fff; padding: 10px 14px; border-radius: 8px; font-size: 13px; font-weight: 600; opacity: 0; pointer-events: none; transition: opacity 0.2s; z-index: 90; }
    .toast.show { opacity: 1; }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <div class="brand">
        <h1>IDEMO Serbia · Phase 2C Class D — Official Provider Acquisition Board</h1>
        <p>36 Active Provider-Media Items · Approving Human: Creator (office@idemo.group) · Principle 40 Governed (No Live Changes Until Approved)</p>
      </div>
      <div class="stats">
        <span class="stat-chip" id="stat-decided">Decided: 0 / 36</span>
        <span class="stat-chip" id="stat-commons">Commons Fast-Track: 0 / 2</span>
        <span class="stat-chip" id="stat-outreach">Outreach Queued: 0</span>
        <button type="button" class="secondary-btn" id="btn-queue-all-p1">Queue All P1-Critical Outreach</button>
        <button type="button" class="export-btn" id="btn-export">Export Creator Decisions JSON</button>
      </div>
    </div>
  </header>

  <main class="container">
    <div class="exception-banner">
      <strong>Creator Exception Recorded:</strong> <code>156</code> <strong>Perkov Salaš (Neradin / Fruška Gora)</strong> is locked as <strong>KEEP_AS_IS</strong> per Creator directive (excluded from Class D outreach; canonical asset <code>/src/assets/images/perkov_salas_neradin.jpg</code> strictly untouched).<br/>
      <strong>How to use this board:</strong> (1) Review the <strong>2 Verified Commons Fast-Tracks</strong> (<code>162</code> Vrdnička Kula &amp; <code>69</code> Serbian National Theatre) for optional immediate publication; (2) Use <strong>Copy SR/EN Email</strong> or <strong>Open Mailto</strong> to request official press kits from clinics/estates/festivals (all replies to <code>office@idemo.group</code>); (3) Mark your decision on each item and click <strong>Export Creator Decisions JSON</strong>.
    </div>

    <div class="controls">
      <div class="filter-group" id="track-filters">
        <button type="button" class="filter-btn active" data-filter="ALL">All (36)</button>
        <button type="button" class="filter-btn" data-filter="COMMONS">Commons Fast-Track (2)</button>
        <button type="button" class="filter-btn" data-filter="P1">P1-Critical (17)</button>
        <button type="button" class="filter-btn" data-filter="D1">D1 Medical Clinics (13)</button>
        <button type="button" class="filter-btn" data-filter="D2">D2 Medical Packages (5)</button>
        <button type="button" class="filter-btn" data-filter="D3">D3 Rural Estates (6)</button>
        <button type="button" class="filter-btn" data-filter="D4">D4 Culture &amp; Nightlife (12)</button>
      </div>
      <div class="filter-group">
        <a class="filter-btn" href="/docs/audits/phase2c/class_d/phase2c_class_d_outreach_tracker.csv" download style="text-decoration:none;">Download Outreach CSV</a>
        <a class="filter-btn" href="/docs/audits/phase2c/class_d/IDEMO_PROVIDER_MEDIA_RELEASE_TEMPLATE_SR_EN.md" target="_blank" style="text-decoration:none;">SR/EN Release Template</a>
      </div>
    </div>

    <section id="cards-root">
      ${cardsHtml}
    </section>
  </main>

  <div class="toast" id="toast"></div>

  <script>
    const STORAGE_KEY = 'idemo_phase2c_class_d_decisions_v1';
    const EMAIL_MAP = ${JSON.stringify(emailMapObj)};
    let state = { decisions: {}, lastBulkAction: null };

    function safeLoad() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed.decisions === 'object') state = parsed;
        }
      } catch (e) {}
    }

    function safeSave() {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
    }

    function showToast(msg) {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.classList.add('show');
      clearTimeout(window.__toastT);
      window.__toastT = setTimeout(() => el.classList.remove('show'), 2200);
    }

    function copyText(text, label) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => showToast(label)).catch(() => fallbackCopy(text, label));
      } else {
        fallbackCopy(text, label);
      }
    }

    function fallbackCopy(text, label) {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); showToast(label); } catch (e) { showToast('Copy failed'); }
      document.body.removeChild(ta);
    }

    function renderState() {
      const cards = document.querySelectorAll('.card');
      let decided = 0, commonsApproved = 0, outreachQueued = 0;

      cards.forEach(card => {
        const id = card.dataset.id;
        const rec = state.decisions[id];
        const statusEl = card.querySelector('[data-status-for]');
        const inputEl = card.querySelector('.comment-input');
        const btns = card.querySelectorAll('.btn-act');

        btns.forEach(b => {
          b.className = 'btn-act';
          if (rec && rec.decision === b.dataset.decision) {
            b.classList.add('active-' + rec.decision);
          }
        });

        if (rec && rec.decision) {
          decided++;
          if (rec.decision === 'APPROVE_COMMONS') commonsApproved++;
          if (rec.decision === 'QUEUE_OUTREACH') outreachQueued++;
          statusEl.textContent = rec.decision;
          statusEl.classList.add('decided');
        } else {
          statusEl.textContent = 'PENDING';
          statusEl.classList.remove('decided');
        }
        if (rec && typeof rec.comment === 'string' && document.activeElement !== inputEl) {
          inputEl.value = rec.comment;
        }
      });

      document.getElementById('stat-decided').textContent = 'Decided: ' + decided + ' / ' + cards.length;
      document.getElementById('stat-commons').textContent = 'Commons Fast-Track: ' + commonsApproved + ' / 2';
      document.getElementById('stat-outreach').textContent = 'Outreach Queued: ' + outreachQueued;
    }

    document.getElementById('cards-root').addEventListener('click', (e) => {
      const copySr = e.target.closest('[data-copy-sr]');
      if (copySr) {
        const id = copySr.dataset.copySr;
        copyText(EMAIL_MAP[id].sr, 'Copied Serbian (SR) request email for ' + id);
        return;
      }
      const copyEn = e.target.closest('[data-copy-en]');
      if (copyEn) {
        const id = copyEn.dataset.copyEn;
        copyText(EMAIL_MAP[id].en, 'Copied English (EN) request email for ' + id);
        return;
      }
      const actBtn = e.target.closest('.btn-act');
      if (actBtn) {
        const card = actBtn.closest('.card');
        const id = card.dataset.id;
        const decision = actBtn.dataset.decision;
        const comment = card.querySelector('.comment-input').value || '';
        const meta = EMAIL_MAP[id] || {};
        state.decisions[id] = {
          id,
          decision,
          provenance: decision === 'APPROVE_COMMONS' ? 'enhanced' : 'original',
          sha256: decision === 'APPROVE_COMMONS' ? (meta.sha256 || null) : null,
          providerGroup: meta.providerGroup || null,
          providerEmail: meta.email || null,
          comment,
          decidedAt: new Date().toISOString(),
          decidedVia: 'INDIVIDUAL_CONTROL',
          approvingHuman: 'Creator (office@idemo.group)',
        };
        safeSave();
        renderState();
        showToast(id + ' → ' + decision);
      }
    });

    document.getElementById('cards-root').addEventListener('input', (e) => {
      const inp = e.target.closest('.comment-input');
      if (!inp) return;
      const card = inp.closest('.card');
      const id = card.dataset.id;
      if (!state.decisions[id]) {
        state.decisions[id] = { id, decision: null, comment: inp.value, decidedAt: new Date().toISOString(), approvingHuman: 'Creator (office@idemo.group)' };
      } else {
        state.decisions[id].comment = inp.value;
      }
      safeSave();
    });

    document.getElementById('track-filters').addEventListener('click', (e) => {
      const btn = e.target.closest('.filter-btn');
      if (!btn) return;
      document.querySelectorAll('#track-filters .filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const f = btn.dataset.filter;
      document.querySelectorAll('.card').forEach(card => {
        let show = true;
        if (f === 'COMMONS') show = card.dataset.commons === '1';
        else if (f === 'P1') show = card.dataset.priority === 'P1-CRITICAL';
        else if (['D1','D2','D3','D4'].includes(f)) show = card.dataset.track === f;
        card.classList.toggle('hidden', !show);
      });
    });

    document.getElementById('btn-queue-all-p1').addEventListener('click', () => {
      let count = 0;
      document.querySelectorAll('.card[data-priority="P1-CRITICAL"]').forEach(card => {
        const id = card.dataset.id;
        if (state.decisions[id] && state.decisions[id].decision) return;
        const meta = EMAIL_MAP[id] || {};
        state.decisions[id] = {
          id,
          decision: 'QUEUE_OUTREACH',
          provenance: 'original',
          sha256: null,
          providerGroup: meta.providerGroup || null,
          providerEmail: meta.email || null,
          comment: card.querySelector('.comment-input').value || '',
          decidedAt: new Date().toISOString(),
          decidedVia: 'BULK_QUEUE_P1_CRITICAL',
          approvingHuman: 'Creator (office@idemo.group)',
        };
        count++;
      });
      state.lastBulkAction = { action: 'QUEUE_ALL_P1_CRITICAL', at: new Date().toISOString(), count };
      safeSave();
      renderState();
      showToast('Queued outreach for ' + count + ' undecided P1-Critical items');
    });

    document.getElementById('btn-export').addEventListener('click', () => {
      const payload = {
        phase: 'PHASE_2C_CLASS_D_CREATOR_DECISIONS',
        exportedAt: new Date().toISOString(),
        explicitApprovalRequired: true,
        approvingHuman: 'Creator (office@idemo.group)',
        excludedByCreatorOverride: ['156'],
        lastBulkAction: state.lastBulkAction,
        individualRecords: state.decisions,
      };
      const json = JSON.stringify(payload, null, 2);
      copyText(json, 'Decisions JSON copied to clipboard & downloaded');
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'phase2c_class_d_creator_decisions.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    safeLoad();
    renderState();
  </script>
</body>
</html>`;

  fs.writeFileSync(path.join(outDir, 'phase2c_class_d_visual_approval_board.html'), html);
  console.log('CLASS D BUILT SUCCESSFULLY:', JSON.stringify(register.counts, null, 2));
}

main();
