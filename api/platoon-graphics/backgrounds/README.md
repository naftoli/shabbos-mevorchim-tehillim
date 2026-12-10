# Month backgrounds

The finished posters use the month-less blanks in `public/graphics/`. The
renderer draws the Hebrew month into the header, so one blank serves every
month.

This folder is the older placeholder path, used only when those blanks are
missing. Cheshvan then cannot reuse Tishrei's file.

Put one image per month in this folder, named as `backgrounds.php` expects
(`cheshvan.png`, `adar-i.png`, `adar-ii.png`, and the rest). PNG, JPEG, and
WebP all load. The renderer scales the file to 1080×1080.

`Adar`, `Adar I`, and `Adar II` are three files. A leap year needs both Adar
files. A non-leap year needs `adar.png`.

These files are not in git on purpose. The daily job stops with a message
that names the missing path rather than drawing a made-up poster.
