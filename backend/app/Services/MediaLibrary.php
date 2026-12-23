<?php

namespace App\Services;

use App\Models\Media;
use App\Models\Product;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class MediaLibrary
{
    private static function requireValid(bool $valid, string $message): void
    {
        if (! $valid) {
            throw ValidationException::withMessages(['files' => $message]);
        }
    }

    private static function model(string $path, string $extension): string
    {
        $raw = file_get_contents($path);
        if ($extension === 'glb') {
            $header = unpack('a4magic/Vversion/Vlength/VjsonLength/a4kind', substr($raw, 0, 20));
            self::requireValid($header && $header['magic'] === 'glTF' && $header['version'] === 2
                && $header['length'] === strlen($raw) && $header['kind'] === 'JSON'
                && $header['jsonLength'] <= strlen($raw) - 20, 'Invalid binary model.');
            $raw = substr($raw, 20, $header['jsonLength']);
        }
        $model = json_decode($raw, true, 64);
        self::requireValid(($model['asset']['version'] ?? null) === '2.0' && ! empty($model['meshes'])
            && is_array($model['meshes']), 'Upload a glTF 2.0 model with a mesh.');
        $inspect = function ($value) use (&$inspect) {
            if (! is_array($value)) {
                return;
            }
            foreach ($value as $key => $item) {
                if ($key === 'uri') {
                    self::requireValid(is_string($item)
                        && preg_match('~^data:(?:application/(?:octet-stream|gltf-buffer)|image/(?:png|jpeg|webp));base64,~D', $item) === 1
                        && base64_decode(substr($item, strpos($item, ',') + 1), true) !== false,
                        'External model dependencies are not permitted. Embed textures and buffers.');
                } else {
                    $inspect($item);
                }
            }
        };
        $inspect($model);

        return $extension === 'glb' ? 'model/gltf-binary' : 'model/gltf+json';
    }

    private static function inspect(UploadedFile $file, string $kind): array
    {
        $path = $file->getRealPath();
        self::requireValid($file->isValid() && $path && is_file($path)
            && filesize($path) >= 20 && filesize($path) <= 20 * 1024 * 1024, 'File must be valid and at most 20 MB.');
        $ext = strtolower($file->getClientOriginalExtension());
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($path);
        $head = file_get_contents($path, false, null, 0, 32);
        if ($kind === 'model') {
            self::requireValid(in_array($ext, ['gltf', 'glb'], true) && in_array($mime,
                ['model/gltf+json', 'application/json', 'text/plain', 'application/octet-stream', 'model/gltf-binary'], true), 'Invalid model format.');

            return [$ext, self::model($path, $ext)];
        }
        if ($kind === 'video') {
            self::requireValid(($ext === 'mp4' && $mime === 'video/mp4' && substr($head, 4, 4) === 'ftyp')
                || ($ext === 'webm' && $mime === 'video/webm' && str_starts_with($head, "\x1a\x45\xdf\xa3")), 'Invalid video.');

            return [$ext, $mime];
        }
        if ($kind === 'document' || ($kind === 'certificate' && $ext === 'pdf')) {
            self::requireValid($ext === 'pdf' && $mime === 'application/pdf' && str_starts_with($head, '%PDF-')
                && str_contains(file_get_contents($path, false, null, -min(filesize($path), 1024)), '%%EOF'), 'Invalid PDF.');

            return [$ext, $mime];
        }
        $formats = ['jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp', 'avif' => 'image/avif'];
        $size = @getimagesize($path);
        self::requireValid(in_array($kind, ['photo', 'certificate'], true) && $size && $size[0] > 0 && $size[1] > 0
            && $size[0] * $size[1] <= 32000000 && $size['mime'] === $mime && ($formats[$ext] ?? null) === $mime,
            'Invalid image format or dimensions. Maximum 32 megapixels.');

        return [$ext, $mime];
    }

    public static function upload(array $files, string $kind, ?string $alt): array
    {
        Gate::authorize('media.create');
        if (in_array($kind, ['certificate', 'document'], true)) {
            Gate::authorize('certificates.manage');
        }
        self::requireValid(count($files) > 0 && count($files) <= 10, 'Select up to ten files.');
        $disk = config('filesystems.media_disk', 'local');
        $storage = Storage::disk($disk);
        $paths = [];
        try {
            return DB::transaction(function () use ($files, $kind, $alt, $disk, $storage, &$paths) {
                $records = [];
                foreach ($files as $file) {
                    self::requireValid($file instanceof UploadedFile, 'Select a local file.');
                    [$ext,$mime] = self::inspect($file, $kind);
                    $id = (string) Str::uuid();
                    $path = "originals/$id.$ext";
                    $paths[] = $path;
                    $stored = $storage->putFileAs('originals', $file, "$id.$ext", ['visibility' => 'private']);
                    self::requireValid($stored === $path && $storage->size($path) === $file->getSize(), 'Storage write failed.');
                    $records[] = Media::forceCreate([
                        'uuid' => $id, 'disk' => $disk, 'path' => $path, 'kind' => $kind, 'mime' => $mime,
                        'alt' => $alt, 'original_name' => Str::limit(basename($file->getClientOriginalName()), 250, ''),
                        'sha256' => hash_file('sha256', $file->getRealPath()), 'bytes' => $file->getSize(),
                        'uploaded_by' => auth()->id(),
                    ]);
                }

                return $records;
            });
        } catch (\Throwable $error) {
            if ($paths) {
                $storage->delete($paths);
            }
            throw $error;
        }
    }

    public static function link(Media $media, int $productId, int $position, bool $featured, bool $detach = false): void
    {
        Gate::authorize('products.edit');
        DB::transaction(function () use ($media, $productId, $position, $featured, $detach) {
            $product = Product::lockForUpdate()->findOrFail($productId);
            Gate::authorize('update', $product);
            $media = Media::lockForUpdate()->findOrFail($media->id);
            self::requireValid(in_array($media->kind, ['photo', 'video', 'model'], true), 'Use certificate management for reports.');
            if ($detach) {
                $product->media()->detach($media->id);

                return;
            }
            if ($featured) {
                DB::table('media_product')->where('product_id',$productId)->update(['featured' => false]);
            }
            $product->media()->syncWithoutDetaching([$media->id => ['position' => $position, 'featured' => $featured]]);
        });
    }
}
