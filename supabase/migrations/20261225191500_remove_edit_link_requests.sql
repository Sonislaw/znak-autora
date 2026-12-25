-- Retire only on-demand edit emails. Activation and verified address
-- transfers continue to issue one-time private access in their own messages.
begin;
drop function public.za_recover(jsonb);

create or replace function author_registry.reserve_mail(id uuid, address text, kind text)
returns boolean language plpgsql set search_path = '' as $$
declare
    mailbox text := lower(btrim(address));
    recipient_hash bytea;
begin
    -- Do not let Gmail aliases multiply the per-mailbox limit.
    if split_part(mailbox, '@', 2) in ('gmail.com', 'googlemail.com') then
        mailbox := replace(split_part(split_part(mailbox, '@', 1), '+', 1), '.', '') || '@gmail.com';
    end if;
    recipient_hash := sha256(convert_to(mailbox, 'UTF8'));
    perform pg_advisory_xact_lock(hashtextextended(mailbox, 1));
    if (select count(*) from author_registry.mail_quota
        where recipient = recipient_hash and sent_at > now() - interval '1 hour') >= 5
      or (kind = 'transfer' and (select count(*) from author_registry.mail_quota
        where owner_id = id and purpose = kind and sent_at > now() - interval '1 hour') >= 3) then
        return false;
    end if;
    insert into author_registry.mail_quota (recipient, owner_id, purpose) values (recipient_hash, id, kind);
    return true;
end;
$$;

notify pgrst, 'reload schema';
commit;
