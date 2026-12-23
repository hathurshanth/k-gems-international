<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\Product;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class MediaVisibilityTest extends TestCase
{
    use RefreshDatabase;

    public function test_product_visibility_is_rechecked_before_each_download(): void
    {
        $disk = Storage::fake('local');
        $disk->put('originals/secret.jpg', 'test fixture');
        $product = Product::create(['reference' => 'TEST', 'name' => 'Sample', 'slug' => 'sample', 'type' => 'Gemstone']);
        $media = Media::forceCreate([
            'uuid' => (string) Str::uuid(), 'disk' => 'local', 'path' => 'originals/secret.jpg', 'original_name' => 'source.jpg',
            'mime' => 'image/jpeg', 'kind' => 'photo', 'bytes' => 12, 'sha256' => hash('sha256', 'test fixture'),
        ]);
        $product->media()->attach($media->id);
        $url = route('public.media', $media->uuid);
        $this->get($url)->assertNotFound();
        $product->publication = 'Published';
        $product->save();
        $this->get($url)->assertNotFound();
        $media->public = true;
        $media->save();
        $this->getJson('/api/v1/products/sample')->assertJsonPath('data.photo', $url)
            ->assertDontSee('secret.jpg')->assertDontSee('source.jpg');
        $this->get($url)->assertOk()->assertHeader('Content-Type', 'image/jpeg');
        $product->publication = 'Archived';
        $product->save();
        $this->get($url)->assertNotFound();
    }
}
