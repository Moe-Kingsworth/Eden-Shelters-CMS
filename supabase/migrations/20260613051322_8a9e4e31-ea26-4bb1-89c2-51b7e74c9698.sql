
REVOKE EXECUTE ON FUNCTION public.is_founder(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.protect_founder_role() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.protect_founder_profile() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.protect_founder_profile_delete() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_founder(uuid) TO service_role;
