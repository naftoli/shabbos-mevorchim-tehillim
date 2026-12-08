<?php

declare(strict_types=1);

// One school's data must hold only that school's soldiers. The engine's
// setStudentResults() merges every school it has built into the object, so a
// request that built school A before school B used to show A's kids in B's
// "Not done yet" list (and the file cache kept them).
// Run: php tests/php/SchoolDataIsolationTest.php

require __DIR__ . '/../../api/className.php';
require __DIR__ . '/../../api/perfectPlatoon.php';
require __DIR__ . '/../../api/campaignBoard.php';
require __DIR__ . '/../../api/notify.php';

$failures = 0;
function check(string $label, bool $cond): void
{
    global $failures;
    if ($cond) {
        echo "ok   - $label\n";
        return;
    }
    $failures++;
    echo "FAIL - $label\n";
}

/** Stands in for the engine: student arrays merge across schools, classes do not. */
final class MergingEngine
{
    public $classes = [];
    public $users = [];
    public $studentResults = [];
    public $studentDoneResults = [];

    /** @param array<int,array{grade:string,kids:array<int,array{0:string,1:int,2:int}>}> $classes */
    public function build(int $date, array $classes): void
    {
        $meta = [];
        $users = [];
        $quota = [];
        $done = [];
        foreach ($classes as $cid => $class) {
            $meta[$cid] = ['grade' => $class['grade'], 'teacher' => ''];
            foreach ($class['kids'] as $uid => [$name, $q, $d]) {
                $users[$uid] = $name;
                $quota[$date][$cid][$uid] = ['Kapitelach' => $q, 'Minutes' => 0];
                $done[$date][$cid][$uid] = ['Kapitelach' => $d, 'Minutes' => 0];
            }
        }
        // Same as class.shabbosMevorchim.php: setClasses() replaces, the
        // student arrays are merged with array_replace_recursive.
        $this->classes = $meta;
        $this->users = array_replace_recursive($this->users, $users);
        $this->studentResults = array_replace_recursive($this->studentResults, $quota);
        $this->studentDoneResults = array_replace_recursive($this->studentDoneResults, $done);
    }
}

$date = 2461000;
$engine = new MergingEngine();
// School A (built first in the request, e.g. by an army overlay).
$engine->build($date, [
    501 => ['grade' => '3-A', 'kids' => [
        9001 => ['Other School Kid', 20, 0],
        9002 => ['Other School Short', 20, 5],
    ]],
]);
// School 265, built second on the same object.
$engine->build($date, [
    601 => ['grade' => '4-B', 'kids' => [
        7001 => ['Own Kid Done', 20, 20],
        7002 => ['Own Kid Missing', 20, 0],
        7003 => ['Own Kid Short', 20, 7],
    ]],
]);
check('the merged engine really does hold both schools', isset($engine->studentResults[$date][501], $engine->studentResults[$date][601]));

$data = wwtcSchoolDataFromEngine(
    $engine->classes,
    [601 => 60],
    [601 => 27],
    $engine->studentResults,
    $engine->studentDoneResults,
    $engine->users,
    $date
);

$ids = array_map(static function ($s) { return $s['id']; }, $data['students']);
sort($ids);
check('only the school\'s own soldiers come back', $ids === [7001, 7002, 7003]);
check('the class list is only the school\'s own class', array_column($data['classes'], 'id') === [601]);
check('class size counts only its own soldiers', $data['classes'][0]['size'] === 3);

$notDone = wwtcNotCompletedClasses($data['students'], $data['classes']);
$names = [];
foreach ($notDone as $row) {
    foreach ($row['missing'] as $n) {
        $names[] = $n;
    }
}
sort($names);
check('"Not done yet" lists only this school\'s kids', $names === ['Own Kid Missing', 'Own Kid Short']);
check('no class from the other school appears', array_column($notDone, 'classId') === [601]);

// The cached school builder must not go back to the shared wwtcReport().
$src = (string) file_get_contents(__DIR__ . '/../../api/campaignBoard.php');
$start = strpos($src, 'function wwtcSchoolDataRaw(');
$end = strpos($src, 'function wwtcSchoolDataFromEngine(');
$body = ($start !== false && $end !== false) ? substr($src, $start, $end - $start) : '';
$body = (string) preg_replace('#//[^\n]*|/\*.*?\*/#s', '', $body);
check('wwtcSchoolDataRaw builds a fresh engine', strpos($body, 'wwtcSchoolReport(') !== false);
check('wwtcSchoolDataRaw does not use the shared engine', strpos($body, 'wwtcReport(') === false);
$boot = (string) file_get_contents(__DIR__ . '/../../api/bootstrap.php');
check('wwtcSchoolReport creates a new instance each call', (bool) preg_match('/function wwtcSchoolReport\([^)]*\)[^{]*\{\s*\$obj = new ShabbosMevorchim/', $boot));

if ($failures > 0) {
    fwrite(STDERR, "$failures failed\n");
    exit(1);
}
echo "all passed\n";
