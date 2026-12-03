<?php

declare(strict_types=1);

/**
 * Server switch for Your Virtual Commander.
 *
 * Off unless WWTC_VIRTUAL_COMMANDER is 1, true, on, or yes.
 * Set that in the environment (Apache SetEnv or the host env), or define it
 * in mashpia.com/includes/globals.php. While it is off, POST /chat, POST /speak,
 * and POST /realtime-session return 404 and do not call Claude, eSpeak, or
 * OpenAI. The page has its own switch in src/lib/virtualCommander.js.
 *
 * No database and no PHP 8 functions. speak.php loads this before bootstrap.
 * mashpia.com runs PHP 7.2.
 */

function wwtcVirtualCommanderRaw(): string
{
    if (defined('WWTC_VIRTUAL_COMMANDER')) {
        $value = constant('WWTC_VIRTUAL_COMMANDER');
        if (is_bool($value)) {
            return $value ? '1' : '0';
        }
        $text = trim((string) $value);
        if ($text !== '') {
            return $text;
        }
    }
    $env = getenv('WWTC_VIRTUAL_COMMANDER');
    if (is_string($env) && trim($env) !== '') {
        return trim($env);
    }
    if (isset($_SERVER['WWTC_VIRTUAL_COMMANDER'])) {
        $text = trim((string) $_SERVER['WWTC_VIRTUAL_COMMANDER']);
        if ($text !== '') {
            return $text;
        }
    }
    if (isset($_ENV['WWTC_VIRTUAL_COMMANDER'])) {
        $text = trim((string) $_ENV['WWTC_VIRTUAL_COMMANDER']);
        if ($text !== '') {
            return $text;
        }
    }
    return '';
}

function wwtcVirtualCommanderEnabled(): bool
{
    $raw = strtolower(wwtcVirtualCommanderRaw());
    return $raw === '1' || $raw === 'true' || $raw === 'on' || $raw === 'yes';
}

function wwtcVirtualCommanderRefuse(): void
{
    if (!headers_sent()) {
        http_response_code(404);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
    }
    echo '{"error":"Not found."}';
}
