# Staging verification

Use a disposable Supabase project with TOTP enabled. Check that all four tables
already have permissive policies for intended access. Restrictive policies alone
deny access. Ensure profiles.id is the auth UUID, the role defaults to user, and
profile creation never trusts client metadata for roles. Review existing admin
assignments before rollout. Apply the SQL in a test project first.

1. Sign up as a regular user. Confirm the email and sign in. Edit the display name.
2. Verify that changing role or profile ID is denied, and a regular user cannot
   create, edit or remove posts. Confirm existing like and comment flows work.
3. Grant admin in the trusted dashboard. Check moderation and private drafts.
4. Set up an authenticator on the profile page. Sign out and back in. Before the
   second step, check that an enrolled account cannot read private data or write.
   Test wrong codes, then verify a valid code restores access.
5. Arrange administrator-assisted recovery for lost factors before enabling MFA.
   These policies cover the listed tables only. Review storage and custom RPCs separately.
