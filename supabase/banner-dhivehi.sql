-- Run once, after admin.sql
alter table app_settings add column if not exists home_banner_title_dv text, add column if not exists home_banner_subtitle_dv text,
  add column if not exists home_banner_cta_text_dv text, add column if not exists announcement_bar_dv text;
