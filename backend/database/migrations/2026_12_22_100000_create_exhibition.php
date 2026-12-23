<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('gemstone_exhibits', function (Blueprint $t) {
            $t->id();
            $t->string('slug')->unique();
            $t->string('name');
            $t->string('family');
            $t->text('colour');
            $t->string('model');
            $t->string('alternate')->nullable();
            $t->string('poster');
            $t->json('profile');
            $t->json('asset_hashes');
            foreach (['tilt', 'yaw', 'scale', 'camera_x', 'camera_y'] as $field) {
                $t->double($field);
            }
            $t->boolean('visible')->default(false);
            $t->unsignedInteger('position')->index();
            $t->unsignedInteger('revision')->default(0);
            $t->timestamps();
        });
        Schema::create('hero_settings', function (Blueprint $t) {
            $t->id();
            $t->string('initial');
            $t->json('featured');
            $t->json('positions');
            $t->boolean('intro_enabled');
            $t->boolean('auto_rotate');
            foreach (['duration', 'orbit_speed', 'rotation_speed', 'particle_intensity'] as $field) {
                $t->double($field);
            }
            $t->unsignedInteger('revision')->default(0);
            $t->char('source_hash', 64);
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('hero_settings');
        Schema::dropIfExists('gemstone_exhibits');
    }
};
