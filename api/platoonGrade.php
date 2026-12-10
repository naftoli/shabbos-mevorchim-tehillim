<?php

declare(strict_types=1);

/**
 * Grade → Kitah labels for Perfect Platoon graphics.
 *
 * Grades 1–8 are the labels Sholem specified. Anything else (Pre-1A, 9–12,
 * a blank) has no Kitah name here — the class keeps its own label. Keep this
 * list in step with src/lib/platoonGrade.js.
 *
 * Adar I and Adar II stay distinct. A later leap-year change can rename the
 * calendar; this helper only normalizes the strings we already accept.
 */

function wwtcKitahByGrade(): array
{
    return [
        '1' => 'Kitah Alef',
        '2' => 'Kitah Beis',
        '3' => 'Kitah Gimmel',
        '4' => 'Kitah Daled',
        '5' => 'Kitah Hei',
        '6' => 'Kitah Vov',
        '7' => 'Kitah Zayin',
        '8' => 'Kitah Ches',
    ];
}

/** Kitah name for grades 1–8, or null when this grade has no Kitah label. */
function wwtcKitahLabel(string $grade): ?string
{
    $parsed = wwtcParseGrade($grade);
    if ($parsed === null) {
        return null;
    }
    $map = wwtcKitahByGrade();
    return $map[$parsed] ?? null;
}

/**
 * "1", "Grade 1", "1st", "Kitah Alef", "Alef" → "1".
 * "pre1a" / "Pre-1A" → "pre1a". Unknown text → null.
 */
function wwtcParseGrade(string $raw): ?string
{
    $text = trim($raw);
    if ($text === '') {
        return null;
    }
    if (preg_match('/pre\s*-?\s*1\s*-?\s*a/i', $text)) {
        return 'pre1a';
    }
    $stripped = preg_replace('/^(kitah|kita|grade|class)\s+/i', '', $text);
    $stripped = trim((string) $stripped);
    if (preg_match('/^(\d{1,2})(?:st|nd|rd|th)?$/i', $stripped, $m)) {
        return (string) (int) $m[1];
    }
    $token = strtolower($stripped);
    $token = (string) preg_replace('/[^a-z]/', '', $token);
    $kitah = [
        'alef' => '1', 'aleph' => '1',
        'beis' => '2', 'bais' => '2', 'bet' => '2', 'vet' => '2',
        'gimmel' => '3', 'gimel' => '3',
        'daled' => '4', 'dalet' => '4',
        'hei' => '5', 'hey' => '5', 'hay' => '5',
        'vov' => '6', 'vav' => '6',
        'zayin' => '7', 'zain' => '7', 'zayen' => '7',
        'ches' => '8', 'chet' => '8', 'het' => '8',
    ];
    return $kitah[$token] ?? null;
}

/**
 * The whole string is one grade ("5", "Kitah Hei", "Pre-1A"), or null.
 * A grade plus extra words is not a grade. parseGrade() is unanchored for
 * Pre-1A and drops non-letters, so it is not used on a full class name.
 */
function wwtcStemIsGrade(string $stem): ?string
{
    $stem = trim($stem);
    if ($stem === '') {
        return null;
    }
    if (preg_match('/^pre\s*-?\s*1\s*-?\s*a$/i', $stem)) {
        return 'pre1a';
    }
    if (!preg_match('/^(?:(?:kitah|kita|grade|class)\s+)?(\S+)$/i', $stem, $m)) {
        return null;
    }
    $token = $m[1];
    if (preg_match('/^(\d{1,2})(?:st|nd|rd|th)?$/i', $token, $num)) {
        return (string) (int) $num[1];
    }
    if (!preg_match('/^[A-Za-z]+$/', $token)) {
        return null;
    }
    $parsed = wwtcParseGrade($token);
    if ($parsed === null || $parsed === 'pre1a') {
        return null;
    }
    return $parsed;
}

/** Drop a final number only when it repeats this grade. "Minis 1" at grade 1 → "Minis". */
function wwtcStripRepeatedGrade(string $section, string $grade): string
{
    $section = trim($section);
    if (!preg_match('/^\d{1,2}$/', $grade)) {
        return $section;
    }
    if (!preg_match('/^(.*?)(?:\s+|-)+(\d{1,2})$/', $section, $m)) {
        return $section;
    }
    if ((string) (int) $m[2] !== (string) (int) $grade) {
        return $section;
    }
    return trim($m[1]);
}

/**
 * Grade prefix plus the rest of the name. "1-Minis 1" → grade 1, "Minis 1".
 * "Pre-1A-Kindergarten Boys" → pre1a, "Kindergarten Boys".
 *
 * @return array{grade:string,section:string}|null
 */
function wwtcSplitClassSection(string $name): ?array
{
    if (preg_match_all('/\s*-\s*/', $name, $matches, PREG_OFFSET_CAPTURE)) {
        $found = $matches[0];
        for ($i = count($found) - 1; $i >= 0; $i--) {
            $pos = (int) $found[$i][1];
            $len = strlen($found[$i][0]);
            $left = trim(substr($name, 0, $pos));
            $right = trim(substr($name, $pos + $len));
            $stemGrade = wwtcStemIsGrade($left);
            if ($stemGrade === null || $right === '') {
                continue;
            }
            return ['grade' => $stemGrade, 'section' => $right];
        }
    }
    $words = $name === '' ? [] : explode(' ', $name);
    $count = count($words);
    for ($n = 1; $n < $count; $n++) {
        $left = implode(' ', array_slice($words, 0, $n));
        $stemGrade = wwtcStemIsGrade($left);
        if ($stemGrade === null) {
            continue;
        }
        $right = trim(implode(' ', array_slice($words, $n)));
        if ($right === '') {
            continue;
        }
        return ['grade' => $stemGrade, 'section' => $right];
    }
    return null;
}

/**
 * Canonical class name is "{grade}" or "{grade}-{section}", matching
 * GET /perfect-platoons (class_grade + class_sub). "Kitah Hei-B" and "5-B"
 * become the same key so an imported ledger does not queue a second graphic.
 *
 * A one-word section ("5-B", "4-Boys", "Pre1a-Boys") stays on that key.
 * "1-Minis 1" keeps "Minis" and drops the trailing 1, because that number
 * only repeats the grade. "Pre1a-Kindergarten Boys" keeps both words.
 * A name that is not a grade plus a section stays whole, so two Hebrew
 * classes in one grade do not share a key.
 *
 * legacy: the section matched the old one-word pattern, so the label keeps
 * its hyphen ("Kitah Hei-B"). Otherwise the label uses " · ".
 *
 * @return array{grade:string,className:string,section:string,legacy:bool,unparsed:bool}
 */
function wwtcNormalizeClassParts(string $className, string $gradeRaw = ''): array
{
    $className = trim((string) preg_replace('/\s+/', ' ', str_replace(['–', '—'], '-', $className)));
    $gradeRaw = trim($gradeRaw);
    $grade = wwtcParseGrade($gradeRaw);
    $section = '';
    $legacy = false;
    $sawGradePrefix = false;
    $sameGradeRemainder = false;

    $applyStem = static function (string $stem, string $suffix) use (&$grade, &$section, &$legacy): bool {
        $stemGrade = wwtcStemIsGrade($stem);
        if ($stemGrade === null) {
            return false;
        }
        if (wwtcParseGrade($suffix) !== null) {
            return false;
        }
        $grade = $grade ?? $stemGrade;
        $section = $suffix;
        $legacy = true;
        return true;
    };

    if (preg_match('/^(.*?)\s*-\s*([A-Za-z0-9]+)$/', $className, $m)) {
        $applyStem($m[1], $m[2]);
    }
    if ($section === '' && preg_match('/^(.*)\s+([A-Za-z0-9]{1,12})$/', $className, $m)) {
        $applyStem($m[1], $m[2]);
    }
    if ($section === '') {
        $split = wwtcSplitClassSection($className);
        if ($split !== null) {
            $sawGradePrefix = true;
            $grade = $grade ?? $split['grade'];
            $resolved = $grade !== null ? $grade : $split['grade'];
            $candidate = wwtcStripRepeatedGrade($split['section'], (string) $resolved);
            $candidateGrade = wwtcStemIsGrade($candidate);
            if ($candidate !== '' && $candidateGrade === null) {
                $section = $candidate;
            } elseif ($candidateGrade !== null && $candidateGrade === $resolved) {
                $sameGradeRemainder = true;
            }
        }
    }
    if ($grade === null) {
        $grade = wwtcStemIsGrade($className);
    }
    if ($grade === null) {
        $fallbackGrade = $gradeRaw !== '' ? $gradeRaw : $className;
        $fallbackClass = $className !== '' ? $className : $fallbackGrade;
        return [
            'grade' => $fallbackGrade,
            'className' => $fallbackClass,
            'section' => '',
            'legacy' => false,
            'unparsed' => false,
        ];
    }
    if ($section === '' && $className !== '' && wwtcStemIsGrade($className) === null && preg_match('/^[A-Za-z0-9]+$/', $className)) {
        $section = $className;
        $legacy = true;
    }
    if (!$sawGradePrefix && $section === '' && $grade !== null && $className !== '' && wwtcStemIsGrade($className) === null) {
        $candidate = wwtcStripRepeatedGrade($className, $grade);
        if ($candidate !== '' && $candidate !== $className && wwtcStemIsGrade($candidate) === null) {
            $section = $candidate;
        }
    }
    if (!$sameGradeRemainder && $section === '' && $className !== '' && wwtcStemIsGrade($className) === null && $className !== $grade) {
        return [
            'grade' => $grade,
            'className' => $className,
            'section' => '',
            'legacy' => false,
            'unparsed' => true,
        ];
    }
    $classOut = $section !== '' ? $grade . '-' . $section : $grade;
    return [
        'grade' => $grade,
        'className' => $classOut,
        'section' => $section,
        'legacy' => $legacy && $section !== '',
        'unparsed' => false,
    ];
}

/**
 * What the renderer prints. A one-word section keeps the hyphen it already
 * had ("Kitah Hei-B", "Kitah Daled-Boys"). A section that used to be dropped
 * — several words, or a trailing copy of the grade — joins with " · "
 * ("Kitah Alef · Minis"). No Kitah name: a one-word class stays "pre1a-A";
 * "Pre1a-Kindergarten Boys" keeps "Kindergarten Boys". A name that is not a
 * grade plus a section is printed as itself.
 */
function wwtcPlatoonClassLabel(string $grade, string $className): string
{
    $parts = wwtcNormalizeClassParts($className, $grade);
    if (!empty($parts['unparsed'])) {
        return $parts['className'] !== '' ? $parts['className'] : $parts['grade'];
    }
    $kitah = wwtcKitahLabel($parts['grade']);
    if ($kitah === null) {
        if ($parts['section'] !== '' && empty($parts['legacy'])) {
            return $parts['section'];
        }
        return $parts['className'] !== '' ? $parts['className'] : $parts['grade'];
    }
    if ($parts['section'] === '') {
        return $kitah;
    }
    $sep = !empty($parts['legacy']) ? '-' : ' · ';
    return $kitah . $sep . $parts['section'];
}

/**
 * Class name to store so a later page load prints the same label the poster
 * was drawn with. One-word classes stay canonical ("Kitah Hei-B" → "5-B").
 * "1-Minis 1" is kept whole: storing "1-Minis" would draw the old hyphen label.
 */
function wwtcPlatoonLedgerClassName(string $className, string $gradeRaw = ''): string
{
    $parts = wwtcNormalizeClassParts($className, $gradeRaw);
    $gradeForLabel = trim($gradeRaw) !== '' ? trim($gradeRaw) : $parts['grade'];
    $fromOriginal = wwtcPlatoonClassLabel($gradeForLabel, $className);
    $fromCanonical = wwtcPlatoonClassLabel($parts['grade'], $parts['className']);
    if ($fromOriginal === $fromCanonical) {
        return $parts['className'];
    }
    $original = trim($className);
    return $original !== '' ? $original : $parts['className'];
}

/**
 * Campaign month spellings. Adar I and Adar II are not folded into Adar.
 * "Adar 1" / "Adar 2" are the same two leap-year months.
 */
function wwtcNormalizeCampaignMonth(string $month): string
{
    $raw = trim((string) preg_replace('/\s+/', ' ', $month));
    $key = strtolower($raw);
    $key = str_replace(['_', '.'], ' ', $key);
    $key = trim((string) preg_replace('/\s+/', ' ', $key));
    $compact = str_replace(' ', '', $key);
    $map = [
        'adar i' => 'Adar I',
        'adar 1' => 'Adar I',
        'adari' => 'Adar I',
        'adar1' => 'Adar I',
        'adar ii' => 'Adar II',
        'adar 2' => 'Adar II',
        'adarii' => 'Adar II',
        'adar2' => 'Adar II',
        'adar' => 'Adar',
        'shevat' => 'Shvat',
        'shvat' => 'Shvat',
        'cheshvon' => 'Cheshvan',
        'cheshvan' => 'Cheshvan',
        'kisleiv' => 'Kislev',
        'kislev' => 'Kislev',
        'tevet' => 'Teves',
        'teves' => 'Teves',
        'tamuz' => 'Tammuz',
        'tammuz' => 'Tammuz',
        'tishrei' => 'Tishrei',
        'tishri' => 'Tishrei',
        'nissan' => 'Nissan',
        'nisan' => 'Nissan',
        'iyar' => 'Iyar',
        'iyyar' => 'Iyar',
        'sivan' => 'Sivan',
        'av' => 'Av',
        'elul' => 'Elul',
    ];
    if (isset($map[$key])) {
        return $map[$key];
    }
    if (isset($map[$compact])) {
        return $map[$compact];
    }
    return $raw;
}
