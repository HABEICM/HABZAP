'use strict';
// HABZAP backend configuration — the SINGLE source of truth for the production API.
// The anon key is public by design (Supabase RLS: telemetry insert-only, ads public).
const SUPABASE_URL = 'https://hhqoebmchqmmjkwbvfsb.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhocW9lYm1jaHFtbWprd2J2ZnNiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0OTU2OTQsImV4cCI6MjExMjA3MTY5NH0.yaovzxSdZ8PEejsQA3G585saHbOy_E9XhoPNLi9ZJMY';

module.exports = {
  url: SUPABASE_URL,
  anon: SUPABASE_ANON_KEY,
  enabled: true,
  headers: () => ({ apikey: SUPABASE_ANON_KEY }),
  rpc: (fn) => `${SUPABASE_URL}/rest/v1/rpc/${fn}`,
  fn: (name) => `${SUPABASE_URL}/functions/v1/${name}`,
};