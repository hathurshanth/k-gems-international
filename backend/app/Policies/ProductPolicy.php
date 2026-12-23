<?php

namespace App\Policies;

use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class ProductPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can('products.view');
    }

    public function view(User $user, Product $product): bool
    {
        return $this->viewAny($user);
    }

    public function create(User $user): bool
    {
        return $user->can('products.create');
    }

    public function update(User $user, Product $product): bool
    {
        return $user->can('products.edit') && ($product->publication !== 'Published' || $user->can('products.publish'));
    }

    public function delete(User $user, Product $product): bool
    {
        return $user->can('products.delete') && $product->publication === 'Draft' && $product->availability === 'Available'
            && ($product->type !== 'Fine Jewellery' || ! DB::table('jewellery_gemstones')
                ->where('jewellery_id', $product->jewellery?->id)->exists());
    }

    public function deleteAny(User $user): bool
    {
        return false;
    }

    public function forceDelete(User $user, Product $product): bool
    {
        return false;
    }

    public function forceDeleteAny(User $user): bool
    {
        return false;
    }

    public function restore(User $user, Product $product): bool
    {
        return false;
    }

    public function restoreAny(User $user): bool
    {
        return false;
    }

    public function replicate(User $user, Product $product): bool
    {
        return false;
    }

    public function reorder(User $user): bool
    {
        return false;
    }
}
