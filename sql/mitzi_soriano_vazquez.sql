-- =====================================================================
--  ARCHIVOS DIGITALES - Mitzi Soriano Vásquez
--  Copiar TODO este código en Supabase > SQL Editor > New query > Run
-- =====================================================================

-- 1) TABLA (lleva el nombre de la alumna)
create table if not exists public.mitzi_soriano_vasquez (
    id              bigint generated always as identity primary key,
    created_at      timestamptz not null default now(),
    user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
    nombre          text not null,                 -- nombre que se le da al documento
    tipo_documento  text not null,                 -- INE, CURP, Acta de nacimiento, CV, ...
    carpeta         text not null,                 -- Documentos Privados, Cursos de Actualización, ...
    descripcion     text,
    archivo_ruta    text not null,                 -- ruta del archivo dentro del Storage
    archivo_tipo    text                           -- image/png, application/pdf, ...
);

-- 2) SEGURIDAD: cada usuario solo ve y modifica sus propios registros (RLS)
alter table public.mitzi_soriano_vasquez enable row level security;

create policy "ver mis documentos"
    on public.mitzi_soriano_vasquez for select
    to authenticated using (auth.uid() = user_id);

create policy "insertar mis documentos"
    on public.mitzi_soriano_vasquez for insert
    to authenticated with check (auth.uid() = user_id);

create policy "editar mis documentos"
    on public.mitzi_soriano_vasquez for update
    to authenticated using (auth.uid() = user_id);

create policy "eliminar mis documentos"
    on public.mitzi_soriano_vasquez for delete
    to authenticated using (auth.uid() = user_id);

-- 3) STORAGE: bucket privado donde se guardan los documentos y fotos
insert into storage.buckets (id, name, public)
values ('documentos', 'documentos', false)
on conflict (id) do nothing;

-- Cada usuario solo puede usar su propia carpeta dentro del bucket (carpeta = su id)
create policy "subir mis archivos"
    on storage.objects for insert to authenticated
    with check (bucket_id = 'documentos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "ver mis archivos"
    on storage.objects for select to authenticated
    using (bucket_id = 'documentos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "actualizar mis archivos"
    on storage.objects for update to authenticated
    using (bucket_id = 'documentos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "borrar mis archivos"
    on storage.objects for delete to authenticated
    using (bucket_id = 'documentos' and (storage.foldername(name))[1] = auth.uid()::text);
