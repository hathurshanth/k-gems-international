<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customers', function (Blueprint $t) {
            $t->id();
            $t->string('legacy_id')->nullable()->unique();
            $t->string('full_name');
            $t->string('company')->nullable();
            $t->string('email')->index();
            $t->string('phone', 32);
            $t->string('whatsapp', 32)->nullable();
            $t->string('country', 80);
            $t->char('preferred_currency', 3)->nullable();
            $t->string('type')->default('Lead');
            $t->text('private_notes')->nullable();
            $t->timestamps();
            $t->softDeletes();
        });
        Schema::create('enquiries', function (Blueprint $t) {
            $t->id();
            $t->string('reference')->unique();
            $t->foreignId('customer_id')->constrained()->restrictOnDelete();
            $t->foreignId('product_id')->nullable()->constrained()->restrictOnDelete();
            $t->foreignId('assigned_to')->nullable()->constrained('users')->nullOnDelete();
            $t->string('intent')->nullable();
            $t->string('gemstone')->nullable();
            $t->string('budget')->nullable();
            $t->text('message');
            $t->string('status')->default('New')->index();
            $t->string('source')->default('website');
            $t->timestamp('follow_up_at')->nullable()->index();
            $t->timestamp('consented_at')->nullable();
            $t->timestamps();
        });
        Schema::create('enquiry_activities', function (Blueprint $t) {
            $t->id();
            $t->foreignId('enquiry_id')->constrained()->restrictOnDelete();
            $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $t->text('note');
            $t->timestamps();
        });
        Schema::create('appointments', function (Blueprint $t) {
            $t->id();
            $t->foreignId('enquiry_id')->constrained()->restrictOnDelete();
            $t->timestamp('requested_at')->index();
            $t->string('status')->default('Requested');
            $t->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['appointments', 'enquiry_activities', 'enquiries', 'customers'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
