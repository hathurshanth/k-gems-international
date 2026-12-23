<?php

namespace Tests\Feature;

use App\Models\User;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class AccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_seeding_is_repeatable_and_grants_nothing_to_unassigned_users(): void
    {
        $this->seed();
        $this->seed();
        $this->assertDatabaseCount('roles', 9);
        $this->assertDatabaseCount('users', 0);
        $user = User::factory()->create();
        $panel = Filament::getPanel('admin');
        $this->assertFalse($user->canAccessPanel($panel));
        $user->assignRole('Read-only Auditor');
        $this->assertTrue($user->canAccessPanel($panel));
        $this->assertTrue($user->can('audit.view'));
        foreach (['users.manage', 'products.edit', 'prices.manage', 'reports.export', 'costs.view'] as $permission) {
            $this->assertFalse($user->can($permission));
        }
        $this->actingAs($user)->get('/admin')->assertOk();
    }

    public function test_first_owner_is_unique_and_password_is_hashed(): void
    {
        $this->seed();
        $password = bin2hex(random_bytes(20));
        foreach ([0, 1] as $n) {
            $this->artisan('kgems:bootstrap-admin')
                ->expectsQuestion('Administrator name', 'Test owner')
                ->expectsQuestion('Email', "test$n@example.test")
                ->expectsQuestion('Password (at least 14 characters)', $password)
                ->expectsQuestion('Confirm password', $password)
                ->assertExitCode($n);
        }
        $this->assertDatabaseCount('users', 1);
        $owner = User::sole();
        $this->assertTrue(password_verify($password, $owner->password));
        $this->assertTrue($owner->can('users.manage'));
        $this->assertSame(1, Role::findByName('Super Administrator')->users()->count());
    }
}
