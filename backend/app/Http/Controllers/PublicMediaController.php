<?php

namespace App\Http\Controllers;

use App\Models\Media;
use Illuminate\Support\Facades\Storage;

class PublicMediaController extends Controller
{
    public function __invoke(string $uuid)
    {
        $media = Media::where('uuid', $uuid)->where('public', true)
            ->whereIn('kind', ['photo', 'video', 'model'])
            ->whereHas('products', fn ($q) => $q->published())->firstOrFail();
        $types = [
            'photo' => ['image/jpeg', 'image/webp', 'image/png', 'image/avif'],
            'video' => ['video/mp4', 'video/webm'],
            'model' => ['model/gltf-binary', 'model/gltf+json'],
        ];
        abort_unless(in_array($media->mime, $types[$media->kind], true), 404);
        $disk = Storage::disk($media->disk);
        abort_unless($disk->exists($media->path), 404);
        $headers = [
            'Content-Type' => $media->mime,
            'Cache-Control' => 'private, no-cache',
            'X-Content-Type-Options' => 'nosniff',
        ];
        if ($media->disk === 'local') {
            return response()->file($disk->path($media->path), $headers);
        }

        return $disk->response($media->path, $media->uuid, $headers);
    }
}
