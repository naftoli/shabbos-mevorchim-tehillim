<?php

declare(strict_types=1);

// Soldier sign-in attempt cap. No database.
// Run: php tests/php/RateLimitTest.php

require __DIR__ . '/../../api/rateLimit.php';

function expect(bool $ok, string $message): void
{
    if ($ok) {
        echo "ok   - $message\n";
        return;
    }
    fwrite(STDERR, "FAIL - $message\n");
    exit(1);
}

$state = null;
$now = 1700000000;
for ($i = 1; $i <= 10; $i++) {
    $step = wwtcRateLimitAdvance($state, $now, 10, 900, true);
    expect($step['blocked'] === false, "wrong date $i is still a normal mismatch");
    expect($step['dirty'] === true, "wrong date $i is recorded");
    $state = $step['state'];
}
expect((int) $state['count'] === 10, 'ten wrong dates fill the 15 minute window');

$locked = wwtcRateLimitAdvance($state, $now, 10, 900, false);
expect($locked['blocked'] === true, 'the next try is asked to wait');
expect($locked['dirty'] === false, 'a refused try is not recorded again');
expect((int) $locked['state']['count'] === 10, 'the count stays at ten while the window is full');

$state = null;
for ($i = 1; $i <= 9; $i++) {
    $step = wwtcRateLimitAdvance($state, $now, 10, 900, true);
    $state = $step['state'];
}
$right = wwtcRateLimitAdvance($state, $now, 10, 900, false);
expect($right['blocked'] === false, 'the right date works after fewer than ten wrong ones');
expect($right['dirty'] === false, 'a correct sign-in is not recorded');
expect((int) $state['count'] === 9, 'a correct sign-in leaves the failure count alone');
$stillOpen = true;
for ($i = 0; $i < 20; $i++) {
    $again = wwtcRateLimitAdvance($state, $now, 10, 900, false);
    if ($again['blocked'] || $again['dirty']) {
        $stillOpen = false;
    }
}
expect($stillOpen, 'successful sign-ins do not use up the ten tries');
expect((int) $state['count'] === 9, 'successful sign-ins leave the failure count alone');

$fresh = wwtcRateLimitAdvance($state, $now + 900, 10, 900, false);
expect($fresh['blocked'] === false, 'the cap lifts when 15 minutes have passed');
expect((int) $fresh['state']['count'] === 0, 'a new window starts empty');
$held = wwtcRateLimitAdvance(['started' => $now, 'count' => 10], $now + 899, 10, 900, false);
expect($held['blocked'] === true, 'the cap holds through the last second of the window');

$handoff = null;
$blockedOn = 0;
for ($i = 1; $i <= 61; $i++) {
    $step = wwtcRateLimitAdvance($handoff, $now, 60, 900, true);
    $handoff = $step['state'];
    if ($step['blocked']) {
        $blockedOn = $i;
        break;
    }
}
expect($blockedOn === 61, 'a handoff cap of 60 still blocks on the next recorded try');
expect((int) $handoff['count'] === 61, 'the handoff counter still records the try that crosses the cap');

$ipA = wwtcRateLimitIdentity('soldier-login-ip', '203.0.113.8', '');
$ipB = wwtcRateLimitIdentity('soldier-login-ip', '203.0.113.9', '');
$serialFromA = wwtcRateLimitIdentity('soldier-login-serial', '203.0.113.8', '100001');
$serialFromB = wwtcRateLimitIdentity('soldier-login-serial', '198.51.100.4', '100001');
$otherSerial = wwtcRateLimitIdentity('soldier-login-serial', '203.0.113.8', '100002');
expect($ipA !== $ipB, 'each client address has its own cap');
expect($serialFromA === $serialFromB, 'one serial number has one cap from every address');
expect($serialFromA !== $otherSerial, 'two serial numbers have two caps');
expect($ipA !== $serialFromA, 'the address cap and the serial cap are separate');
expect(
    wwtcRateLimitIdentity('parent-handoff', '203.0.113.8', '') === 'parent-handoff|203.0.113.8',
    'handoff files stay keyed by bucket and address'
);
expect(
    hash('sha256', $serialFromA) === hash('sha256', 'soldier-login-serial|100001'),
    'the serial file name does not include the client address'
);

$root = dirname(__DIR__, 2);
$auth = (string) file_get_contents($root . '/api/routes/auth.php');
$boot = (string) file_get_contents($root . '/api/bootstrap.php');
$start = strpos($auth, "\$path === '/soldier/login'");
$end = strpos($auth, "\$path === '/parent/handoff'");
expect($start !== false && $end !== false && $end > $start, 'soldier login is still its own route');
$block = substr($auth, $start, $end - $start);
expect(strpos($block, 'Too many tries. Please wait a few minutes and try again.') !== false, 'the soldier limit says to wait a few minutes');
expect(substr_count($block, 'Too many tries. Please wait a few minutes and try again.') === 1, 'the soldier message is written once');
expect(strpos($block, "wwtcRateLimit('soldier-login-ip', 10, 900,") !== false, 'soldier login is capped by client address');
expect(strpos($block, "wwtcRateLimit('soldier-login-serial', 10, 900, \$serial,") !== false, 'soldier login is capped by serial number');
$select = strpos($block, 'SELECT user_id');
$look = strpos($block, '$limitTries(false)');
$record = strpos($block, '$limitTries(true)');
$token = strpos($block, 'wwtcIssueToken');
expect($look !== false && $select !== false && $look < $select, 'the cap is checked before the date is looked up');
expect($record !== false && $token !== false && $record < $token, 'only a failed guess is recorded');
expect(substr_count($block, '$limitTries(true)') === 2, 'both mismatch paths record a failure');
expect(strpos($auth, "wwtcRateLimit('parent-handoff', 60, 900);") !== false, 'parent handoff keeps its own cap');
expect(strpos($auth, "wwtcRateLimit('kid-handoff', 30, 900);") !== false, 'soldier handoff keeps its own cap');
expect(strpos($boot, 'Too many sign-in attempts. Please try again later.') !== false, 'handoff keeps its existing limit sentence');
expect(strpos($boot, 'wwtcRateLimitAdvance') !== false, 'the limiter still uses the shared counter');
expect(strpos($boot, 'string $subject = \'\', string $message = \'\', bool $charge = true') !== false, 'older callers can omit the new arguments');

echo "ok\n";
