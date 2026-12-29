-- Requiere la política de escritura del espacio privado de HiriBegi.
create table public.hiribegi_planos (
  id uuid primary key,
  revision integer not null check (revision between 1 and 2147483646),
  actualizado timestamptz not null default now(),
  bloque text not null check (octet_length(bloque) between 40 and 220000)
);
alter table public.hiribegi_planos enable row level security;
revoke all on public.hiribegi_planos from public, anon, authenticated;
grant select,insert on public.hiribegi_planos to anon;
grant update (revision,actualizado,bloque) on public.hiribegi_planos to anon;
-- Misma credencial de servidor que protege el estado de HiriBegi. No se copia a Git.
do $$
declare permiso text;
begin
 select qual into strict permiso from pg_catalog.pg_policies
 where schemaname='public' and tablename='hiribegi_estado'
 and policyname='hb_estado_guardar' and cmd='UPDATE';
 if permiso is null or position('x-hiri-access' in permiso)=0 or position('sha256' in permiso)=0 then
    raise exception 'Se requiere la política de HiriBegi';
 end if;
 execute format('create policy hb_planos_lectura on public.hiribegi_planos for select to anon using (%s)',permiso);
 execute format('create policy hb_planos_crear on public.hiribegi_planos for insert to anon with check ((%s) and revision=1)',permiso);
 execute format('create policy hb_planos_guardar on public.hiribegi_planos for update to anon using (%s) with check (%s)',permiso,permiso);
end $$;
notify pgrst,'reload schema';
