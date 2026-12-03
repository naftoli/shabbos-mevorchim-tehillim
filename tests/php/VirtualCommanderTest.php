<?php

declare(strict_types=1);

// The Virtual Commander endpoints stay in the tree and refuse while the
// server switch is off. No database. Run: php tests/php/VirtualCommanderTest.php

require __DIR__ . '/../../api/speak.php';

function expect(bool $ok, string $message): void
{
    if ($ok) {
        echo "ok   - $message\n";
        return;
    }
    fwrite(STDERR, "FAIL - $message\n");
    exit(1);
}

function clearCommanderSetting(): void
{
    putenv('WWTC_VIRTUAL_COMMANDER');
    unset($_SERVER['WWTC_VIRTUAL_COMMANDER'], $_ENV['WWTC_VIRTUAL_COMMANDER']);
}

function procOpenEnabled(): bool
{
    if (!function_exists('proc_open')) {
        return false;
    }
    $disabled = array_map('trim', explode(',', (string) ini_get('disable_functions')));
    return !in_array('proc_open', $disabled, true);
}

function phpEval(string $code): string
{
    $bin = defined('PHP_BINARY') ? PHP_BINARY : 'php';
    $out = shell_exec(escapeshellarg($bin) . ' -r ' . escapeshellarg($code));
    return is_string($out) ? trim($out) : '';
}

// Speak responses set headers, so capture them before this file prints anything.
clearCommanderSetting();
$markerDir = sys_get_temp_dir() . '/wwtc-vc-' . getmypid();
@mkdir($markerDir, 0700, true);
$marker = $markerDir . '/called';
$bin = $markerDir . '/espeak-ng';
$payload = str_repeat('A', 44);
$sh = "#!/bin/sh\n"
    . "prev=\n"
    . "for arg in \"\$@\"; do\n"
    . "  if [ \"\$prev\" = \"-w\" ]; then\n"
    . "    printf %s " . escapeshellarg($payload) . " > \"\$arg\"\n"
    . "  fi\n"
    . "  prev=\$arg\n"
    . "done\n"
    . "touch " . escapeshellarg($marker) . "\n";
file_put_contents($bin, $sh);
chmod($bin, 0755);
@unlink($marker);
putenv('WWTC_ESPEAK=' . $bin);
putenv('WWTC_VIRTUAL_COMMANDER=0');

ob_start();
wwtcSpeakRespond('{"script":"[[x\'ESvn]]"}');
$offBody = ob_get_clean();
$offCode = http_response_code();
$offCalled = is_file($marker);

ob_start();
wwtcSpeakHttp();
$httpBody = ob_get_clean();
$httpCode = http_response_code();

putenv('WWTC_VIRTUAL_COMMANDER=1');
@unlink($marker);
ob_start();
wwtcSpeakRespond('{"script":"[[x\'ESvn]]"}');
$onBody = ob_get_clean();
$onCode = http_response_code();
$onCalled = is_file($marker);
$canRunVoice = procOpenEnabled();

clearCommanderSetting();
putenv('WWTC_ESPEAK');
@unlink($bin);
@unlink($marker);
@rmdir($markerDir);

$root = dirname(__DIR__, 2);
$switch = $root . '/api/virtualCommander.php';

expect(wwtcVirtualCommanderEnabled() === false, 'the commander server switch defaults to off');
expect(wwtcVirtualCommanderRaw() === '', 'an unset switch has no value');

putenv('WWTC_VIRTUAL_COMMANDER=1');
expect(wwtcVirtualCommanderEnabled() === true, '1 turns the commander endpoints on');
putenv('WWTC_VIRTUAL_COMMANDER=TRUE');
expect(wwtcVirtualCommanderEnabled() === true, 'true turns the commander endpoints on');
putenv('WWTC_VIRTUAL_COMMANDER=on');
expect(wwtcVirtualCommanderEnabled() === true, 'on turns the commander endpoints on');
putenv('WWTC_VIRTUAL_COMMANDER= yes ');
expect(wwtcVirtualCommanderEnabled() === true, 'yes turns the commander endpoints on');
putenv('WWTC_VIRTUAL_COMMANDER=0');
expect(wwtcVirtualCommanderEnabled() === false, '0 keeps the commander endpoints off');
putenv('WWTC_VIRTUAL_COMMANDER=false');
expect(wwtcVirtualCommanderEnabled() === false, 'false keeps the commander endpoints off');
putenv('WWTC_VIRTUAL_COMMANDER=off');
expect(wwtcVirtualCommanderEnabled() === false, 'off keeps the commander endpoints off');
putenv('WWTC_VIRTUAL_COMMANDER=no');
expect(wwtcVirtualCommanderEnabled() === false, 'no keeps the commander endpoints off');

clearCommanderSetting();
$_SERVER['WWTC_VIRTUAL_COMMANDER'] = '1';
expect(wwtcVirtualCommanderEnabled() === true, 'Apache SetEnv is read from $_SERVER');
clearCommanderSetting();
$_ENV['WWTC_VIRTUAL_COMMANDER'] = 'on';
expect(wwtcVirtualCommanderEnabled() === true, '$_ENV is read when the process env is empty');
clearCommanderSetting();

$childOff = 'putenv("WWTC_VIRTUAL_COMMANDER");'
    . 'unset($_SERVER["WWTC_VIRTUAL_COMMANDER"], $_ENV["WWTC_VIRTUAL_COMMANDER"]);'
    . 'require ' . var_export($switch, true) . ';'
    . 'echo wwtcVirtualCommanderEnabled() ? "on" : "off";';
expect(phpEval($childOff) === 'off', 'a fresh process with no setting is off');

$childDefine = 'putenv("WWTC_VIRTUAL_COMMANDER");'
    . 'unset($_SERVER["WWTC_VIRTUAL_COMMANDER"], $_ENV["WWTC_VIRTUAL_COMMANDER"]);'
    . 'define("WWTC_VIRTUAL_COMMANDER", "1");'
    . 'require ' . var_export($switch, true) . ';'
    . 'echo wwtcVirtualCommanderEnabled() ? "on" : "off";';
expect(phpEval($childDefine) === 'on', 'define() in globals.php turns the endpoints on');

$childDefineWins = 'putenv("WWTC_VIRTUAL_COMMANDER=1");'
    . 'define("WWTC_VIRTUAL_COMMANDER", false);'
    . 'require ' . var_export($switch, true) . ';'
    . 'echo wwtcVirtualCommanderEnabled() ? "on" : "off";';
expect(phpEval($childDefineWins) === 'off', 'a false constant keeps the endpoints off even if the env is on');

expect($offCode === 404, 'a speak request is 404 while the commander is off');
expect($offBody === '{"error":"Not found."}', 'a speak request returns a short JSON error while off');
expect($offCalled === false, 'eSpeak is not started while the commander is off');
expect($httpCode === 404 && $httpBody === '{"error":"Not found."}', 'POST /speak refuses before it reads a script');
expect($onCode !== 404 && $onBody !== '{"error":"Not found."}', 'turning the switch on leaves the speak handler in place');
if ($canRunVoice) {
    expect($onCalled === true, 'turning the switch on allows eSpeak to run');
    expect($onCode === 200 && $onBody === $payload, 'a wav is returned only after the switch is on');
} else {
    expect($onCode === 503, 'without proc_open the speak handler still fails closed as unavailable');
}

$switchSource = (string) file_get_contents($switch);
expect(strpos($switchSource, 'str_contains') === false, 'the switch file does not use str_contains');
expect(strpos($switchSource, 'str_starts_with') === false, 'the switch file does not use str_starts_with');
expect(strpos($switchSource, 'fn(') === false, 'the switch file does not use arrow functions');
expect(strpos($switchSource, '??=') === false, 'the switch file does not use PHP 7.4 assignment');
expect(strpos($switchSource, '?->') === false, 'the switch file does not use nullsafe calls');

$speak = (string) file_get_contents($root . '/api/speak.php');
$respondAt = strpos($speak, 'function wwtcSpeakRespond');
$gateAt = strpos($speak, 'wwtcVirtualCommanderEnabled', $respondAt === false ? 0 : $respondAt);
$wavAt = strpos($speak, 'wwtcSpeakWav(', $respondAt === false ? 0 : $respondAt);
expect($respondAt !== false && $gateAt !== false && $wavAt !== false && $gateAt < $wavAt, 'the speak handler checks the switch before eSpeak');
expect(strpos($speak, 'function wwtcSpeakWav') !== false, 'the eSpeak helper is still in the tree');

$route = (string) file_get_contents($root . '/api/routes/speak.php');
$dev = (string) file_get_contents($root . '/api/dev-router.php');
expect(strpos($route, 'wwtcSpeakHttp()') !== false, 'the /speak route still calls the speak handler');
expect(strpos($dev, 'wwtcSpeakHttp()') !== false, 'the dev router still calls the speak handler');

$soldier = (string) file_get_contents($root . '/api/routes/soldier.php');
preg_match_all('/if \(!wwtcVirtualCommanderEnabled\(\)\)/', $soldier, $gates);
expect(count($gates[0]) === 2, 'only the chat and realtime routes consult the commander switch');
expect(strpos($soldier, 'wwtcMissionIdAsOf') !== false, 'soldier self-report is unchanged');
expect(strpos($soldier, "path === '/me/ladder'") !== false, 'the ladder route is unchanged');

$chatAt = strpos($soldier, "\$path === '/chat'");
$reportAt = strpos($soldier, 'signed-in soldier\'s own self-report', $chatAt === false ? 0 : $chatAt);
$chat = ($chatAt === false || $reportAt === false) ? '' : substr($soldier, $chatAt, $reportAt - $chatAt);
expect(strpos($chat, 'wwtcVirtualCommanderRefuse()') !== false, 'POST /chat refuses while the commander is off');
expect(strpos($chat, 'wwtcGeneralAsk(') !== false && strpos($chat, 'wwtcVirtualCommanderRefuse()') < strpos($chat, 'wwtcGeneralAsk('), 'POST /chat refuses before Claude');

$rtAt = strpos($soldier, "\$path === '/realtime-session'");
$rt = ($rtAt === false || $chatAt === false) ? '' : substr($soldier, $rtAt, $chatAt - $rtAt);
expect(strpos($rt, 'wwtcVirtualCommanderRefuse()') !== false, 'POST /realtime-session refuses while the commander is off');
expect(strpos($rt, 'require_once') !== false && strpos($rt, 'wwtcVirtualCommanderRefuse()') < strpos($rt, 'require_once'), 'the realtime route refuses before loading the voice handler');
expect(strpos($rt, "__DIR__ . '/../realtime-session.php'") !== false, 'the router loads api/realtime-session.php');
expect(strpos($rt, "__DIR__ . '/realtime-session.php'") === false, 'the router does not look beside the route file for the session script');

$session = (string) file_get_contents($root . '/api/realtime-session.php');
$fnAt = strpos($session, 'function wwtcHandleRealtimeSession');
$fnGate = strpos($session, 'wwtcVirtualCommanderEnabled', $fnAt === false ? 0 : $fnAt);
$curlAt = strpos($session, 'curl_init', $fnAt === false ? 0 : $fnAt);
$keyAt = strpos($session, 'wwtcOpenAiKey(', $fnAt === false ? 0 : $fnAt);
expect($fnGate !== false && $curlAt !== false && $fnGate < $curlAt, 'the realtime handler refuses before OpenAI');
expect($keyAt !== false && $fnGate < $keyAt, 'the realtime handler refuses before it reads the OpenAI key');
expect(strpos($session, 'function wwtcHandleRealtimeSession') !== false, 'the realtime handler is still in the tree');

$readme = (string) file_get_contents($root . '/api/README.md');
expect(strpos($readme, 'WWTC_VIRTUAL_COMMANDER') !== false, 'the API readme documents the server switch');
expect(strpos($readme, 'src/lib/virtualCommander.js') !== false, 'the API readme points at the page switch');

echo "ok\n";
