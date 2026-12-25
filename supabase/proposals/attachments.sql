-- Isolated preview only, after spaces.sql. Files never appear in the API schema.
create table veylo_internal.attachments(
 id uuid primary key default gen_random_uuid(),
 owner uuid not null references auth.users(id) on delete cascade,
 space uuid references public.veylo_spaces(id) on delete cascade,
 ticket uuid not null,
 filename text not null check(filename ~ '^[a-zA-Z0-9_-]{1,60}[.]jpg$'),
 payload bytea not null check(octet_length(payload) between 16 and 524288),
 uploaded_at timestamptz not null default now(),
 removed_at timestamptz
);
alter table veylo_internal.attachments enable row level security;
revoke all on veylo_internal.attachments from public,anon,authenticated;
create index attachment_lookup on veylo_internal.attachments(owner,ticket,space);
create index attachment_space on veylo_internal.attachments(space);
create function veylo_internal.ticket_access(board_id uuid, ticket_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(
  select from (
   select board from public.veylo_workspaces where board_id is null and owner=auth.uid()
   union all
   select board from public.veylo_spaces where id=board_id and owner=auth.uid()
  ) w where w.board->'items' @> jsonb_build_array(jsonb_build_object('attachmentKey',ticket_id,'type','Ticket'))
 );
$$;
revoke all on function veylo_internal.ticket_access(uuid,uuid) from public,anon,authenticated;

create function public.veylo_attach(board_id uuid,ticket_id uuid,file_name text,file_body text)
returns uuid language plpgsql security definer set search_path='' as $$
declare
 payload_bytes bytea;
 result uuid;
begin
 perform veylo_internal.require_account();
 if not veylo_internal.workspace_access(true) or not veylo_internal.ticket_access(board_id,ticket_id) then
  raise exception 'Ticket unavailable' using errcode='42501';
 end if;
 if file_body is null or octet_length(file_body)>699052 then raise exception 'Invalid file';end if;
 payload_bytes:=decode(file_body,'base64');
 if octet_length(payload_bytes) not between 16 and 524288 or
   substring(payload_bytes from 1 for 3)<>decode('ffd8ff','hex') or
   substring(payload_bytes from octet_length(payload_bytes)-1)<>decode('ffd9','hex') then
  raise exception 'Invalid JPEG';
 end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,1));
 if (select coalesce(sum(octet_length(payload)),0) from veylo_internal.attachments where owner=auth.uid())+octet_length(payload_bytes)>10485760 then
  raise exception 'Storage limit reached';
 end if;
 insert into veylo_internal.attachments(owner,space,ticket,filename,payload)
 values(auth.uid(),board_id,ticket_id,file_name,payload_bytes) returning id into result;
 return result;
end;
$$;
create function public.veylo_files(board_id uuid,ticket_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform veylo_internal.require_account();
 if not veylo_internal.ticket_access(board_id,ticket_id) then raise exception 'Ticket unavailable';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',filename,'bytes',octet_length(payload),'removed',removed_at is not null) order by uploaded_at desc),'[]')
 from veylo_internal.attachments where owner=auth.uid() and ticket=ticket_id and space is not distinct from board_id);
end;
$$;
create function public.veylo_attachment(file_id uuid) returns text
language plpgsql stable security definer set search_path='' as $$
declare result text;
begin
 perform veylo_internal.require_account();
 select replace(encode(payload,'base64'),chr(10),'') into result
 from veylo_internal.attachments where owner=auth.uid() and id=file_id and removed_at is null and veylo_internal.ticket_access(space,ticket);
 if not found then raise exception 'File unavailable';end if;
 return result;
end;
$$;
create function public.veylo_remove_attachment(file_id uuid,restore boolean default false) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform veylo_internal.require_account();
 if not veylo_internal.workspace_access(true) then raise exception 'Read only';end if;
 update veylo_internal.attachments set removed_at=case when restore then null else now() end
 where id=file_id and owner=auth.uid() and veylo_internal.ticket_access(space,ticket);
 if not found then raise exception 'File unavailable';end if;
end;
$$;
revoke all on function public.veylo_attach(uuid,uuid,text,text), public.veylo_attachment(uuid), public.veylo_files(uuid,uuid), public.veylo_remove_attachment(uuid,boolean) from public,anon,authenticated;
grant execute on function public.veylo_attach(uuid,uuid,text,text), public.veylo_attachment(uuid), public.veylo_files(uuid,uuid), public.veylo_remove_attachment(uuid,boolean) to authenticated;
