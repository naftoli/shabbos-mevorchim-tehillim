<?php

declare(strict_types=1);

/**
 * How long a bearer token stays valid.
 *
 * Eight hours is one school day: a morning sign-in still works at dismissal,
 * and an after-school sitting at home still fits. A tab left open overnight
 * is dead by morning. WWTC_TOKEN_TTL (seconds) overrides this. The browser
 * session ends sooner when the tab is closed; this is only the server cap.
 */
const WWTC_DEFAULT_TOKEN_TTL = 28800;

function wwtcResolveTokenTtl(string $configured): int
{
    $ttl = (int) ($configured !== '' ? $configured : WWTC_DEFAULT_TOKEN_TTL);
    return max(300, $ttl);
}

function wwtcTokenTtl(): int
{
    $configured = getenv('WWTC_TOKEN_TTL');
    if ($configured === false || $configured === '') {
        $configured = $_SERVER['WWTC_TOKEN_TTL'] ?? $_ENV['WWTC_TOKEN_TTL'] ?? '';
    }
    return wwtcResolveTokenTtl((string) $configured);
}
