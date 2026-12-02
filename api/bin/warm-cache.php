<?php

declare(strict_types=1);

// Keeps the costly army-pass cache warm so the public pages that read it
// (/running-totals, /running-totals/breakdown, /stats, /schools) never rebuild
// it on a visitor's request and run past Cloudflare's ~100s limit (a 524).
//
// Each elapsed Shabbos-Mevorchim month's figure comes from a ~60s army pass
// (setArmyResults()+setASR(), cached as army_aggregates.<year>.<jd>):
//
//   - The CURRENT month changes as marks come in, so it is force-rebuilt on
//     every run, so new numbers appear by the next run.
//   - EARLIER months are frozen once their weekend passes and hold a long cache
//     life (wwtcFrozenCacheTtl), so they are only rebuilt when their cache is
//     actually cold or stale — e.g. right after a write flushed the cache. A
//     warm earlier month is a cheap no-op, so running this often does
//     not keep recomputing them.
//
// Run every 5 minutes, as the cPanel account user (so the cache files it writes
// are the same ones Apache reads). Output is not redirected. The script prints
// nothing when every month warms fine, so cron sends no mail. When a month fails,
// it prints a report and exits 1, and cron emails that to the crontab's MAILTO
// address. Cron:
//
//   */5 * * * * ea-php72 /home/mashpia/public_html/shabbos-mevorchim-tehillim/api/bin/warm-cache.php
//
// Add -v when running it by hand to see what each run did.

if (PHP_SAPI !== 'cli') {
    echo "Run this from cron or a terminal, not from the web.\n";
    exit(1);
}

// The legacy ShabbosMevorchim class loads its includes from
// $_SERVER['DOCUMENT_ROOT'], which is empty under cron. Point it at public/.
if (empty($_SERVER['DOCUMENT_ROOT'])) {
    $_SERVER['DOCUMENT_ROOT'] = dirname(__DIR__, 3);
}

require dirname(__DIR__) . '/bootstrap.php';

$warmVerbose = in_array('-v', $argv, true);
$warmStarted = microtime(true);
$warmLines = [];
$warmFailures = [];

// Hold back anything the report code prints (e.g. PHP warnings) so a good run
// stays silent. It is included in the email only if the run fails.
ob_start();

try {
    $year = wwtcYear();
    $current = wwtcCurrentDate();
    $months = wwtcElapsedMonths();
} catch (Throwable $e) {
    $warmFailures[] = 'Could not work out the campaign months: ' . $e->getMessage()
        . ' at ' . $e->getFile() . ':' . $e->getLine();
    $months = [];
}

foreach ($months as $mo) {
    $jd = (int) $mo['jd'];
    $key = "army_aggregates.$year.$jd";
    $producer = static function () use ($jd, $year): array {
        return wwtcComputeArmyAggregates($jd, $year);
    };
    $t = microtime(true);

    try {
        if ($jd === $current) {
            // Force a rebuild so new marks show by the next run. wwtcTryRefresh
            // writes atomically under a non-blocking lock, so an overlapping run
            // simply skips.
            $ran = wwtcTryRefresh(wwtcCacheFile($key), $producer) !== null;
            $warmLines[] = sprintf('%s %s (current) %.1fs', $ran ? 'forced ' : 'skipped', $key, microtime(true) - $t);
            if (!$ran && is_writable(wwtcCacheDir())) {
                // Another run holds the lock and is rebuilding this month right
                // now (common after a flush, since a cold run takes minutes). Its
                // entry may not exist yet, which is fine, so don't check it.
                continue;
            }
        } else {
            // Rebuild only if cold or past the long frozen TTL; a warm month is a
            // cache hit and does no work. Uses the same key/TTL wwtcArmyAggregates()
            // reads, so this just repopulates what a visitor would otherwise have to
            // rebuild inline after a flush.
            wwtcCached($key, $producer, wwtcFrozenCacheTtl());
            $warmLines[] = sprintf('checked %s %.1fs', $key, microtime(true) - $t);
        }

        // The cache writer swallows write errors, so confirm the entry is there.
        if (wwtcCacheRead(wwtcCacheFile($key)) === null) {
            $warmFailures[] = "$key: no cache entry after the run (could not write to " . wwtcCacheDir() . ')';
        }
    } catch (Throwable $e) {
        $warmLines[] = "FAILED  $key";
        $warmFailures[] = "$key: " . get_class($e) . ': ' . $e->getMessage()
            . ' at ' . $e->getFile() . ':' . $e->getLine();
    }
}

$warmStray = trim((string) ob_get_clean());
$warmSecs = round(microtime(true) - $warmStarted, 1);

if ($warmFailures) {
    echo "WWTC warm-cache failed: " . date('Y-m-d h:i:s A') . "\n\n";
    foreach ($warmFailures as $f) {
        echo "- $f\n";
    }
    echo "\nWhat this run did ({$warmSecs}s):\n" . implode("\n", $warmLines) . "\n";
    if ($warmStray !== '') {
        echo "\nOther output:\n$warmStray\n";
    }
    exit(1);
}

if ($warmVerbose) {
    echo implode("\n", $warmLines) . "\n";
    if ($warmStray !== '') {
        echo "\nOther output:\n$warmStray\n";
    }
    echo "done in {$warmSecs}s, no failures\n";
}
