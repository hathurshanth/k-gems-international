<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('media', function (Blueprint $t) {
            $t->id();
            $t->uuid('uuid')->unique();
            $t->string('disk', 40);
            $t->string('path', 512);
            $t->string('original_name');
            $t->string('mime', 128);
            $t->enum('kind', ['photo', 'video', 'model', 'certificate', 'document'])->index();
            $t->string('alt')->nullable();
            $t->string('thumbnail_path', 512)->nullable();
            $t->unsignedBigInteger('bytes');
            $t->char('sha256', 64)->index();
            $t->boolean('public')->default(false);
            $t->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $t->timestamps();
            $t->unique(['disk', 'path']);
        });
        Schema::create('media_product', function (Blueprint $t) {
            $t->foreignId('product_id')->constrained()->cascadeOnDelete();
            $t->foreignId('media_id')->constrained('media')->restrictOnDelete();
            $t->unsignedInteger('position')->default(0);
            $t->boolean('featured')->default(false);
            $t->primary(['product_id', 'media_id']);
        });
        Schema::create('laboratories', function (Blueprint $t) {
            $t->id();
            $t->string('name')->unique();
            $t->string('website')->nullable();
            $t->timestamps();
        });
        Schema::create('certificates', function (Blueprint $t) {
            $t->id();
            $t->uuid('uuid')->unique();
            $t->foreignId('product_id')->constrained()->restrictOnDelete();
            $t->foreignId('media_id')->nullable()->constrained('media')->restrictOnDelete();
            $t->foreignId('laboratory_id')->constrained()->restrictOnDelete();
            $t->string('report_number', 120)->index();
            $t->unique(['laboratory_id', 'report_number']);
            $t->date('issued_on')->nullable();
            $t->string('report_type')->nullable();
            $t->string('verification_url', 2048)->nullable();
            $t->boolean('public')->default(false);
            $t->boolean('download_allowed')->default(false);
            $t->json('extraction')->nullable();
            $t->foreignId('reviewed_by')->nullable()->constrained('users')->restrictOnDelete();
            $t->timestamp('reviewed_at')->nullable();
            $t->timestamps();
            $t->softDeletes();
        });
    }

    public function down(): void
    {
        foreach (['certificates', 'laboratories', 'media_product', 'media'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
