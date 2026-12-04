<?php

declare(strict_types=1);

/**
 * cPanel cron runs whichever ea-php72 is first on PATH. On this host that is
 * php-cgi, the same binary the other jobs get. These scripts need the CLI
 * SAPI: php-cgi prints an HTTP header block even when the script is silent
 * (and cron would mail it every run), and it does not define STDERR.
 *
 * A cron start has no remote address, so hand off to the CLI binary next to
 * php-cgi. A browser request has a remote address and is refused. If the CLI
 * binary cannot be executed, the caller continues under php-cgi.
 */

function wwtcHandOffToCli(): void
{
    if (!empty($_SERVER['REMOTE_ADDR'])) {
        echo "Run this from cron or a terminal, not from the web.\n";
        exit(1);
    }
    if (PHP_SAPI === 'cli') {
        wwtcEnsureDocumentRoot();
        return;
    }
    $cli = wwtcCliPhpBinary();
    global $argv;
    $args = (isset($argv) && is_array($argv) && $argv !== []) ? $argv : [$_SERVER['SCRIPT_FILENAME'] ?? ''];
    if ($cli !== '' && function_exists('pcntl_exec')) {
        pcntl_exec($cli, $args);
    }
    wwtcEnsureDocumentRoot();
    ini_set('default_mimetype', '');
    header_remove('Content-Type');
    header_remove('X-Powered-By');
}

/** The ShabbosMevorchim class includes from DOCUMENT_ROOT, which cron leaves empty. */
function wwtcEnsureDocumentRoot(): void
{
    if (!empty($_SERVER['DOCUMENT_ROOT'])) {
        return;
    }
    // api/bin -> api -> app root -> public/
    $_SERVER['DOCUMENT_ROOT'] = dirname(__DIR__, 3);
}

function wwtcCliPhpBinary(): string
{
    $candidates = [];
    $binary = (string) PHP_BINARY;
    if (substr($binary, -8) === 'php-cgi') {
        $candidates[] = substr($binary, 0, -4);
    }
    $candidates[] = '/usr/local/bin/ea-php72';
    $candidates[] = '/usr/local/bin/php';
    foreach ($candidates as $path) {
        if ($path !== '' && is_executable($path)) {
            return $path;
        }
    }
    return '';
}
