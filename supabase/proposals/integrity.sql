-- Staging only. Preserve the documented board format and existing item order.
-- Refuse installation on incompatible records. Do not silently remap IDs.
create function veylo_internal.valid_references(doc jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare
 task_count int;
 group_count int;
begin
 if jsonb_typeof(doc->'items') is distinct from 'array' or jsonb_typeof(doc->'groups') is distinct from 'array'
   or jsonb_typeof(doc->'counter') is distinct from 'number' or (doc->>'counter') !~ '^[1-9][0-9]{0,15}$'
   or (doc->>'counter')::numeric > 9007199254740991 then return false; end if;
 if doc ? 'retentionDays' and not (doc->'retentionDays' in ('0','7','30','60','90','180','365')) then return false; end if;
 if doc ? 'slaHours' then
   if jsonb_typeof(doc->'slaHours') <> 'number' or (doc->>'slaHours') !~ '^(0|[1-9][0-9]{0,3})$'
      or (doc->'slaHours') > '8760'::jsonb then return false; end if;
 end if;
 if doc ? 'slaRules' then
   if jsonb_typeof(doc->'slaRules') <> 'object' then return false; end if;
   if exists(select from jsonb_each(doc->'slaRules') p
     where p.key !~ '^(priority[0-3]|severity[1-3])$'
     or jsonb_typeof(p.value) <> 'number' or p.value::text !~ '^[1-9][0-9]{0,5}$'
     or p.value > '525600'::jsonb) then return false; end if;
 end if;
 if doc ? 'importDays' then
   if jsonb_typeof(doc->'importDays') is distinct from 'object' then return false; end if;
   if exists(select from jsonb_each(doc->'importDays') p where p.key not in ('Google Calendar','Outlook Calendar')
      or p.value not in ('7','14','30','60','90')) then return false; end if;
 end if;
 group_count:=jsonb_array_length(doc->'groups');
 task_count:=jsonb_array_length(doc->'items');
 if group_count=0 or group_count<>(select count(distinct x->>'id') from jsonb_array_elements(doc->'groups') x
    where jsonb_typeof(x->'id')='string' and btrim(x->>'id')<>'') then return false; end if;
 if task_count<>(select count(distinct x->>'id') from jsonb_array_elements(doc->'items') x
    where jsonb_typeof(x->'id')='number' and x->>'id' ~ '^[1-9][0-9]{0,15}$'
    and (x->'id') < (doc->'counter') and jsonb_typeof(x->'group')='string'
    and (not x ? 'dependencies' or jsonb_typeof(x->'dependencies')='array')
    and (not x ? 'archived' or jsonb_typeof(x->'archived')='boolean')
    and (not x ? 'archivedAt' or (jsonb_typeof(x->'archivedAt')='number' and x->>'archivedAt' ~ '^[1-9][0-9]{0,15}$'))) then return false; end if;
 if exists(select from jsonb_array_elements(doc->'items') t where
     t->>'group' not in (select g->>'id' from jsonb_array_elements(doc->'groups') g)) then return false; end if;
 if exists(with task_ids as materialized (select x->'id' id,x->'dependencies' deps from jsonb_array_elements(doc->'items') x)
     select from task_ids a cross join lateral jsonb_array_elements(a.deps) d
     where d=a.id or d not in (select id from task_ids)) then return false; end if;
 return true;
end;
$$;
revoke all on function veylo_internal.valid_references(jsonb) from public,anon,authenticated;
do $$
begin
 if exists(select from public.veylo_workspaces where not veylo_internal.valid_references(board))
    or exists(select from public.veylo_spaces where not veylo_internal.valid_references(board)) then
   raise exception 'Preflight failed. Review incompatible workspace references before applying this proposal.';
 end if;
end;
$$;
create function veylo_internal.guard_references() returns trigger
language plpgsql set search_path='' security definer as $$
begin
 if not veylo_internal.valid_references(new.board) then raise exception 'Invalid workspace references' using errcode='22023'; end if;
 return new;
end;
$$;
revoke all on function veylo_internal.guard_references() from public,anon,authenticated;
create trigger verify_references before insert or update of board on public.veylo_workspaces
 for each row execute function veylo_internal.guard_references();
create trigger verify_references before insert or update of board on public.veylo_spaces
 for each row execute function veylo_internal.guard_references();
