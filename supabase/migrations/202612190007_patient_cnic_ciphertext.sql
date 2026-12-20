-- Store an encrypted CNIC so the owning patient can view it for clinic search.
-- Lookup still uses cnic_lookup_hash. Full CNIC is not stored in plaintext.

ALTER TABLE public.patients
ADD COLUMN IF NOT EXISTS cnic_ciphertext TEXT;

COMMENT ON COLUMN public.patients.cnic_ciphertext
IS 'Fernet ciphertext of the formatted CNIC. Returned only to the owning patient.';
