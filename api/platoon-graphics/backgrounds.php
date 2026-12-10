<?php

declare(strict_types=1);

/**
 * Placeholder Perfect Platoon backgrounds.
 *
 * The posters that ship are drawn on the month-less blanks in
 * public/graphics/. Those keep "שבת מברכים"; the renderer paints the
 * Hebrew month for the graphic being made. This map is only the older
 * placeholder path, used when those blanks are missing. Paths are relative
 * to this directory. Drop files in api/platoon-graphics/backgrounds/ (or
 * point WWTC_PLATOON_BACKGROUNDS_DIR at the folder that holds them). The
 * placeholder job refuses to draw when the file for that month is missing.
 *
 * Adar, Adar I, and Adar II are three different keys. A non-leap year uses
 * Adar. A leap year uses Adar I and Adar II, each with its own art.
 *
 * This file does not ship any artwork. Do not invent stand-in designs.
 */

return [
    'Tishrei' => 'backgrounds/tishrei.png',
    'Cheshvan' => 'backgrounds/cheshvan.png',
    'Kislev' => 'backgrounds/kislev.png',
    'Teves' => 'backgrounds/teves.png',
    'Shvat' => 'backgrounds/shvat.png',
    'Adar' => 'backgrounds/adar.png',
    'Adar I' => 'backgrounds/adar-i.png',
    'Adar II' => 'backgrounds/adar-ii.png',
    'Nissan' => 'backgrounds/nissan.png',
    'Iyar' => 'backgrounds/iyar.png',
    'Sivan' => 'backgrounds/sivan.png',
    'Tammuz' => 'backgrounds/tammuz.png',
    'Av' => 'backgrounds/av.png',
    'Elul' => 'backgrounds/elul.png',
];
