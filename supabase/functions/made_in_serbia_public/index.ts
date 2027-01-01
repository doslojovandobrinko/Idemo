// @ts-nocheck
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, if-none-match",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

function parseTimeoutHours(raw: string | null | undefined): number {
  if (!raw) return 12;
  const trimmed = String(raw).trim().toLowerCase();
  const hoursMatch = trimmed.match(/(\d+(?:\.\d+)?)\s*h/);
  if (hoursMatch) {
    const val = Number(hoursMatch[1]);
    if (Number.isFinite(val) && val > 0) return val;
  }
  const num = Number(trimmed);
  if (Number.isFinite(num) && num > 0) return num;
  return 12;
}

async function computeWeakEtag(payloadStr: string): Promise<string> {
  const bytes = new TextEncoder().encode(payloadStr);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(digest))
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `W/"mis-${hex}"`;
}

function formatBelgradeDateAndTime(isoStr: string): { date: string; localTime: string } {
  try {
    const dt = new Date(isoStr);
    const dateParts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Belgrade",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(dt);
    const timeParts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Belgrade",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(dt);
    return { date: dateParts, localTime: timeParts };
  } catch {
    return { date: String(isoStr).slice(0, 10), localTime: String(isoStr).slice(11, 16) || "16:00" };
  }
}

function isPartnerStudioVerified(status: unknown): boolean {
  if (typeof status !== "string") return false;
  const normalized = status.trim().toLowerCase();
  return normalized === "verified" || normalized === "approved" || normalized === "public contact verified";
}

function isEligibleSerbianMisPartner(partner: any): boolean {
  if (!partner || typeof partner !== "object") return false;
  const status = String(partner.status || "").trim().toLowerCase();
  const countryCode = String(partner.country_code || "").trim().toUpperCase();
  return (
    status === "active" &&
    countryCode === "RS" &&
    partner.is_onboarding_template === false &&
    partner.must_change_pin === false &&
    isPartnerStudioVerified(partner.studio_verification_status)
  );
}

export interface MadeInSerbiaPublicDeps {
  supabase?: any;
  supabaseUrl?: string;
  serviceRoleKey?: string;
}

export async function handleMadeInSerbiaPublicRequest(
  req: Request,
  deps?: MadeInSerbiaPublicDeps
): Promise<Response> {
  const method = req.method.toUpperCase();
  if (method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (method !== "GET") {
    return new Response(JSON.stringify({ success: false, error: "METHOD_NOT_ALLOWED" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const supabaseUrl = deps?.supabaseUrl ?? (typeof Deno !== "undefined" ? Deno.env.get("SUPABASE_URL") ?? "" : "");
    const serviceRoleKey = deps?.serviceRoleKey ?? (typeof Deno !== "undefined" ? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "" : "");
    if (!deps?.supabase && (!supabaseUrl || !serviceRoleKey)) {
      return new Response(JSON.stringify({ success: false, error: "SERVER_MISCONFIGURED" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = deps?.supabase ?? createClient(supabaseUrl, serviceRoleKey);

    // 0. Enforce RS LIVE non-test country gate (fail closed if Serbia is not LIVE or is a test country)
    const { data: rsCountry, error: countryErr } = await supabase
      .from("countries")
      .select("code, public_launch_status, is_test_country")
      .eq("code", "RS")
      .maybeSingle();

    if (countryErr) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "DATABASE_ERROR",
          message: "Unable to verify destination publication status.",
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const rsLaunchStatus = String(rsCountry?.public_launch_status || "").trim().toUpperCase();
    if (!rsCountry || rsCountry.is_test_country !== false || rsLaunchStatus !== "LIVE") {
      return new Response(
        JSON.stringify({
          success: true,
          supabase_read_enabled: false,
          reply_window_hours: 12,
          products: [],
        }),
        {
          status: 200,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
            "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
          },
        }
      );
    }

    const [
      { data: settingsRows },
      { data: productRows, error: prodErr },
      { data: linkRows, error: linkErr },
      { data: capRows, error: capErr },
      { data: roleRows, error: roleErr },
      { data: offerRows, error: offerErr },
    ] = await Promise.all([
      supabase
        .from("system_settings")
        .select("key, value")
        .in("key", ["made_in_serbia_supabase_read", "made_in_serbia_partner_response_timeout"]),
      supabase
        .from("made_in_serbia_products")
        .select(
          "id, slug, product_name_en, editorial_lead_en, editorial_story_en, translations, hero_image_path, hero_alt_en, travel_guidance, planner_stop_duration_mins, primary_recommendation_id, regional_signature, publication_status, updated_at, made_in_serbia_producers!inner(id, slug, maker_name, maker_verified, origin_locality, origin_region_code, publication_status)"
        )
        .eq("publication_status", "published")
        .eq("made_in_serbia_producers.publication_status", "published")
        .order("created_at", { ascending: true }),
      supabase
        .from("made_in_serbia_product_recommendations")
        .select("product_id, is_primary, display_order, recommendations(id, source_id)")
        .order("display_order", { ascending: true }),
      supabase
        .from("partner_made_in_serbia_capabilities")
        .select(
          "partner_id, role, is_enabled, uses_retail_venue, verification_status, published_payload, translation_overrides, override_visit_policy, partners!inner(id, name, status, country_code, is_onboarding_template, must_change_pin, studio_verification_status)"
        )
        .eq("is_enabled", true)
        .eq("verification_status", "verified")
        .eq("partners.status", "active")
        .eq("partners.country_code", "RS")
        .eq("partners.is_onboarding_template", false)
        .eq("partners.must_change_pin", false),
      supabase
        .from("partner_made_in_serbia_product_roles")
        .select("id, partner_id, product_id, role, verification_status, partners!inner(id, name, status, country_code, is_onboarding_template, must_change_pin, studio_verification_status)")
        .eq("verification_status", "verified")
        .eq("partners.status", "active")
        .eq("partners.country_code", "RS")
        .eq("partners.is_onboarding_template", false)
        .eq("partners.must_change_pin", false),
      supabase
        .from("made_in_serbia_offers")
        .select(
          "id, product_id, partner_id, product_role_id, host_display_name, starts_at, ends_at, timezone, request_deadline, venue_name, venue_city, venue_address, languages, indicative_price_display, inclusions_en, inclusions_translations, min_guests, max_guests, status, partners!inner(id, name, status, country_code, is_onboarding_template, must_change_pin, studio_verification_status)"
        )
        .in("status", ["published", "full", "cancelled", "suspended"])
        .eq("partners.status", "active")
        .eq("partners.country_code", "RS")
        .eq("partners.is_onboarding_template", false)
        .eq("partners.must_change_pin", false)
        .order("starts_at", { ascending: true }),
    ]);

    const firstErr = prodErr || linkErr || capErr || roleErr || offerErr;
    if (firstErr) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "DATABASE_ERROR",
          message: "Unable to load Made in Serbia catalog.",
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const settingsMap = new Map<string, string>();
    for (const row of settingsRows || []) {
      settingsMap.set(row.key, String(row.value ?? ""));
    }

    const supabaseReadEnabled =
      (settingsMap.get("made_in_serbia_supabase_read") || "false").toLowerCase() === "true";
    const replyWindowHours = parseTimeoutHours(
      settingsMap.get("made_in_serbia_partner_response_timeout")
    );

    const capByPartnerRole = new Map<string, any>();
    for (const c of capRows || []) {
      if (!isEligibleSerbianMisPartner(c?.partners)) continue;
      capByPartnerRole.set(`${c.partner_id}:${c.role}`, c);
    }

    const verifiedRolesByProduct = new Map<string, any[]>();
    const verifiedTastingRoleIds = new Set<string>();
    for (const r of roleRows || []) {
      if (!isEligibleSerbianMisPartner(r?.partners)) continue;
      const list = verifiedRolesByProduct.get(r.product_id) || [];
      list.push(r);
      verifiedRolesByProduct.set(r.product_id, list);
      if (r.role === "tasting_host") {
        verifiedTastingRoleIds.add(r.id);
      }
    }

    const linksByProduct = new Map<string, Array<{ sourceId: string; isPrimary: boolean }>>();
    for (const lk of linkRows || []) {
      const sourceId = lk.recommendations?.source_id;
      if (!sourceId) continue;
      const list = linksByProduct.get(lk.product_id) || [];
      list.push({ sourceId: String(sourceId), isPrimary: Boolean(lk.is_primary) });
      linksByProduct.set(lk.product_id, list);
    }

    const offersByProduct = new Map<string, any[]>();
    for (const off of offerRows || []) {
      if (!isEligibleSerbianMisPartner(off?.partners)) continue;
      if (!verifiedTastingRoleIds.has(off.product_role_id)) continue;
      if (!capByPartnerRole.has(`${off.partner_id}:tasting_host`)) continue;
      const list = offersByProduct.get(off.product_id) || [];
      list.push(off);
      offersByProduct.set(off.product_id, list);
    }

    const REGION_LABELS_EN: Record<string, string> = {
      vojvodina: "Vojvodina",
      west_serbia: "West Serbia",
      belgrade: "Belgrade",
      sumadija: "Šumadija",
      east_serbia: "East Serbia",
      south_serbia: "South Serbia",
    };

    const products = (productRows || [])
      .filter((row: any) => {
        if (row?.country_code && String(row.country_code).trim().toUpperCase() !== "RS") {
          return false;
        }
        return true;
      })
      .map((row: any) => {
        const producer = row.made_in_serbia_producers || {};
        const productLinks = linksByProduct.get(row.id) || [];
        const linkedRecommendationIds = productLinks.map((l) => l.sourceId);
        const primaryLink = productLinks.find((l) => l.isPrimary) || productLinks[0];

        const productRoles = verifiedRolesByProduct.get(row.id) || [];
        const stockists = productRoles
          .filter((pr: any) => pr.role === "retail_stockist")
          .map((pr: any) => {
            const cap = capByPartnerRole.get(`${pr.partner_id}:retail_stockist`);
            if (!cap) return null;
            const pub = cap.published_payload || {};
            const visitPolicy =
              cap.override_visit_policy ||
              pub.visit_policy ||
              "check_availability";
            return {
              id: `stk-${pr.id}`,
              partnerId: pr.partner_id,
              name: String(pub.venue_name || pr.partners?.name || "Verified Stockist"),
              city: String(pub.venue_city || producer.origin_locality || ""),
              address: pub.venue_address ? String(pub.venue_address) : undefined,
              visitPolicy,
              notes: pub.opening_note ? String(pub.opening_note) : undefined,
              translationOverrides: cap.translation_overrides || {},
              status: "published",
              isPreviewFixture: false,
            };
          })
          .filter(Boolean);

        const tastingSessions = (offersByProduct.get(row.id) || []).map((off: any) => {
          const dt = formatBelgradeDateAndTime(off.starts_at);
          return {
            id: off.id,
            partnerId: off.partner_id,
            productRoleId: off.product_role_id,
            date: dt.date,
            localTime: dt.localTime,
            startsAtIso: off.starts_at,
            endsAtIso: off.ends_at,
            timezone: off.timezone || "Europe/Belgrade",
            venueName: off.venue_name,
            venueCity: off.venue_city,
            hostName: off.host_display_name || off.partners?.name || "Verified Host",
            fulfilmentPartnerName: off.partners?.name || off.host_display_name || "",
            languages: Array.isArray(off.languages) && off.languages.length > 0 ? off.languages : ["English"],
            priceDisplay: off.indicative_price_display || "",
            inclusions: off.inclusions_en || "",
            inclusionsTranslations: off.inclusions_translations || {},
            requestDeadline: off.request_deadline,
            minGuests: off.min_guests ?? 1,
            maxGuests: off.max_guests ?? 8,
            status: off.status,
            isPreviewFixture: false,
          };
        });

        const regionCode = producer.origin_region_code || "sumadija";

        return {
          id: row.slug,
          dbId: row.id,
          productName: row.product_name_en,
          namedMaker: producer.maker_verified && producer.maker_name ? producer.maker_name : "",
          makerVerified: Boolean(producer.maker_verified),
          originPlace: producer.origin_locality || "",
          originRegionId: regionCode,
          originRegionLabel: REGION_LABELS_EN[regionCode] || regionCode,
          editorialLead: row.editorial_lead_en || "",
          editorialStory: row.editorial_story_en || "",
          translations: row.translations || {},
          heroImage: row.hero_image_path,
          heroAlt: row.hero_alt_en || row.product_name_en,
          linkedRecommendationIds,
          primaryLinkedRecommendationId: primaryLink ? primaryLink.sourceId : "",
          regionalSignature: Boolean(row.regional_signature),
          plannerStopDurationMins: row.planner_stop_duration_mins || 45,
          stockists,
          tastingSessions,
          deliveryOffers: [],
          travelGuidance: Array.isArray(row.travel_guidance) ? row.travel_guidance : [],
          publicationStatus: row.publication_status || "published",
          updatedAt: String(row.updated_at || new Date().toISOString()).slice(0, 10),
        };
      });

    const responseBody = {
      success: true,
      supabase_read_enabled: supabaseReadEnabled,
      reply_window_hours: replyWindowHours,
      products,
    };

    const payloadJson = JSON.stringify(responseBody);
    const etag = await computeWeakEtag(payloadJson);
    const ifNoneMatch = req.headers.get("if-none-match");

    if (ifNoneMatch && ifNoneMatch.trim() === etag) {
      return new Response(null, {
        status: 304,
        headers: {
          ...corsHeaders,
          ETag: etag,
          "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
        },
      });
    }

    return new Response(payloadJson, {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        ETag: etag,
        "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
      },
    });
  } catch {
    return new Response(
      JSON.stringify({
        success: false,
        error: "INTERNAL_ERROR",
        message: "Unexpected error loading Made in Serbia catalog.",
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
}

if (typeof (globalThis as any).__IDEMO_DISABLE_AUTO_SERVE__ === "undefined") {
  Deno.serve((req: Request) => handleMadeInSerbiaPublicRequest(req));
}
