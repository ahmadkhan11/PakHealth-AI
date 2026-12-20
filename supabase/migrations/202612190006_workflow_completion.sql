-- PakHealth AI: workflow completion fields
-- Migration: 202612190006
-- Do not apply without explicit approval.
-- Apply after 202612190005.

-- Rejection metadata. verification_status already allows 'rejected'.
ALTER TABLE public.medical_records
ADD COLUMN IF NOT EXISTS rejected_by UUID REFERENCES public.profiles(id),
ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

-- Emergency contact is not in the original patients table.
ALTER TABLE public.patients
ADD COLUMN IF NOT EXISTS emergency_contact_name TEXT,
ADD COLUMN IF NOT EXISTS emergency_contact_relation TEXT,
ADD COLUMN IF NOT EXISTS emergency_contact_phone TEXT;

-- Distinguish patient revocation from one-time consumption.
ALTER TABLE public.emergency_tokens
ADD COLUMN IF NOT EXISTS consumed_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS consumed_by UUID REFERENCES public.profiles(id);

CREATE INDEX IF NOT EXISTS idx_medical_records_pending
ON public.medical_records (patient_id, verification_status, history_layer)
WHERE verification_status = 'pending';

CREATE OR REPLACE FUNCTION public.consume_emergency_token(
    p_token_hash TEXT
)
RETURNS TABLE (token_id UUID, patient_id UUID)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
BEGIN
    RETURN QUERY
    UPDATE public.emergency_tokens AS token
    SET revoked_at = NOW(),
        consumed_at = NOW()
    WHERE token.token_hash = p_token_hash
      AND token.revoked_at IS NULL
      AND token.expires_at > NOW()
    RETURNING token.id, token.patient_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.consume_emergency_token(TEXT)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.consume_emergency_token(TEXT)
TO service_role;

COMMENT ON COLUMN public.medical_records.rejection_reason
IS 'Optional clinician reason when a pending record is rejected.';

COMMENT ON FUNCTION public.consume_emergency_token(TEXT)
IS 'Atomically consumes an unexpired one-time emergency access token and records consumption time.';
