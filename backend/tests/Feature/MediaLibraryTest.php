<?php

namespace Tests\Feature;

use App\Filament\Resources\ManageMedia;
use App\Models\Media;
use App\Models\Product;
use App\Models\User;
use App\Services\MediaLibrary;
use Filament\Actions\Testing\TestAction;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Livewire\Livewire;
use Tests\TestCase;

class MediaLibraryTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        config(['filesystems.media_disk' => 'local']);
        Storage::fake('local');
        $this->actingAs(User::factory()->create()->assignRole('Super Administrator'));
    }

    public function test_upload_link_and_publish_from_panel(): void
    {
        $this->get('/admin/media')->assertOk();
        $item = Product::create(['name' => 'Sample', 'reference' => 'REF', 'slug' => 'sample', 'type' => 'Gemstone']);
        $file = UploadedFile::fake()->image('photo.png', 48, 48);
        $hash = hash_file('sha256', $file->getRealPath());
        Livewire::test(ManageMedia::class)->callAction('upload', ['files' => [$file], 'kind' => 'photo', 'alt' => 'A gem'])
            ->assertHasNoActionErrors();
        $media = Media::sole();
        $this->assertSame($hash, $media->sha256);
        $this->assertFalse((bool) $media->public);
        Livewire::test(ManageMedia::class)->callAction(TestAction::make('attach')->table($media), [
            'product' => $item->id, 'position' => 1, 'featured' => true, 'detach' => false,
        ])->assertHasNoActionErrors();
        $this->assertTrue($item->media()->exists());
        $this->assertFalse(auth()->user()->can('delete', $media));
        Livewire::test(ManageMedia::class)->callAction(TestAction::make('visibility')->table($media),
            ['public' => true, 'alt' => 'Gem'])->assertHasNoActionErrors();
        $this->get(route('public.media', $media->uuid))->assertNotFound();
        $item->publication = 'Published';
        $item->save();
        $this->get(route('public.media', $media->uuid))->assertOk();
    }

    public function test_invalid_batch_leaves_no_records_or_originals(): void
    {
        try {
            MediaLibrary::upload([UploadedFile::fake()->image('ok.jpg', 32, 32),
                UploadedFile::fake()->createWithContent('fake.png', str_repeat('x', 50))], 'photo', null);
            $this->fail('Invalid image accepted.');
        } catch (ValidationException $error) {
            $this->assertDatabaseCount('media', 0);
            $this->assertEmpty(Storage::disk('local')->files('originals'));
        }
    }

    public function test_self_contained_model_only(): void
    {
        $file = new UploadedFile(base_path('../public/gem-vault-all/topaz-jewel.glb'), 'gem.glb', null, null, true);
        $this->assertSame('model/gltf-binary', MediaLibrary::upload([$file], 'model', null)[0]->mime);
        $external = UploadedFile::fake()->createWithContent('gem.gltf',
            '{"asset":{"version":"2.0"},"meshes":[{}],"buffers":[{"uri":"external.bin"}]}');
        $this->expectException(ValidationException::class);
        MediaLibrary::upload([$external], 'model', null);
    }
}
