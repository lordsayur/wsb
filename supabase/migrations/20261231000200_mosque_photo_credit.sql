-- specs/mosques/spec.md — who to credit for a photo that is not our own. All three,
-- or all empty.
alter table public.mosques
  add column if not exists photo_author text not null default '',
  add column if not exists photo_license text not null default '',
  add column if not exists photo_source text not null default '';
alter table public.mosques drop constraint if exists mosques_photo_credit_check;
alter table public.mosques
  add constraint mosques_photo_credit_check check (
    (photo_author = '') = (photo_license = '')
    and (photo_author = '') = (photo_source = '')
    and char_length(photo_author) <= 200
    and char_length(photo_license) <= 40
    and char_length(photo_source) <= 500
    and (photo_source = '' or photo_source like 'https://%')
  );
