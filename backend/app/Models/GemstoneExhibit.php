<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class GemstoneExhibit extends Model
{
    protected $fillable = ['name', 'family', 'colour', 'profile', 'tilt', 'yaw', 'scale', 'camera_x', 'camera_y', 'position'];

    protected $casts = ['profile' => 'array', 'asset_hashes' => 'array', 'visible' => 'boolean', 'position' => 'integer'];

    protected $hidden = ['id', 'asset_hashes', 'position', 'created_at', 'updated_at'];

    protected static function booted(): void
    {
        static::updating(function (self $study) {
            $study->revision++;
        });
    }

    public function payload(): array
    {
        $payload = $this->toArray();
        unset($payload['camera_x'],$payload['camera_y']);
        if (! $this->alternate) {
            unset($payload['alternate']);
        }

        return $payload + ['cameraX' => $this->camera_x, 'cameraY' => $this->camera_y];
    }
}
