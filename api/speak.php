<?php

declare(strict_types=1);

/**
 * Speak one line for the virtual commander.
 *
 * The browser voice cannot say ches/chaf. The SPA sends an eSpeak phoneme
 * script (ches and chaf are the phoneme x) and this returns a WAV from
 * eSpeak NG, the engine that actually produces that guttural.
 *
 * No shell metacharacters from the script: the line is written to a file and
 * the path is passed as one escaped argument. Requires the espeak-ng binary
 * on the API host. mashpia.com runs PHP 7.2, whose proc_open accepts a
 * command string only — an argument array throws and the API turns that
 * into HTTP 500. This file builds an escaped string instead.
 *
 * This route does not use an API key. A missing espeak-ng (or a disabled
 * proc_open) returns 503, and the page keeps the greeting as text.
 *
 * While Your Virtual Commander is off (the default), the HTTP handler returns
 * 404 and does not start eSpeak. See virtualCommander.php.
 */

require_once __DIR__ . '/virtualCommander.php';

/**
 * One shell-escaped command. Each token is quoted on its own so PHP 7.2
 * receives the same arguments the array form would have passed.
 */
function wwtcSpeakCommand(string $bin, string $wav, string $txt): string
{
    $args = [$bin, '-v', 'en-us', '-s', '142', '-p', '44', '-w', $wav, '-f', $txt];
    $quoted = [];
    foreach ($args as $arg) {
        $quoted[] = escapeshellarg($arg);
    }
    return implode(' ', $quoted);
}

function wwtcSpeakReject(string $script): ?string
{
    if ($script === '' || strlen($script) > 8000) {
        return 'empty';
    }
    if (preg_match('/[^\x09\x0a\x0d\x20-\x7e]/', $script)) {
        return 'bad';
    }
    return null;
}

function wwtcSpeakWav(string $script): ?string
{
    if (wwtcSpeakReject($script) !== null) {
        return null;
    }
    if (!function_exists('proc_open')) {
        return null;
    }
    $bin = trim((string) (getenv('WWTC_ESPEAK') ?: 'espeak-ng'));
    if ($bin === '' || !preg_match('#^[A-Za-z0-9_./+-]+$#', $bin)) {
        return null;
    }
    try {
        $dir = sys_get_temp_dir() . '/wwtc-speak-' . bin2hex(random_bytes(6));
    } catch (\Throwable $e) {
        return null;
    }
    if (!@mkdir($dir, 0700, true) && !is_dir($dir)) {
        return null;
    }
    $txt = $dir . '/line.txt';
    $wav = $dir . '/line.wav';
    if (file_put_contents($txt, $script) === false) {
        @rmdir($dir);
        return null;
    }
    $pipes = [];
    try {
        $proc = proc_open(
            wwtcSpeakCommand($bin, $wav, $txt),
            [1 => ['pipe', 'w'], 2 => ['pipe', 'w']],
            $pipes,
            $dir
        );
    } catch (\Throwable $e) {
        @unlink($txt);
        @rmdir($dir);
        return null;
    }
    if (!is_resource($proc)) {
        @unlink($txt);
        @rmdir($dir);
        return null;
    }
    if (isset($pipes[1]) && is_resource($pipes[1])) {
        fclose($pipes[1]);
    }
    if (isset($pipes[2]) && is_resource($pipes[2])) {
        fclose($pipes[2]);
    }
    $code = proc_close($proc);
    $bytes = ($code === 0 && is_file($wav)) ? file_get_contents($wav) : false;
    @unlink($wav);
    @unlink($txt);
    @rmdir($dir);
    if (!is_string($bytes) || strlen($bytes) < 44) {
        return null;
    }
    return $bytes;
}

function wwtcSpeakHttp(): void
{
    if (!wwtcVirtualCommanderEnabled()) {
        wwtcVirtualCommanderRefuse();
        return;
    }
    wwtcSpeakRespond(file_get_contents('php://input') ?: '');
}

function wwtcSpeakRespond(string $raw): void
{
    if (!wwtcVirtualCommanderEnabled()) {
        wwtcVirtualCommanderRefuse();
        return;
    }
    $in = json_decode($raw, true);
    $script = trim((string) (is_array($in) ? ($in['script'] ?? '') : ''));
    $why = wwtcSpeakReject($script);
    if ($why !== null) {
        http_response_code(422);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['error' => 'Nothing to speak.']);
        return;
    }
    $wav = wwtcSpeakWav($script);
    if ($wav === null) {
        http_response_code(503);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['error' => 'The speaking voice is not available on this server.']);
        return;
    }
    http_response_code(200);
    header('Content-Type: audio/wav');
    header('Content-Length: ' . strlen($wav));
    header('Cache-Control: no-store');
    echo $wav;
}
