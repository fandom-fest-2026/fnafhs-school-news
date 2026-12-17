-- Ejecutar una vez en Supabase > SQL Editor
do $$ declare t text; begin
  foreach t in array array['department_chat_messages','articles','comments','comment_replies'] loop
    if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
create index if not exists department_chat_dept_fecha on public.department_chat_messages (department_id, created_at desc);
