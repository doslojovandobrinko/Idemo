-- IDEMO PERMANENT PARTNER ONBOARDING AUTH & RATE-LIMIT FIX
-- Target Platform: Supabase PostgreSQL
-- Fixes permanent blockers preventing new partners from logging in with IDEMO + 1611:
-- 1. Safely reclaims any conflicting non-canonical public_code='IDEMO' rows before restoring a0000000-0000-0000-0000-000000000099
-- 2. Scopes rate-limiting on the shared IDEMO onboarding template per (partner_code_hash, source_hash) instead of locking IDEMO globally across all prospective partners
-- 3. Guards against reserved code 'IDEMO' during onboarding clone, normalizes public_code to uppercase, and avoids revoking concurrent onboarding sessions on the shared template
-- 4. Clears stale partner_login_attempts entries

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- 1. Reclaim any stray non-canonical rows holding LOWER(public_code) = 'idemo' safely (FK-preserving)
UPDATE public.partners
SET public_code = 'IDEMO_LEGACY_' || UPPER(SUBSTRING(id::text, 1, 8))
WHERE LOWER(public_code) = 'idemo'
  AND id != 'a0000000-0000-0000-0000-000000000099';

-- 2. Restore and lock the canonical IDEMO onboarding template account
INSERT INTO public.partners (
    id,
    name,
    public_code,
    passport_pin_hash,
    must_change_pin,
    status,
    is_open_for_inquiries,
    contact_preference
)
VALUES (
    'a0000000-0000-0000-0000-000000000099',
    'IDEMO Partner',
    'IDEMO',
    extensions.crypt('1611', extensions.gen_salt('bf')),
    true,
    'active'::public.partner_status,
    true,
    'WhatsApp'
)
ON CONFLICT (id) DO UPDATE SET
    public_code = 'IDEMO',
    name = 'IDEMO Partner',
    passport_pin_hash = extensions.crypt('1611', extensions.gen_salt('bf')),
    must_change_pin = true,
    status = 'active'::public.partner_status,
    is_open_for_inquiries = true;

-- 3. Update authenticate_partner_login so shared IDEMO template never locks out globally across all prospective partners
CREATE OR REPLACE FUNCTION public.authenticate_partner_login(
    p_public_code TEXT,
    p_pin TEXT,
    p_token_hash TEXT,
    p_expires_at TIMESTAMP WITH TIME ZONE,
    p_source_hash TEXT,
    p_partner_code_hash TEXT
)
RETURNS JSONB AS $$
DECLARE
    v_is_shared_template BOOLEAN;
    v_recent_failed_code INT;
    v_recent_failed_source INT;
    v_partner_rec RECORD;
    v_pin_valid BOOLEAN;
    v_session_id UUID;
    v_result JSONB;
BEGIN
    v_is_shared_template := (LOWER(trim(COALESCE(p_public_code, ''))) = 'idemo');

    -- 1. Check Rate Limits
    IF v_is_shared_template THEN
        -- Shared IDEMO onboarding template: scope failed-attempt lockout to the caller's source_hash
        -- so typos by one visitor/tester never lock out IDEMO + 1611 for everyone globally.
        SELECT COUNT(*) INTO v_recent_failed_code
        FROM public.partner_login_attempts
        WHERE partner_code_hash = p_partner_code_hash
          AND source_hash = p_source_hash
          AND success = false
          AND attempted_at > (timezone('utc'::text, now()) - INTERVAL '15 minutes');

        IF v_recent_failed_code >= 10 THEN
            RETURN pg_catalog.jsonb_build_object(
                'success', false,
                'error_code', 'RATE_LIMITED',
                'message', 'Too many failed login attempts for IDEMO onboarding from this device. Please wait 15 minutes.'
            );
        END IF;
    ELSE
        -- Individual partner accounts: max 5 failed attempts per partner_code_hash in 15 mins
        SELECT COUNT(*) INTO v_recent_failed_code
        FROM public.partner_login_attempts
        WHERE partner_code_hash = p_partner_code_hash
          AND success = false
          AND attempted_at > (timezone('utc'::text, now()) - INTERVAL '15 minutes');

        IF v_recent_failed_code >= 5 THEN
            RETURN pg_catalog.jsonb_build_object(
                'success', false,
                'error_code', 'RATE_LIMITED',
                'message', 'Too many failed login attempts for this account. Please wait 15 minutes.'
            );
        END IF;
    END IF;

    SELECT COUNT(*) INTO v_recent_failed_source
    FROM public.partner_login_attempts
    WHERE source_hash = p_source_hash
      AND success = false
      AND attempted_at > (timezone('utc'::text, now()) - INTERVAL '15 minutes');

    IF v_recent_failed_source >= 20 THEN
        RETURN pg_catalog.jsonb_build_object(
            'success', false,
            'error_code', 'RATE_LIMITED',
            'message', 'Too many requests from this device. Please wait 15 minutes.'
        );
    END IF;

    -- 2. Lookup Partner (deterministic preference for canonical template row if ever duplicated)
    SELECT id, public_code, name, status, passport_pin_hash, credential_version, must_change_pin
    INTO v_partner_rec
    FROM public.partners
    WHERE LOWER(public_code) = LOWER(trim(p_public_code))
      AND status = 'active'::public.partner_status
    ORDER BY (id = 'a0000000-0000-0000-0000-000000000099') DESC, created_at ASC
    LIMIT 1;

    IF v_partner_rec.id IS NULL OR v_partner_rec.passport_pin_hash IS NULL THEN
        INSERT INTO public.partner_login_attempts (partner_code_hash, source_hash, success)
        VALUES (p_partner_code_hash, p_source_hash, false);

        RETURN pg_catalog.jsonb_build_object(
            'success', false,
            'error_code', 'INVALID_CREDENTIALS',
            'message', 'Invalid partner code or PIN.'
        );
    END IF;

    -- 3. Verify PIN
    v_pin_valid := (v_partner_rec.passport_pin_hash = extensions.crypt(trim(p_pin), v_partner_rec.passport_pin_hash));

    IF NOT v_pin_valid THEN
        INSERT INTO public.partner_login_attempts (partner_code_hash, source_hash, success)
        VALUES (p_partner_code_hash, p_source_hash, false);

        RETURN pg_catalog.jsonb_build_object(
            'success', false,
            'error_code', 'INVALID_CREDENTIALS',
            'message', 'Invalid partner code or PIN.'
        );
    END IF;

    -- 4. Record Successful Login and clear prior source-scoped failures for shared IDEMO onboarding
    IF v_is_shared_template THEN
        DELETE FROM public.partner_login_attempts
        WHERE partner_code_hash = p_partner_code_hash
          AND source_hash = p_source_hash
          AND success = false;
    END IF;

    INSERT INTO public.partner_login_attempts (partner_code_hash, source_hash, success)
    VALUES (p_partner_code_hash, p_source_hash, true);

    -- 5. Create Session
    INSERT INTO public.partner_sessions (
        partner_id,
        token_hash,
        credential_version,
        expires_at,
        created_source_hash
    ) VALUES (
        v_partner_rec.id,
        p_token_hash,
        v_partner_rec.credential_version,
        p_expires_at,
        p_source_hash
    ) RETURNING id INTO v_session_id;

    v_result := pg_catalog.jsonb_build_object(
        'success', true,
        'partner_id', v_partner_rec.id,
        'public_code', v_partner_rec.public_code,
        'name', v_partner_rec.name,
        'must_change_pin', v_partner_rec.must_change_pin,
        'credential_version', v_partner_rec.credential_version,
        'expires_at', p_expires_at
    );

    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

REVOKE EXECUTE ON FUNCTION public.authenticate_partner_login(TEXT, TEXT, TEXT, TIMESTAMPTZ, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.authenticate_partner_login(TEXT, TEXT, TEXT, TIMESTAMPTZ, TEXT, TEXT) TO service_role;

-- 4. Update change_partner_pin_secure (preserve 5-arg signature, guard 'IDEMO' reserved name, keep concurrent template sessions intact)
CREATE OR REPLACE FUNCTION public.change_partner_pin_secure(
    p_partner_id UUID,
    p_current_pin TEXT,
    p_new_pin TEXT,
    p_confirm_new_pin TEXT,
    p_partner_name TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_partner_rec RECORD;
    v_name_clean TEXT;
    v_code_clean TEXT;
    v_actual_new_pin TEXT;
    v_actual_confirm_pin TEXT;
    v_name_from_confirm TEXT;
    v_new_partner_id UUID;
    v_is_template BOOLEAN;
BEGIN
    SELECT id, public_code, passport_pin_hash, must_change_pin, name
    INTO v_partner_rec
    FROM public.partners
    WHERE id = p_partner_id AND status = 'active'::public.partner_status
    FOR UPDATE;

    IF v_partner_rec.id IS NULL THEN
        RETURN pg_catalog.jsonb_build_object('success', false, 'error_code', 'PARTNER_NOT_FOUND', 'message', 'Partner account not found or inactive.');
    END IF;

    v_is_template := (p_partner_id = 'a0000000-0000-0000-0000-000000000099' OR UPPER(v_partner_rec.public_code) = 'IDEMO');

    -- Extract PIN and optional embedded name from p_confirm_new_pin (format: "PIN:NAME" or "PIN")
    v_actual_new_pin := trim(p_new_pin);
    IF p_confirm_new_pin LIKE '%:%' THEN
        v_actual_confirm_pin := trim(split_part(p_confirm_new_pin, ':', 1));
        v_name_from_confirm := trim(substring(p_confirm_new_pin from position(':' in p_confirm_new_pin) + 1));
    ELSE
        v_actual_confirm_pin := trim(p_confirm_new_pin);
        v_name_from_confirm := NULL;
    END IF;

    -- Resolve custom partner name (prefers p_partner_name if passed, else falls back to embedded name)
    v_name_clean := COALESCE(NULLIF(trim(regexp_replace(COALESCE(p_partner_name, ''), '\s+', ' ', 'g')), ''), NULLIF(trim(regexp_replace(COALESCE(v_name_from_confirm, ''), '\s+', ' ', 'g')), ''));

    IF v_name_clean IS NOT NULL AND length(v_name_clean) > 16 THEN
        RETURN pg_catalog.jsonb_build_object('success', false, 'error_code', 'NAME_TOO_LONG', 'message', 'Naziv partnera ne može biti duži od 16 karaktera.');
    END IF;

    -- 1. Verify current PIN
    IF v_partner_rec.passport_pin_hash != extensions.crypt(trim(p_current_pin), v_partner_rec.passport_pin_hash) THEN
        RETURN pg_catalog.jsonb_build_object('success', false, 'error_code', 'INVALID_CURRENT_PIN', 'message', 'Nevažeći trenutni PIN.');
    END IF;

    -- 2. Confirm new PIN match
    IF v_actual_new_pin != v_actual_confirm_pin THEN
        RETURN pg_catalog.jsonb_build_object('success', false, 'error_code', 'PIN_MISMATCH', 'message', 'Novi PIN i potvrda se ne poklapaju.');
    END IF;

    -- 3. Validate PIN format & safety
    IF v_actual_new_pin !~ '^[0-9]{4}$' THEN
        RETURN pg_catalog.jsonb_build_object('success', false, 'error_code', 'INVALID_PIN_FORMAT', 'message', 'PIN mora sadržati tačno 4 cifre.');
    END IF;

    IF v_actual_new_pin IN ('1234', '4321') THEN
        RETURN pg_catalog.jsonb_build_object('success', false, 'error_code', 'TRIVIAL_PIN', 'message', 'PIN ne sme biti sekvencijalan.');
    END IF;

    IF v_actual_new_pin IN ('0000', '1111', '2222', '3333', '4444', '5555', '6666', '7777', '8888', '9999') THEN
        RETURN pg_catalog.jsonb_build_object('success', false, 'error_code', 'REPEATED_PIN', 'message', 'PIN ne sme sadržati sve iste cifre.');
    END IF;

    IF v_actual_new_pin = trim(p_current_pin) THEN
        RETURN pg_catalog.jsonb_build_object('success', false, 'error_code', 'PIN_REUSE', 'message', 'Novi PIN ne može biti isti kao trenutni PIN.');
    END IF;

    -- 4. Clone for generic IDEMO onboarding template, or update existing partner in-place
    IF v_is_template THEN
        IF v_name_clean IS NULL OR length(v_name_clean) = 0 THEN
            RETURN pg_catalog.jsonb_build_object('success', false, 'error_code', 'NAME_REQUIRED', 'message', 'Molimo unesite naziv partnera za kreiranje naloga.');
        END IF;

        IF LOWER(v_name_clean) = 'idemo' THEN
            RETURN pg_catalog.jsonb_build_object('success', false, 'error_code', 'CODE_RESERVED', 'message', 'Naziv "IDEMO" je rezervisan. Izaberite jedinstven naziv ili kod svog partnera.');
        END IF;

        v_code_clean := UPPER(v_name_clean);

        IF EXISTS (
            SELECT 1 FROM public.partners WHERE LOWER(public_code) = LOWER(v_code_clean)
        ) THEN
            RETURN pg_catalog.jsonb_build_object('success', false, 'error_code', 'CODE_ALREADY_EXISTS', 'message', 'Izabrani naziv/kod partnera već postoji. Izaberite drugi.');
        END IF;

        v_new_partner_id := gen_random_uuid();
        INSERT INTO public.partners (
            id,
            name,
            public_code,
            passport_pin_hash,
            must_change_pin,
            status,
            is_open_for_inquiries,
            contact_preference,
            pin_changed_at,
            credential_version
        )
        VALUES (
            v_new_partner_id,
            v_name_clean,
            v_code_clean,
            extensions.crypt(v_actual_new_pin, extensions.gen_salt('bf')),
            false,
            'active'::public.partner_status,
            true,
            'WhatsApp',
            timezone('utc'::text, now()),
            1
        );

        -- Keep the generic template row pristine (IDEMO / 1611 / must_change_pin = true)
        UPDATE public.partners
        SET public_code = 'IDEMO',
            name = 'IDEMO Partner',
            passport_pin_hash = extensions.crypt('1611', extensions.gen_salt('bf')),
            must_change_pin = true
        WHERE id = 'a0000000-0000-0000-0000-000000000099';

        RETURN pg_catalog.jsonb_build_object(
            'success', true,
            'code', 'PIN_CHANGED_REAUTHENTICATION_REQUIRED',
            'partner_id', v_new_partner_id,
            'public_code', v_code_clean,
            'message', 'Podaci uspešno ažurirani. Molimo prijavite se sa novim podacima.'
        );
    ELSE
        IF v_name_clean IS NOT NULL AND EXISTS (
            SELECT 1 FROM public.partners WHERE LOWER(public_code) = LOWER(v_name_clean) AND id != p_partner_id
        ) THEN
            RETURN pg_catalog.jsonb_build_object('success', false, 'error_code', 'CODE_ALREADY_EXISTS', 'message', 'Izabrani naziv/kod partnera već postoji. Izaberite drugi.');
        END IF;

        IF v_name_clean IS NOT NULL AND LOWER(v_name_clean) = 'idemo' THEN
            RETURN pg_catalog.jsonb_build_object('success', false, 'error_code', 'CODE_RESERVED', 'message', 'Naziv "IDEMO" je rezervisan. Izaberite jedinstven naziv ili kod svog partnera.');
        END IF;

        UPDATE public.partners
        SET passport_pin_hash = extensions.crypt(v_actual_new_pin, extensions.gen_salt('bf')),
            name = COALESCE(NULLIF(v_name_clean, ''), name),
            public_code = COALESCE(NULLIF(UPPER(v_name_clean), ''), public_code),
            must_change_pin = false,
            pin_changed_at = timezone('utc'::text, now()),
            credential_version = credential_version + 1
        WHERE id = p_partner_id;

        UPDATE public.partner_sessions
        SET revoked_at = timezone('utc'::text, now())
        WHERE partner_id = p_partner_id AND revoked_at IS NULL;

        RETURN pg_catalog.jsonb_build_object(
            'success', true,
            'code', 'PIN_CHANGED_REAUTHENTICATION_REQUIRED',
            'partner_id', p_partner_id,
            'public_code', COALESCE(NULLIF(UPPER(v_name_clean), ''), v_partner_rec.public_code),
            'message', 'Podaci uspešno ažurirani. Molimo prijavite se sa novim podacima.'
        );
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

REVOKE EXECUTE ON FUNCTION public.change_partner_pin_secure(UUID, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.change_partner_pin_secure(UUID, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- 5. Clear any existing rate-limit lockouts
TRUNCATE TABLE public.partner_login_attempts;
