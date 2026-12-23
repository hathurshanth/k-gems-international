<?php

namespace Tests\Feature;

use App\Filament\Resources\ManageProducts;
use App\Models\Product;
use App\Models\User;
use App\Services\Pricing;
use App\Services\Stock;
use Filament\Actions\Testing\TestAction;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Livewire\Livewire;
use Tests\TestCase;

class StockTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        $this->actingAs(User::factory()->create()->assignRole('Super Administrator'));
    }

    private function item(string $reference, bool $piece = false): Product
    {
        $product = Product::create(['reference' => $reference, 'slug' => $reference, 'name' => $reference,
            'type' => $piece ? 'Fine Jewellery' : 'Gemstone']);
        if ($piece) {
            $product->jewellery()->create(['kind' => 'Ring']);
        } else {
            $product->gemstone()->create(['family' => 'Sapphire']);
        }

        return $product->refresh();
    }

    private function rejected(callable $operation): void
    {
        try {
            $operation();
            $this->fail('Invalid stock change succeeded.');
        } catch (ValidationException $e) {
            $this->assertNotEmpty($e->errors());
        }
    }

    public function test_allocation_and_sale_lock_all_components(): void
    {
        $ring = $this->item('ring', true);
        $other = $this->item('other', true);
        $main = $this->item('main');
        $side = $this->item('side');
        Stock::allocate($ring, $main->id, 'Main');
        $this->assertFalse(auth()->user()->can('delete', $ring));
        $this->rejected(fn () => Stock::allocate($other, $main->id, 'Main'));
        $this->rejected(fn () => Stock::allocate($ring, $side->id, 'Main'));
        $this->rejected(fn () => Stock::change($main, 'Sold', 'Separate sale'));
        $this->rejected(fn () => Stock::allocate($other, $main->id, null));
        Stock::allocate($ring, $side->id, 'Additional');
        Stock::allocate($ring, $side->id, null);
        $this->assertSame('Available', $side->refresh()->availability);
        Stock::allocate($ring, $side->id, 'Additional');
        Stock::change($ring, 'Sold', 'Counter sale');
        foreach ([$ring, $main, $side] as $product) {
            $this->assertSame('Sold', $product->refresh()->availability);
        }
        $this->rejected(fn () => Stock::change($ring, 'Sold', 'Duplicate sale'));
        $this->rejected(fn () => Stock::allocate($ring, $main->id, null));
        $this->assertDatabaseCount('inventory_movements', 7);
    }

    public function test_corrupt_component_rolls_back_the_entire_sale(): void
    {
        $ring = $this->item('ring', true);
        $a = $this->item('a');
        $b = $this->item('b');
        Stock::allocate($ring, $a->id, 'Main');
        Stock::allocate($ring, $b->id, 'Additional');
        $b->refresh();
        $b->availability = 'Available';
        $b->save();
        $this->rejected(fn () => Stock::change($ring, 'Sold', 'Counter sale'));
        $this->assertSame('Reserved', $a->refresh()->availability);
        $this->assertSame('Available', $ring->refresh()->availability);
        $this->assertDatabaseCount('inventory_movements', 2);
    }

    public function test_costs_protected_on_price_updates(): void
    {
        $product = $this->item('item');
        $values = ['currency' => 'LKR', 'selling' => '120.50', 'show_price' => true];
        Livewire::test(ManageProducts::class)
            ->callAction(TestAction::make('pricing')->table($product), $values + ['purchase' => '75.25'])
            ->assertHasNoActionErrors();
        $this->assertDatabaseHas('product_prices', ['purchase' => '75.25', 'selling' => '120.50']);
        $this->actingAs(User::factory()->create()->assignRole('Inventory Manager'));
        Pricing::save($product, ['selling' => '130.45'] + $values);
        $this->assertDatabaseHas('product_prices', ['purchase' => '75.25', 'selling' => '130.45']);
        $this->rejected(fn () => Pricing::save($product, ['selling' => '1.222'] + $values));
        $this->expectException(AuthorizationException::class);
        Pricing::save($product, $values + ['purchase' => '1.00']);
    }
}
