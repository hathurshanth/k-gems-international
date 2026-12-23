<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach (['categories', 'collections'] as $name) {
            Schema::create($name, function (Blueprint $t) {
                $t->id();
                $t->string('name');
                $t->string('slug')->unique();
                $t->text('description')->nullable();
                $t->boolean('visible')->default(false);
                $t->timestamps();
            });
        }
        Schema::create('products', function (Blueprint $t) {
            $t->id();
            $t->string('legacy_id')->nullable()->unique();
            $t->string('reference', 100)->unique();
            $t->string('slug')->unique();
            $t->string('name')->index();
            $t->enum('type', ['Gemstone', 'Fine Jewellery']);
            $t->foreignId('category_id')->nullable()->constrained()->restrictOnDelete();
            $t->text('summary')->nullable();
            $t->longText('description')->nullable();
            $t->text('internal_notes')->nullable();
            $t->enum('availability', ['Available', 'Reserved', 'Sold'])->default('Available');
            $t->enum('publication', ['Draft', 'Published', 'Archived'])->default('Draft');
            $t->boolean('featured')->default(false);
            $t->boolean('new_arrival')->default(false);
            $t->boolean('show_price')->default(false);
            $t->string('storage_location')->nullable();
            $t->json('viewer')->nullable();
            $t->json('palette')->nullable();
            $t->timestamps();
            $t->softDeletes();
            $t->index(['publication', 'type', 'availability']);
        });
        Schema::create('collection_product', function (Blueprint $t) {
            $t->foreignId('product_id')->constrained()->cascadeOnDelete();
            $t->foreignId('collection_id')->constrained()->cascadeOnDelete();
            $t->primary(['collection_id', 'product_id']);
        });
        Schema::create('gemstones', function (Blueprint $t) {
            $t->id();
            $t->foreignId('product_id')->unique()->constrained()->restrictOnDelete();
            $t->decimal('carats', 12, 4)->nullable()->index();
            $t->string('family')->nullable()->index();
            foreach (['species', 'variety', 'colour', 'intensity', 'clarity', 'shape', 'cut', 'dimensions',
                'origin', 'treatment', 'transparency', 'lustre', 'refractive_index', 'specific_gravity',
                'hardness', 'classification', 'linked_study', 'model'] as $field) {
                $t->string($field)->nullable();
            }
            $t->timestamps();
        });
        Schema::create('jewellery', function (Blueprint $t) {
            $t->id();
            $t->foreignId('product_id')->unique()->constrained()->restrictOnDelete();
            foreach (['kind', 'metal', 'purity', 'dimensions', 'ring_size'] as $field) {
                $t->string($field)->nullable();
            }
            $t->decimal('metal_grams', 12, 4)->nullable();
            $t->decimal('total_carats', 12, 4)->nullable();
            $t->timestamps();
        });
        Schema::create('jewellery_gemstones', function (Blueprint $t) {
            $t->foreignId('jewellery_id')->constrained('jewellery')->restrictOnDelete();
            $t->foreignId('gemstone_id')->primary()->constrained()->restrictOnDelete();
            $t->string('role');
            $t->timestamps();
        });
        Schema::create('product_prices', function (Blueprint $t) {
            $t->id();
            $t->foreignId('product_id')->constrained()->restrictOnDelete();
            $t->char('currency', 3);
            foreach (['purchase', 'selling', 'wholesale', 'per_carat', 'discount', 'manufacturing', 'labour'] as $field) {
                $t->decimal($field, 18, 2)->nullable();
            }
            $t->decimal('tax_percent', 7, 4)->nullable();
            $t->unique(['product_id', 'currency']);
            $t->timestamps();
        });
        Schema::create('inventory_movements', function (Blueprint $t) {
            $t->id();
            $t->foreignId('product_id')->constrained()->restrictOnDelete();
            $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $t->string('from_status')->nullable();
            $t->string('to_status');
            $t->text('reason')->nullable();
            $t->timestamp('created_at')->useCurrent()->index();
        });
    }

    public function down(): void
    {
        foreach (['inventory_movements', 'product_prices', 'jewellery_gemstones', 'jewellery',
            'gemstones', 'collection_product', 'products', 'collections', 'categories'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
