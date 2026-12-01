<?php

declare(strict_types=1);

/**
 * Army and school dedications (wwtc_dedications). Helpers only; routes live
 * in routes/admin.php. GET /schools/:id also reads through these helpers.
 */

function wwtcDedicationsReady(): bool
{
    return wwtcColumnExists('wwtc_dedications', 'body');
}

/**
 * One body column holds either the original English line, or a JSON object of
 * language code to text. No new column, so the existing table keeps working.
 */
function wwtcDedicationUnpack(string $body): array
{
    $trim = ltrim($body);
    if ($trim !== '' && $trim[0] === '{') {
        $parsed = json_decode($body, true);
        if (is_array($parsed)) {
            $texts = [];
            foreach ($parsed as $code => $value) {
                if (!is_string($code) || !is_string($value)) {
                    continue;
                }
                $line = trim($value);
                if ($line !== '') {
                    $texts[$code] = $line;
                }
            }
            if ($texts) {
                return ['text' => (string) ($texts['en'] ?? ''), 'texts' => $texts];
            }
        }
    }
    return ['text' => $body];
}

function wwtcDedicationPack(string $text, $texts): string
{
    if (!is_array($texts)) {
        return $text;
    }
    $clean = [];
    foreach ($texts as $code => $value) {
        if (!is_string($code) || !is_string($value)) {
            continue;
        }
        $line = trim($value);
        if ($line !== '') {
            $clean[$code] = $line;
        }
    }
    if (!$clean) {
        return '';
    }
    if (count($clean) === 1 && isset($clean['en'])) {
        return $clean['en'];
    }
    $json = json_encode($clean, JSON_UNESCAPED_UNICODE);
    return is_string($json) ? $json : $text;
}

function wwtcDedicationRead(string $scope, int $year, string $month, int $schoolId): ?array
{
    if (!wwtcDedicationsReady()) {
        return null;
    }
    global $MASHPIA_DB;
    $stmt = $MASHPIA_DB->prepare(
        'SELECT body, campaign_year, month_name FROM wwtc_dedications
          WHERE scope = :s AND campaign_year = :y AND month_name = :m AND school_id = :id
          LIMIT 1'
    );
    $stmt->execute([':s' => $scope, ':y' => $year, ':m' => $month, ':id' => $schoolId]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$row) {
        return null;
    }
    $decoded = wwtcDedicationUnpack((string) $row['body']);
    return $decoded + ['year' => (int) $row['campaign_year'], 'month' => (string) $row['month_name']];
}
