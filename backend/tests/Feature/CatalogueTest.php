<?php

namespace Tests\Feature;

use App\Models\Product;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CatalogueTest extends TestCase
{
    use RefreshDatabase;

    public function test_published_catalogue_is_filtered_and_redacted(): void
    {
        foreach (['Draft', 'Archived', 'Published'] as $status) {
            $product = Product::create(['name' => 'Sample '.$status, 'slug' => strtolower($status), 'reference' => $status,
                'type' => 'Gemstone', 'internal_notes' => 'private note', 'storage_location' => 'vault']);
            $product->publication = $status;
            $product->save();
        }
        $product->prices()->forceCreate(['currency' => 'USD', 'selling' => '654.32', 'purchase' => '123.45']);
        $product->gemstone()->forceCreate(['family' => 'Sapphire']);
        $this->getJson('/api/v1/products?q=Sample')->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.slug', 'published')->assertDontSee('private note')
            ->assertDontSee('vault')->assertDontSee('654.32')->assertDontSee('123.45');
        foreach (['draft', 'archived'] as $slug) {
            $this->getJson('/api/v1/products/'.$slug)->assertNotFound();
        }
        $this->getJson('/api/v1/jewellery')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/v1/gemstones?family=Sapphire')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/products?per_page=1000')->assertUnprocessable();
        $product->show_price = true;
        $product->save();
        $this->getJson('/api/v1/products/published')->assertOk()->assertJsonPath('data.prices.USD', '654.32')
            ->assertDontSee('123.45');
    }
}
