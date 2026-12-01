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

function wwtcDedicationBodiesReady(): bool
{
    return wwtcDedicationsReady() && wwtcColumnExists('wwtc_dedications', 'bodies');
}

/** @param array<string, mixed> $input */
function wwtcDedicationTexts(array $input, string $english): array
{
    $texts = [];
    $english = trim($english);
    if ($english !== '') {
        $texts['en'] = $english;
    }
    $raw = $input['texts'] ?? null;
    if (!is_array($raw)) {
        return $texts;
    }
    foreach ($raw as $code => $value) {
        if (!is_string($code) || !preg_match('/^[a-z]{2}$/', $code)) {
            continue;
        }
        $line = trim((string) $value);
        if ($line === '') {
            continue;
        }
        if ($code === 'en') {
            $texts['en'] = $line;
            continue;
        }
        $texts[$code] = $line;
    }
    return $texts;
}

function wwtcDedicationRead(string $scope, int $year, string $month, int $schoolId): ?array
{
    if (!wwtcDedicationsReady()) {
        return null;
    }
    global $MASHPIA_DB;
    $columns = wwtcDedicationBodiesReady()
        ? 'body, bodies, campaign_year, month_name'
        : 'body, campaign_year, month_name';
    $stmt = $MASHPIA_DB->prepare(
        "SELECT $columns FROM wwtc_dedications
          WHERE scope = :s AND campaign_year = :y AND month_name = :m AND school_id = :id
          LIMIT 1"
    );
    $stmt->execute([':s' => $scope, ':y' => $year, ':m' => $month, ':id' => $schoolId]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$row) {
        return null;
    }
    $texts = ['en' => (string) $row['body']];
    if (trim($texts['en']) === '') {
        unset($texts['en']);
    }
    if (isset($row['bodies']) && $row['bodies'] !== null && $row['bodies'] !== '') {
        $extra = json_decode((string) $row['bodies'], true);
        if (is_array($extra)) {
            foreach ($extra as $code => $value) {
                if (!is_string($code) || !is_string($value) || !preg_match('/^[a-z]{2}$/', $code) || $code === 'en') {
                    continue;
                }
                $line = trim($value);
                if ($line !== '') {
                    $texts[$code] = $line;
                }
            }
        }
    }
    $english = $texts['en'] ?? '';
    if ($texts === [] && $english === '') {
        return null;
    }
    return [
        'text' => $english,
        'texts' => $texts,
        'year' => (int) $row['campaign_year'],
        'month' => (string) $row['month_name'],
    ];
}
