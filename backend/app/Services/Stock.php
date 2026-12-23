<?php

namespace App\Services;

use App\Models\Product;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

final class Stock
{
    private static function check(bool $valid, string $message): void
    {
        if (! $valid) {
            throw ValidationException::withMessages(['availability' => $message]);
        }
    }

    public static function allocate(Product $piece, int $stoneId, ?string $role): void
    {
        Gate::authorize('stock.manage');
        DB::transaction(function () use ($piece, $stoneId, $role) {
            $piece = Product::lockForUpdate()->findOrFail($piece->id);
            self::check($piece->type === 'Fine Jewellery' && $piece->jewellery && $piece->availability === 'Available',
                'Only available jewellery can be changed.');
            $stone = Product::lockForUpdate()->findOrFail($stoneId);
            self::check($stone->type === 'Gemstone' && $stone->gemstone !== null, 'Select a gemstone.');
            $links = DB::table('jewellery_gemstones')->where('jewellery_id', $piece->jewellery->id);
            if ($role === null) {
                self::check($stone->availability === 'Reserved' &&
                    $links->where('gemstone_id', $stone->gemstone->id)->delete() === 1, 'This gemstone is not allocated to this item.');
                self::record($stone, 'Available', 'Released from '.$piece->reference);

                return;
            }
            self::check(in_array($role, ['Main', 'Additional'], true), 'Invalid role.');
            self::check($stone->availability === 'Available', 'Gemstone unavailable.');
            self::check($role !== 'Main' || ! $links->where('role', 'Main')->lockForUpdate()->first(), 'Main stone already assigned.');
            DB::table('jewellery_gemstones')->insert([
                'jewellery_id' => $piece->jewellery->id, 'gemstone_id' => $stone->gemstone->id,
                'role' => $role, 'created_at' => now(), 'updated_at' => now(),
            ]);
            self::record($stone, 'Reserved', 'Allocated to '.$piece->reference);
        }, 3);
    }

    public static function change(Product $product, string $target, string $reason): void
    {
        Gate::authorize('stock.manage');
        DB::transaction(function () use ($product, $target, $reason) {
            $product = Product::lockForUpdate()->findOrFail($product->id);
            self::check(in_array($target, ['Available', 'Reserved', 'Sold'], true)
                && $product->availability !== $target && $product->availability !== 'Sold',
                'Stock has changed or is already sold.');
            self::check(trim($reason) !== '', 'Enter a movement reason.');
            if ($product->type === 'Gemstone') {
                self::check(! DB::table('jewellery_gemstones')->where('gemstone_id', $product->gemstone?->id)
                    ->lockForUpdate()->first(), 'This gemstone belongs to jewellery.');
            } elseif ($target === 'Sold') {
                $ids = DB::table('jewellery_gemstones')->join('gemstones', 'gemstones.id', '=', 'gemstone_id')
                    ->where('jewellery_id', $product->jewellery?->id)->pluck('gemstones.product_id');
                $stones = Product::whereKey($ids->all())->orderBy('id')->lockForUpdate()->get();
                self::check($stones->count() === $ids->count(), 'A linked gemstone is missing.');
                foreach ($stones as $stone) {
                    self::check($stone->availability === 'Reserved', 'A linked gemstone is unavailable.');
                    self::record($stone, 'Sold', 'Sold with '.$product->reference);
                }
            }
            self::record($product, $target, $reason);
        }, 3);
    }

    private static function record(Product $product, string $status, string $reason): void
    {
        DB::table('inventory_movements')->insert([
            'product_id' => $product->id, 'user_id' => auth()->id(), 'from_status' => $product->availability,
            'to_status' => $status, 'reason' => $reason,
        ]);
        $product->availability = $status;
        $product->saveOrFail();
    }
}
