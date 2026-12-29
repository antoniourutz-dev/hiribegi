-- Plantilla de revisión. No incluye ninguna identidad ni concede acceso a otros proyectos.
-- Crear el bucket privado hiribegi desde Storage y cargar inventario.gz, perfil.json y avisados.json.
-- Sustituir UUID_DEL_PROCESO por el UUID de una cuenta Auth de alcance limitado.
begin;
do $$
begin
 if not exists (select 1 from storage.buckets where id='hiribegi' and public is false) then
  raise exception 'Se requiere el bucket privado hiribegi';
 end if;
 if not exists (select 1 from auth.users where id='UUID_DEL_PROCESO'::uuid) then
  raise exception 'Falta una cuenta de proceso verificada';
 end if;
end $$;
create policy "hiribegi_proceso_leer" on storage.objects for select to authenticated
 using (bucket_id='hiribegi' and name in ('perfil.json','inventario.gz','avisados.json')
  and (select auth.uid())='UUID_DEL_PROCESO'::uuid);
create policy "hiribegi_proceso_estado_insertar" on storage.objects for insert to authenticated
 with check (bucket_id='hiribegi' and name='avisados.json' and (select auth.uid())='UUID_DEL_PROCESO'::uuid);
create policy "hiribegi_proceso_estado_actualizar" on storage.objects for update to authenticated
 using (bucket_id='hiribegi' and name='avisados.json' and (select auth.uid())='UUID_DEL_PROCESO'::uuid)
 with check (bucket_id='hiribegi' and name='avisados.json' and (select auth.uid())='UUID_DEL_PROCESO'::uuid);
commit;
