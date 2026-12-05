-- Supabase service_role needs explicit grants for tables created via external postgres connections.
grant usage on schema public to service_role, anon, authenticated;
grant select on all tables in schema public to service_role;
grant execute on all functions in schema public to service_role;
alter default privileges in schema public grant select on tables to service_role;
alter default privileges in schema public grant execute on functions to service_role;