<?php

namespace Tests\Feature;

use App\Filament\Resources\ManageProducts;
use App\Models\Product;
use App\Models\User;
use Filament\Actions\Testing\TestAction;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Tests\TestCase;

class InventoryPanelTest extends TestCase
{
    use RefreshDatabase;

    public function test_editor_drafts_and_owner_publishes(): void
    {
        $this->seed();
        $editor = User::factory()->create()->assignRole('Inventory Manager');
        $this->actingAs($editor)->get('/admin/products')->assertOk();
        Livewire::test(ManageProducts::class)->callAction('create', [
            'name' => 'Panel sample', 'slug' => 'panel-sample', 'reference' => 'TEST-01',
            'type' => 'Gemstone', 'gemstone' => ['family' => 'Sapphire', 'carats' => '1.25'],
        ])->assertHasNoActionErrors();
        $product = Product::sole();
        $this->assertSame('Draft', $product->publication);
        $this->assertSame('Sapphire', $product->gemstone?->family);
        $action = TestAction::make('setPublished')->table($product);
        Livewire::test(ManageProducts::class)->assertActionHidden($action);
        $owner = User::factory()->create()->assignRole('Super Administrator');
        $this->actingAs($owner);
        Livewire::test(ManageProducts::class)->callAction($action)->assertHasNoActionErrors();
        $this->getJson('/api/v1/products/panel-sample')->assertOk()->assertJsonPath('data.family', 'Sapphire');
    }
}
