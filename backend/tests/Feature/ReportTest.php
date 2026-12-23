<?php

namespace Tests\Feature;

use App\Filament\Resources\ManageCertificates;
use App\Models\Certificate;
use App\Models\Laboratory;
use App\Models\Product;
use App\Models\User;
use App\Services\MediaLibrary;
use Filament\Actions\Testing\TestAction;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Livewire\Livewire;
use Tests\TestCase;

class ReportTest extends TestCase
{
    use RefreshDatabase;

    public function test_private_report_and_reapproval_after_changes(): void
    {
        $this->seed();
        Storage::fake('local');
        config(['filesystems.media_disk' => 'local']);
        $user = User::factory()->create()->assignRole('Super Administrator');
        $this->actingAs($user);
        $product = Product::create(['name' => 'Sample', 'reference' => 'EX-1', 'slug' => 'item', 'type' => 'Gemstone']);
        $lab = Laboratory::create(['name' => 'Test laboratory']);
        $media = MediaLibrary::upload([UploadedFile::fake()->image('document.jpg', 40, 40)], 'certificate', null)[0];
        $this->get('/admin/certificates')->assertOk();
        Livewire::test(ManageCertificates::class)->callAction('create', [
            'report_number' => 'UNIT-TEST', 'product_id' => $product->id, 'media_id' => $media->id, 'laboratory_id' => $lab->id,
        ])->assertHasNoActionErrors();
        $report = Certificate::sole();
        $page = route('reports.show', $report->uuid);
        $file = route('reports.file', $report->uuid);
        $this->get($page)->assertNotFound();
        $approve = TestAction::make('approve')->table($report);
        $this->actingAs(User::factory()->create()->assignRole('Gemologist'));
        Livewire::test(ManageCertificates::class)->assertActionHidden($approve);
        $this->actingAs($user);
        Livewire::test(ManageCertificates::class)->callAction($approve, [
            'confirmed' => true, 'download_allowed' => false,
        ])->assertHasNoActionErrors();
        $this->get($page)->assertNotFound();
        $product->publication = 'Published';
        $product->save();
        $this->post('/verify', ['laboratory' => $lab->name, 'number' => 'UNIT-TEST'])->assertRedirect($page);
        $this->get($page)->assertOk()->assertSee('data:image')->assertSee('Company record found');
        $this->getJson('/api/v1/products/item')->assertJsonPath('data.verificationUrl', $page);
        $this->get($file)->assertNotFound();
        Livewire::test(ManageCertificates::class)->callAction($approve, [
            'confirmed' => true, 'download_allowed' => true,
        ])->assertHasNoActionErrors();
        $this->get($file)->assertOk();
        $report->refresh()->update(['report_number' => 'UPDATED']);
        $this->get($page)->assertNotFound();
        $this->get($file)->assertNotFound();
    }
}
