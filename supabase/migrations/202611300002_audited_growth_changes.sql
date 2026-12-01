create or replace function public.update_growth_record_audited(
  p_record_id uuid,
  p_changes jsonb,
  p_changed_by uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  previous public.growth_records%rowtype;
  updated public.growth_records%rowtype;
begin
  select * into previous
  from public.growth_records
  where id = p_record_id
  for update;

  if not found then
    return null;
  end if;

  insert into public.growth_record_revisions (
    record_id, tree_id, action, previous_values, changed_by
  ) values (
    previous.id, previous.tree_id, 'update', to_jsonb(previous), p_changed_by
  );

  update public.growth_records
  set
    measured_at = case when p_changes ? 'measured_at' then (p_changes->>'measured_at')::date else previous.measured_at end,
    height_cm = case when p_changes ? 'height_cm' then (p_changes->>'height_cm')::numeric else previous.height_cm end,
    diameter_cm = case when p_changes ? 'diameter_cm' then (p_changes->>'diameter_cm')::numeric else previous.diameter_cm end,
    health_status = case when p_changes ? 'health_status' then (p_changes->>'health_status')::public.health_status else previous.health_status end,
    inoculation_status = case when p_changes ? 'inoculation_status' then (p_changes->>'inoculation_status')::public.inoculation_status else previous.inoculation_status end,
    inoculation_date = case when p_changes ? 'inoculation_date' then nullif(p_changes->>'inoculation_date', '')::date else previous.inoculation_date end,
    inoculation_method = case when p_changes ? 'inoculation_method' then p_changes->>'inoculation_method' else previous.inoculation_method end,
    notes = case when p_changes ? 'notes' then p_changes->>'notes' else previous.notes end
  where id = p_record_id
  returning * into updated;

  return to_jsonb(updated);
end;
$$;

create or replace function public.delete_growth_record_audited(
  p_record_id uuid,
  p_changed_by uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  previous public.growth_records%rowtype;
begin
  select * into previous
  from public.growth_records
  where id = p_record_id
  for update;

  if not found then
    return false;
  end if;

  insert into public.growth_record_revisions (
    record_id, tree_id, action, previous_values, changed_by
  ) values (
    previous.id, previous.tree_id, 'delete', to_jsonb(previous), p_changed_by
  );

  delete from public.growth_records where id = p_record_id;
  return true;
end;
$$;

revoke all on function public.update_growth_record_audited(uuid, jsonb, uuid) from public, anon, authenticated;
revoke all on function public.delete_growth_record_audited(uuid, uuid) from public, anon, authenticated;
grant execute on function public.update_growth_record_audited(uuid, jsonb, uuid) to service_role;
grant execute on function public.delete_growth_record_audited(uuid, uuid) to service_role;
