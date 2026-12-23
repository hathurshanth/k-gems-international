<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $stone = $this->gemstone;
        $report = $this->certificates->first();
        $gallery = $this->media->map(fn ($media) => [
            'id' => $media->uuid,
            'kind' => $media->kind,
            'url' => route('public.media', $media->uuid),
            'alt' => $media->alt,
            'label' => $media->alt ?: $this->name,
        ]);
        $prices = $this->show_price ? $this->prices->whereNotNull('selling')->pluck('selling', 'currency')
            ->map(fn ($value) => (string) $value)->all() : [];

        return [
            'productId' => (string) $this->id,
            'productType' => $this->type,
            'reference' => $this->reference,
            'slug' => $this->slug,
            'name' => $this->name,
            'family' => $stone?->family ?? '',
            'colour' => $stone?->colour ?? '',
            'origin' => $stone?->origin ?? '',
            'cut' => $stone?->cut ?? '',
            'treatment' => $stone?->treatment,
            'model' => $stone?->model ?? '',
            'weight' => isset($stone->carats) ? $stone->carats.' ct' : '',
            'status' => $this->availability,
            'blurb' => $this->summary ?? '',
            'description' => $this->description,
            'featured' => $this->featured,
            'gallery' => $gallery->whereIn('kind', ['photo', 'video'])->values(),
            'modelUpload' => $gallery->firstWhere('kind', 'model')['url'] ?? null,
            'photo' => $gallery->firstWhere('kind', 'photo')['url'] ?? null,
            'video' => $gallery->firstWhere('kind', 'video')['url'] ?? null,
            'newArrival' => $this->new_arrival,
            'certificationStatus' => $this->has_report ? 'Report on file' : 'Unconfirmed',
            'certification' => $report?->report_type,
            'hasCertificate' => (bool) $report,
            'laboratory' => $report?->laboratory?->name,
            'reportNumber' => $report?->report_number,
            'verificationUrl' => $report ? route('reports.show', $report->uuid) : null,
            'salesMode' => $prices ? 'Fixed price' : 'Price on request',
            'prices' => (object) $prices,
            'attributes' => $stone?->only(['species', 'variety', 'clarity', 'shape', 'dimensions', 'hardness', 'classification'])
                ?? $this->jewellery?->only(['kind', 'metal', 'purity', 'metal_grams', 'dimensions', 'ring_size', 'total_carats']),
            'palette' => $this->palette ?? ['base' => '#1f3c88', 'deep' => '#050b14', 'light' => '#a8b6cc', 'glow' => '#ecd498'],
        ];
    }
}
