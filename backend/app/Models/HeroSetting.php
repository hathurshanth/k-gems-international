<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class HeroSetting extends Model
{
    protected $fillable = ['initial', 'featured', 'positions', 'intro_enabled', 'auto_rotate', 'duration', 'orbit_speed', 'rotation_speed', 'particle_intensity'];

    protected $casts = ['featured' => 'array', 'positions' => 'array', 'intro_enabled' => 'boolean', 'auto_rotate' => 'boolean'];

    protected $hidden = ['source_hash'];

    protected static function booted(): void
    {
        static::updating(function (self $hero) {
            $hero->revision++;
        });
    }

    public function payload(): array
    {
        return [
            'revision' => $this->revision, 'initial' => $this->initial, 'featured' => $this->featured,
            'positions' => $this->positions, 'introEnabled' => $this->intro_enabled, 'autoRotate' => $this->auto_rotate,
            'duration' => $this->duration, 'orbitSpeed' => $this->orbit_speed,
            'rotationSpeed' => $this->rotation_speed, 'particleIntensity' => $this->particle_intensity,
        ];
    }
}
