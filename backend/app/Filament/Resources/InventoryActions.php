<?php

namespace App\Filament\Resources;

use App\Models\Product;
use App\Services\Pricing;
use App\Services\Stock;
use Filament\Actions\Action;
use Filament\Actions\ActionGroup;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Schemas\Components\Utilities\Set;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class InventoryActions
{
    private static function priceData(Product $record, string $currency): array
    {
        Gate::authorize('prices.manage');
        $price = $record->prices()->where('currency', $currency)->first();
        $fields = [...Pricing::AMOUNTS, 'tax_percent'];
        if (Gate::allows('costs.view')) {
            $fields = [...$fields, ...Pricing::COSTS];
        }
        $data = ['currency' => $currency, 'show_price' => $record->show_price];
        foreach ($fields as $field) {
            $data[$field] = $price?->$field;
        }

        return $data;
    }

    public static function group(): ActionGroup
    {
        return ActionGroup::make([
            Action::make('pricing')->visible(fn () => Gate::allows('prices.manage'))
                ->fillForm(fn (Product $record) => self::priceData($record, 'LKR'))
                ->schema([
                    Select::make('currency')->options(array_combine(Pricing::CURRENCIES, Pricing::CURRENCIES))
                        ->required()->live()->selectablePlaceholder(false)
                        ->afterStateUpdated(function (Product $record, Set $set, string $state) {
                            foreach (self::priceData($record, $state) as $key => $value) {
                                $set($key, $value);
                            }
                        }),
                    Toggle::make('show_price')->label('Display selling prices for all currencies'),
                    ...array_map(fn ($key) => TextInput::make($key)->numeric()->minValue(0)->step(0.01)
                        ->visible(fn () => ! in_array($key, Pricing::COSTS, true) || Gate::allows('costs.view')),
                        [...Pricing::AMOUNTS, ...Pricing::COSTS]),
                    TextInput::make('tax_percent')->numeric()->minValue(0)->maxValue(100)->step(0.0001),
                ])->action(fn (Product $record, array $data) => Pricing::save($record, $data)),
            Action::make('availability')->label('Update stock')
                ->visible(fn (Product $record) => Gate::allows('stock.manage') && $record->availability !== 'Sold')
                ->schema([
                    Select::make('availability')->required()->options(fn (Product $record) => array_diff_key(
                        ['Available' => 'Available', 'Reserved' => 'Reserved', 'Sold' => 'Sold (final)'], [$record->availability => true])),
                    Textarea::make('reason')->required()->maxLength(500),
                ])->action(fn (Product $record, array $data) => Stock::change($record, $data['availability'], $data['reason'])),
            Action::make('allocate')->label('Assign gemstone')
                ->visible(fn (Product $record) => self::canAllocate($record))
                ->schema([
                    Select::make('stone')->required()->searchable()->getSearchResultsUsing(fn (string $search) => Product::where('type', 'Gemstone')->where('availability', 'Available')->whereHas('gemstone')
                        ->where(fn ($q) => $q->where('reference', 'like', "%$search%")->orWhere('name', 'like', "%$search%"))
                        ->limit(50)->get()->mapWithKeys(fn ($p) => [$p->id => $p->reference.' - '.$p->name])->all())
                        ->getOptionLabelUsing(fn ($value) => Product::find($value)?->reference),
                    Select::make('role')->required()->options(['Main' => 'Main', 'Additional' => 'Additional']),
                ])->action(fn (Product $record, array $data) => Stock::allocate($record, (int) $data['stone'], $data['role'])),
            Action::make('release')->label('Release gemstone')
                ->visible(fn (Product $record) => self::canAllocate($record))
                ->schema([
                    Select::make('stone')->required()->options(fn (Product $record) => DB::table('jewellery_gemstones')->join('gemstones', 'gemstones.id', '=', 'gemstone_id')
                        ->join('products', 'products.id', '=', 'gemstones.product_id')
                        ->where('jewellery_id', $record->jewellery?->id)->pluck('products.reference', 'products.id')),
                ])->action(fn (Product $record, array $data) => Stock::allocate($record, (int) $data['stone'], null)),
            Action::make('stockHistory')->label('Stock history')->modalSubmitAction(false)
                ->visible(fn () => Gate::allows('stock.manage') || Gate::allows('audit.view'))
                ->modalContent(fn (Product $record) => view('stock-history', [
                    'movements' => DB::table('inventory_movements')->where('product_id', $record->id)->latest('id')->get(),
                ])),
        ])->label('Inventory')->button();
    }

    private static function canAllocate(Product $record): bool
    {
        return Gate::allows('stock.manage') && $record->availability === 'Available' && $record->type === 'Fine Jewellery';
    }
}
