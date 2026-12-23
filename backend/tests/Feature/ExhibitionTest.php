<?php

namespace Tests\Feature;

use App\Filament\Resources\ManageExhibits;
use App\Models\HeroSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Symfony\Component\Process\Process;
use Tests\TestCase;

class ExhibitionTest extends TestCase
{
    use RefreshDatabase;

    public function test_assets_and_controls_survive_import(): void
    {
        $this->seed();
        (new Process(
            ['node', '--import', 'tsx', 'scripts/export-exhibition.ts', '--fixture'], base_path('..')
        ))->mustRun();
        $this->artisan('kgems:import-exhibition --dry-run')->assertSuccessful();
        $this->assertDatabaseCount('gemstone_exhibits', 0);
        $this->artisan('kgems:import-exhibition --apply')->assertSuccessful();
        $this->getJson('/api/v1/exhibits')->assertOk()->assertJsonCount(25)
            ->assertJsonPath('0.slug', 'sapphire')->assertDontSee('asset_hashes');
        $this->actingAs(User::factory()->create()->assignRole('Staff'));
        $this->get('/admin/exhibits')->assertForbidden();
        $this->actingAs(User::factory()->create()->assignRole('Content Manager'));
        $this->get('/admin/exhibits')->assertOk();
        $hero = HeroSetting::sole();
        Livewire::test(ManageExhibits::class)->callAction('hero', [
            'featured' => array_fill(0, 5, 'sapphire'),
        ] + $hero->toArray())->assertHasActionErrors();
        Livewire::test(ManageExhibits::class)->callAction('hero', [
            'duration' => 15,
        ] + $hero->toArray())->assertHasNoActionErrors();
        $this->artisan('kgems:import-exhibition --apply')->assertSuccessful();
        $this->getJson('/api/v1/hero')->assertOk()->assertJsonPath('duration', 15)
            ->assertJsonPath('featured.0', 'sapphire')->assertJsonCount(5, 'positions');
    }
}
