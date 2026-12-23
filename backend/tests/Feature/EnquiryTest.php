<?php

namespace Tests\Feature;

use App\Filament\Resources\ManageEnquiries;
use App\Models\Enquiry;
use App\Models\User;
use Filament\Actions\Testing\TestAction;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Tests\TestCase;

class EnquiryTest extends TestCase
{
    use RefreshDatabase;

    public function test_submission_filters_unknown_products_and_requires_consent(): void
    {
        $body = ['fullName' => 'Test lead', 'email' => 'lead@example.test', 'phone' => '+94 1234567',
            'country' => 'Sri Lanka', 'message' => 'Please arrange a private viewing.',
            'startedAt' => now()->getTimestampMs() - 5000, 'consent' => true];
        $this->postJson('/api/v1/enquiries', ['consent' => false] + $body)->assertUnprocessable();
        $this->postJson('/api/v1/enquiries', ['productSlug' => 'missing'] + $body)->assertUnprocessable();
        $this->assertDatabaseCount('customers', 0);
        $this->postJson('/api/v1/enquiries', $body)->assertCreated()->assertJsonStructure(['reference'])
            ->assertDontSee('lead@example.test');
        $this->postJson('/api/v1/appointments', $body + ['appointmentAt' => now()->addDay()->toIso8601String()])->assertCreated();
        $this->assertDatabaseCount('appointments', 1);
        $this->assertDatabaseCount('enquiries', 2);
        $this->postJson('/api/v1/enquiries', $body)->assertCreated();
        $this->postJson('/api/v1/enquiries', $body)->assertTooManyRequests();
        $this->seed();
        $staff = User::factory()->create()->assignRole('Staff');
        $this->actingAs($staff)->get('/admin/enquiries')->assertForbidden();
        $agent = User::factory()->create()->assignRole('Sales Manager');
        $this->actingAs($agent)->get('/admin/enquiries')->assertOk();
        $record = Enquiry::firstOrFail();
        Livewire::test(ManageEnquiries::class)
            ->callAction(TestAction::make('edit')->table($record), [
                'status' => 'Contacted', 'assigned_to' => $agent->id,
            ])->assertHasNoActionErrors();
        $this->assertSame('Contacted', $record->refresh()->status);
        $this->assertDatabaseCount('enquiry_activities', 1);
    }
}
