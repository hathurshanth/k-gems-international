<?php

namespace App\Services;

use App\Models\Product;
use App\Models\ProductPrice;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Validator;

final class Pricing
{
    public const CURRENCIES = ['LKR', 'USD', 'EUR', 'GBP', 'AED'];

    public const COSTS = ['purchase', 'manufacturing', 'labour'];

    public const AMOUNTS = ['selling', 'wholesale', 'per_carat', 'discount'];

    public static function save(Product $product, array $input): void
    {
        Gate::authorize('prices.manage');
        $fields = [
            'currency' => 'required|in:'.implode(',', self::CURRENCIES),
            'show_price' => 'required|boolean',
            'tax_percent' => ['nullable', 'regex:/^(?:100(?:\.0{1,4})?|\d{1,2}(?:\.\d{1,4})?)$/D'],
        ];
        foreach ([...self::COSTS, ...self::AMOUNTS] as $name) {
            if (in_array($name, self::COSTS, true) && array_key_exists($name, $input)) {
                Gate::authorize('costs.view');
            }
            $fields[$name] = ['nullable', 'regex:/^\d{1,16}(?:\.\d{1,2})?$/D'];
        }
        $data = Validator::make($input, $fields)->validate();
        DB::transaction(function () use ($product, $data) {
            $product = Product::lockForUpdate()->findOrFail($product->id);
            $product->show_price = $data['show_price'];
            $product->saveOrFail();
            unset($data['show_price']);
            $price = ProductPrice::where('product_id', $product->id)->where('currency', $data['currency'])->first() ?? new ProductPrice;
            $price->product_id = $product->id;
            $price->forceFill($data)->saveOrFail();
        });
    }
}
