<?php

use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Spatie\Permission\Models\Role;

Artisan::command('kgems:bootstrap-admin', function () {
    $input = [
        'name' => $this->ask('Administrator name'),
        'email' => $this->ask('Email'),
        'password' => $this->secret('Password (at least 14 characters)'),
        'password_confirmation' => $this->secret('Confirm password'),
    ];
    $validator = Validator::make($input, [
        'name' => 'required|string|max:120',
        'email' => 'required|email|max:254|unique:users,email',
        'password' => 'required|string|min:14|max:72|confirmed',
    ]);
    if ($validator->fails() || strlen((string) $input['password']) > 72) {
        $this->error($validator->errors()->first() ?: 'Password exceeds 72 bytes.');

        return 1;
    }

    return DB::transaction(function () use ($input) {
        $role = Role::where(['name' => 'Super Administrator', 'guard_name' => 'web'])->lockForUpdate()->firstOrFail();
        if ($role->users()->exists()) {
            $this->error('Initial administrator already exists.');

            return 1;
        }
        unset($input['password_confirmation']);
        User::create($input)->assignRole($role);
        $this->info('Initial administrator created.');

        return 0;
    });
})->purpose('Create the first K Gems administrator after seeding roles');
