<?php

namespace App\Http\Controllers;

use App\Http\Resources\ProductResource;
use App\Models\Product;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

class CatalogueController extends Controller
{
    private function published(): Builder
    {
        return Product::published()->with([
            'gemstone', 'jewellery', 'prices:id,product_id,selling,currency',
            'certificates' => fn ($q) => $q->visible()->with('laboratory')->latest('id'),
            'media' => fn ($q) => $q->where('public', true)->whereIn('kind', ['photo', 'video', 'model']),
        ])->withExists(['certificates as has_report' => fn ($q) => $q->where('public', true)->whereNotNull('reviewed_at')->whereNotNull('reviewed_by')]);
    }

    public function index(Request $request, ?string $type = null)
    {
        $filters = $request->validate([
            'q' => 'sometimes|string|max:100',
            'family' => 'sometimes|string|max:100',
            'availability' => 'sometimes|in:Available,Reserved,Sold',
            'sort' => 'sometimes|in:newest,name,oldest',
            'page' => 'sometimes|integer|min:1|max:100000',
            'per_page' => 'sometimes|integer|min:1|max:100',
        ]);

        $query = $this->published();
        if ($type) {
            $query->where('type', $type);
        }
        if (isset($filters['q'])) {
            $term = '%'.$filters['q'].'%';
            $query->where(fn ($q) => $q->where('name', 'like', $term)->orWhere('reference', 'like', $term));
        }
        if (isset($filters['family'])) {
            $query->whereHas('gemstone', fn ($q) => $q->where('family', $filters['family']));
        }
        if (isset($filters['availability'])) {
            $query->where('availability', $filters['availability']);
        }
        match ($filters['sort'] ?? 'newest') {
            'name' => $query->orderBy('name'),
            'oldest' => $query->oldest(),
            default => $query->latest(),
        };

        return ProductResource::collection($query->orderBy('id')->paginate($filters['per_page'] ?? 24)->appends($filters));
    }

    public function show(string $slug): ProductResource
    {
        return new ProductResource($this->published()->where('slug', $slug)->firstOrFail());
    }
}
