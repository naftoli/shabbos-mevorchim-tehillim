-- Per-language dedication text. Run once on mashpia when this feature goes live.
-- `body` stays the English line. `bodies` is JSON of the other languages,
-- for example {"he":"…","fr":"…","ru":"…","it":"…"}.
-- Until this column exists, the API keeps saving English only.

ALTER TABLE wwtc_dedications
  ADD COLUMN bodies TEXT NULL AFTER body;
