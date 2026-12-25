-- Hosted Supabase supports pg_cron. The test database invokes cleanup directly.
begin;
create extension if not exists pg_cron;
select cron.schedule('za-expire-private-data', '*/10 * * * *', 'select author_registry.cleanup()');
commit;
