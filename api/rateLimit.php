<?php

declare(strict_types=1);

/**
 * Who one rate-limit file counts.
 *
 * No subject means the client IP, which is how the parent handoff caps work.
 * A subject such as a serial number is counted on its own, from every address.
 */
function wwtcRateLimitIdentity(string $bucket, string $ip, string $subject): string
{
    return $bucket . '|' . ($subject !== '' ? $subject : $ip);
}

/**
 * One step of a sign-in counter.
 *
 * $charge true records this try. That is the handoff behavior, and what a
 * wrong soldier date does. $charge false only looks: a full window is refused
 * and a try that is still allowed is not recorded. A correct soldier sign-in
 * looks and does not record, so ordinary use does not fill the window.
 *
 * Returns state, blocked, and dirty. dirty means the caller should write the
 * state back. The window math matches the original counter: a recorded try is
 * refused only once the count is past $limit, and the window restarts once it
 * is $windowSeconds old.
 *
 * @param array<string, mixed>|null $state
 * @return array{state: array<string, mixed>, blocked: bool, dirty: bool}
 */
function wwtcRateLimitAdvance($state, int $now, int $limit, int $windowSeconds, bool $charge): array
{
    if (!is_array($state) || empty($state['started']) || $now - (int) $state['started'] >= $windowSeconds) {
        $state = ['started' => $now, 'count' => 0];
    }
    if (!$charge) {
        return [
            'state' => $state,
            'blocked' => (int) $state['count'] >= $limit,
            'dirty' => false,
        ];
    }
    $state['count']++;
    return [
        'state' => $state,
        'blocked' => (int) $state['count'] > $limit,
        'dirty' => true,
    ];
}
