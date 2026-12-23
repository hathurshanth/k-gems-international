<?php

use App\Models\User;
use Illuminate\Contracts\Console\Kernel;

require __DIR__.'/../../vendor/autoload.php';
$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
$database = realpath(__DIR__.'/../../../outputs/e2e/portal.sqlite');
if (!$app->environment('browser-test') || !$database || config('database.default') !== 'sqlite'
    || realpath(DB::connection()->getDatabaseName()) !== $database || !getenv('KG_TEST_PASSWORD')) {
    throw new RuntimeException('Only an isolated test portal is permitted.');
}
$user = User::firstOrNew(['email'=>'owner@example.test']);
$user->fill(['name'=>'Browser test','password'=>getenv('KG_TEST_PASSWORD')])->save();
$user->assignRole('Super Administrator');
\App\Models\Laboratory::firstOrCreate(['name'=>'Browser test lab']);
