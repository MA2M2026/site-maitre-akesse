begin;
select cron.unschedule(jobid) from cron.job where jobname = 'ma2m-assistant-liaisons-expirees';
drop function if exists public.assistant_memoire_autre_canal(text,text);
drop function if exists public.assistant_liaison_site(text,text,text);
drop function if exists public.assistant_liaison_whatsapp(text,text,text,text);
drop table if exists public.assistant_liaisons_canaux;
commit;
