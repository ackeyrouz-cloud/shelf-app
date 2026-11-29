alter table public.profiles add column if not exists macro_split_custom boolean not null default false;
alter table public.profiles add column if not exists macro_protein_pct smallint check (macro_protein_pct between 0 and 100);
alter table public.profiles add column if not exists macro_carbs_pct smallint check (macro_carbs_pct between 0 and 100);
alter table public.profiles add column if not exists macro_fat_pct smallint check (macro_fat_pct between 0 and 100);
alter table public.profiles drop constraint if exists profiles_macro_split_sums_100;
alter table public.profiles add constraint profiles_macro_split_sums_100
  check (not macro_split_custom or (macro_protein_pct is not null and macro_carbs_pct is not null
         and macro_fat_pct is not null and macro_protein_pct + macro_carbs_pct + macro_fat_pct = 100));
