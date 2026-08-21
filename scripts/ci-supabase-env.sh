#!/usr/bin/env bash
# Export a running local Supabase stack's connection details into $GITHUB_ENV.
#
# `supabase status -o env` emits shell-quoted pairs:
#
#     API_URL="http://127.0.0.1:54321"
#     ANON_KEY="eyJhbGciOi..."
#
# $GITHUB_ENV is NOT shell-parsed — GitHub takes each line literally, so
# piping that straight in leaks the double quotes into the value. Downstream
# that surfaces as `Invalid supabaseUrl: Must be a valid HTTP or HTTPS URL.`
# from supabase-js, because the URL starts with `"` and fails its
# /^https?:\/\//i check. Strip the wrapping quotes first.
set -euo pipefail

supabase status -o env \
  | sed 's/^\([A-Za-z_][A-Za-z0-9_]*\)="\(.*\)"$/\1=\2/' \
  >> "$GITHUB_ENV"
