# IDEMO Official Provider Photography Request & Commercial Media Release (SR / EN)

**Program:** IDEMO Serbia — Phase 2C Class D (Official Provider / Host Photography)  
**Authorised Contact:** IDEMO Editorial Office (`office@idemo.group`)  
**Policy Basis:** Principle 40 (Human-Only Media Change Authority) & IDEMO Medical / Partner Authenticity Standard  
**Excluded by Creator Exception:** `156` Perkov Salaš (Neradin / Fruška Gora) — permanently retained as-is (`KEEP_AS_IS`).

---

## Technical Specification for Provider Photographs

- **Quantity:** 2–3 horizontal (landscape) photographs of the real venue, exterior, reception, suite, or experience
- **Minimum Resolution:** `1600 × 1200 px` (4:3 aspect ratio preferred; 3:2 or 16:9 accepted for clean 4:3 editorial crop)
- **Format:** Original high-resolution JPEG, PNG, or TIFF (no WhatsApp/Instagram screenshots or compressed thumbnails)
- **Editorial Standard:** Natural architectural daylight or authentic warm ambiance; **zero logos, text overlays, phone numbers, watermarks, or stock poses**
- **Delivery:** Reply directly to **`office@idemo.group`** (or send Google Drive / WeTransfer link) with the recommendation ID in the subject line

---

## 1. Srpski — Zahtev za zvanične fotografije i saglasnost za objavu

**Predmet:** IDEMO Srbija — Zahtev za zvanične fotografije: **[NAZIV OBJEKTA / KLINIKE / FESTIVALA]** (`[ID]`)

Poštovani,

**IDEMO** je kurirana digitalna platforma i concierge vodič za putovanja kroz Srbiju, namenjena domaćim i međunarodnim gostima koji traže proverene destinacije, klinike, etno-domaćinstva i kulturne događaje.

Vaš objekat / ustanova (**[NAZIV]**) uvršten(a) je u našu zvaničnu selekciju za Srbiju. Da bismo gostima predstavili isključivo verodostojan, visokokvalitetan prikaz Vašeg realnog ambijenta (bez generičkih ili tuđih fotografija), ljubazno Vas molimo da nam pošaljete **2 do 3 zvanične horizontalne fotografije** u visokoj rezoluciji:

- **Preporučeni kadrovi:** `[SPECIFIČAN BRIEF IZ REGISTRA]`
- **Tehnički zahtevi:** horizontalni format (min. `1600×1200 px`), prirodno svetlo, bez vodenih žigova, tekstualnih natpisa i promotivnih banera.

Molimo Vas da u odgovoru na ovaj imejl (`office@idemo.group`) dodate sledeću jednostavnu potvrdu prava korišćenja:

> *„Potvrđujemo da smo nosioci autorskih prava (ili imamo puno ovlašćenje za distribuciju) dostavljenih fotografija i dajemo platformi IDEMO neisključivu, besplatnu saglasnost za njihovu uređivačku i informativnu objavu u IDEMO aplikaciji, web izdanju i povezanim vodičima za Srbiju, uz navođenje našeg zvaničnog naziva.“*

Unapred hvala na saradnji. Stojimo Vam na raspolaganju za sva pitanja.

Srdačan pozdrav,  
**IDEMO Editorial & Curation Team**  
`office@idemo.group`

---

## 2. English — Official Photography Request & Non-Exclusive Media Release

**Subject:** IDEMO Serbia — Official Press Photography Request: **[PROVIDER / VENUE NAME]** (`[ID]`)

Dear Team,

**IDEMO** is a curated luxury travel and concierge guide to Serbia designed for international and regional travelers seeking verified destinations, clinics, rural estates, and cultural experiences.

**[PROVIDER / VENUE NAME]** is featured in our curated Serbia collection. In accordance with IDEMO’s strict authenticity policy (we never fabricate or use generic stock imagery for named institutions or properties), we kindly request **2–3 official high-resolution horizontal photographs** representing your authentic space:

- **Requested Shots:** `[SPECIFIC BRIEF FROM REGISTER]`
- **Technical Spec:** Horizontal / landscape orientation (minimum `1600×1200 px`), natural architectural lighting, with no watermarks, text overlays, or promotional banners.

Please reply directly to **`office@idemo.group`** with the files (or a download link) and include the following one-line release confirmation:

> *"We confirm that we own or hold full rights to the attached photographs and grant IDEMO a non-exclusive, royalty-free license to publish them editorially across the IDEMO mobile application, web platform, and curated Serbia travel guides with attribution to our official name."*

Thank you very much for your time and partnership.

Warm regards,  
**IDEMO Editorial & Curation Team**  
`office@idemo.group`

---

## 3. Incoming Provider Asset Ingestion Protocol

Once a provider replies to `office@idemo.group` with signed release confirmation and raw high-res photos:

1. Save raw files and email release confirmation into:
   `docs/audits/phase2c/class_d/provider_uploads/<recommendationId>/`
2. Run 4:3 (`1600×1200`) non-generative WebP optimization + SHA-256 checksum registration.
3. Present side-by-side to **Creator (`office@idemo.group`)** for explicit visual approval and separate publication authorisation (Principle 40 / Gate 5).
4. Publish into `/public/media/serbia-curated/` with `provenance: "original"` and Supabase forward + rollback SQL migration.
