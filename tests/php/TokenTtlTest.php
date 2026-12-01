<?php

declare(strict_types=1);

// Bearer lifetime for a shared school computer. No database.
// Run: php tests/php/TokenTtlTest.php

require __DIR__ . '/../../api/tokenTtl.php';

function expect(bool $ok, string $message): void
{
    if ($ok) {
        echo "ok   - $message\n";
        return;
    }
    fwrite(STDERR, "FAIL - $message\n");
    exit(1);
}

expect(WWTC_DEFAULT_TOKEN_TTL === 8 * 60 * 60, 'default token lasts 8 hours');
expect(WWTC_DEFAULT_TOKEN_TTL === 28800, 'default token is 28800 seconds');
expect(WWTC_DEFAULT_TOKEN_TTL < 12 * 60 * 60, 'shorter than the old 12 hours');

expect(wwtcResolveTokenTtl('') === 28800, 'empty config uses the default');
expect(wwtcResolveTokenTtl('3600') === 3600, 'an override is honored');
expect(wwtcResolveTokenTtl('43200') === 43200, 'a longer override is still allowed');
expect(wwtcResolveTokenTtl('10') === 300, 'a tiny override floors at 5 minutes');
expect(wwtcResolveTokenTtl('0') === 300, 'zero floors at 5 minutes');

$savedEnv = getenv('WWTC_TOKEN_TTL');
$savedServer = $_SERVER['WWTC_TOKEN_TTL'] ?? null;
$savedEnvArr = $_ENV['WWTC_TOKEN_TTL'] ?? null;
putenv('WWTC_TOKEN_TTL');
unset($_SERVER['WWTC_TOKEN_TTL'], $_ENV['WWTC_TOKEN_TTL']);
expect(wwtcTokenTtl() === 28800, 'unset env uses the default');
putenv('WWTC_TOKEN_TTL=7200');
expect(wwtcTokenTtl() === 7200, 'env override is read');
if ($savedEnv === false) {
    putenv('WWTC_TOKEN_TTL');
} else {
    putenv('WWTC_TOKEN_TTL=' . $savedEnv);
}
if ($savedServer === null) {
    unset($_SERVER['WWTC_TOKEN_TTL']);
} else {
    $_SERVER['WWTC_TOKEN_TTL'] = $savedServer;
}
if ($savedEnvArr === null) {
    unset($_ENV['WWTC_TOKEN_TTL']);
} else {
    $_ENV['WWTC_TOKEN_TTL'] = $savedEnvArr;
}

$root = dirname(__DIR__, 2);
$auth = (string) file_get_contents($root . '/api/routes/auth.php');
$boot = (string) file_get_contents($root . '/api/bootstrap.php');
expect(substr_count($auth, 'wwtcTokenTtl()') === 3, 'soldier, handoff, and admin logins share one lifetime');
expect(strpos($auth, '43200') === false, 'auth routes no longer hard-code 12 hours');
expect(strpos($boot, 'wwtcTokenTtl()') !== false, 'issued tokens use the same lifetime');
expect(strpos($boot, '43200') === false, 'bootstrap no longer hard-codes 12 hours');

echo "ok\n";
