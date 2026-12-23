<?php

namespace App\Filament\Widgets;

use App\Models\Product;
use Filament\Widgets\StatsOverviewWidget;
use Filament\Widgets\StatsOverviewWidget\Stat;

class InventoryStats extends StatsOverviewWidget
{
    protected ?string $heading = 'Inventory overview';

    public static function canView(): bool
    {
        return auth()->user()?->can('products.view') ?? false;
    }

    protected function getStats(): array
    {
        $counts = Product::query()->selectRaw('type, publication, availability, count(*) as total')
            ->groupBy('type', 'publication', 'availability')->get();
        $stats = [Stat::make('All products', $counts->sum('total'))];
        foreach (['type' => ['Gemstone', 'Fine Jewellery'], 'publication' => ['Draft', 'Published'],
            'availability' => ['Available', 'Reserved', 'Sold']] as $column => $values) {
            foreach ($values as $value) {
                $stats[] = Stat::make($value, $counts->where($column, $value)->sum('total'));
            }
        }

        return $stats;
    }
}
