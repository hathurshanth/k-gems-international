<?php

namespace App\Filament\Resources;

use App\Models\Product;
use Filament\Actions\Action;
use Filament\Actions\DeleteAction;
use Filament\Actions\EditAction;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Schema;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Illuminate\Support\Facades\Gate;

class ProductResource extends Resource
{
    protected static ?string $model = Product::class;

    protected static ?string $recordTitleAttribute = 'name';

    protected static string|\UnitEnum|null $navigationGroup = 'Inventory';

    protected static ?string $navigationLabel = 'All products';

    private const TYPES = ['Gemstone' => 'Gemstone', 'Fine Jewellery' => 'Fine Jewellery'];

    public static function form(Schema $schema): Schema
    {
        return $schema->components([
            TextInput::make('name')->required()->maxLength(255),
            TextInput::make('reference')->required()->maxLength(100)->unique(ignoreRecord: true),
            TextInput::make('slug')->required()->maxLength(255)->regex('/^[a-z0-9]+(-[a-z0-9]+)*$/')->unique(ignoreRecord: true),
            Select::make('type')->options(self::TYPES)->required()->live()->disabledOn('edit'),
            Textarea::make('summary')->maxLength(1200),
            Textarea::make('description')->maxLength(20000),
            Toggle::make('featured'),
            Toggle::make('new_arrival'),
            Section::make('Gemological details')->relationship('gemstone')->columns(2)->columnSpanFull()
                ->visible(fn (Get $get) => $get('type') === 'Gemstone')
                ->schema([
                    TextInput::make('carats')->numeric()->minValue(0.0001)->maxValue(99999999.9999)->step(0.0001),
                    ...self::fields(['family', 'species', 'variety', 'colour', 'intensity', 'clarity', 'shape', 'cut', 'dimensions',
                        'origin', 'treatment', 'transparency', 'lustre', 'refractive_index', 'specific_gravity', 'hardness', 'classification']),
                ]),
            Section::make('Jewellery details')->relationship('jewellery')->columns(2)->columnSpanFull()
                ->visible(fn (Get $get) => $get('type') === 'Fine Jewellery')
                ->schema([
                    ...self::fields(['kind', 'metal', 'purity', 'dimensions', 'ring_size']),
                    TextInput::make('metal_grams')->numeric()->minValue(0)->maxValue(99999999.9999)->step(0.0001),
                    TextInput::make('total_carats')->numeric()->minValue(0)->maxValue(99999999.9999)->step(0.0001),
                ]),
            TextInput::make('storage_location')->maxLength(255),
            Textarea::make('internal_notes')->maxLength(10000),
        ]);
    }

    private static function fields(array $names): array
    {
        return array_map(fn ($name) => TextInput::make($name)->maxLength(255), $names);
    }

    public static function table(Table $table): Table
    {
        return $table->columns([
            TextColumn::make('reference')->searchable()->sortable(),
            TextColumn::make('name')->searchable()->sortable(),
            TextColumn::make('type'),
            TextColumn::make('availability')->badge()->color(fn ($state) => match ($state) {
                'Available' => 'success', 'Reserved' => 'warning', default => 'gray',
            }),
            TextColumn::make('publication')->badge(),
            TextColumn::make('updated_at')->dateTime()->sortable(),
        ])->filters([
            SelectFilter::make('type')->options(self::TYPES),
            SelectFilter::make('availability')->options(['Available' => 'Available', 'Reserved' => 'Reserved', 'Sold' => 'Sold']),
            SelectFilter::make('publication')->options(['Draft' => 'Draft', 'Published' => 'Published', 'Archived' => 'Archived']),
        ])->recordActions([
            EditAction::make(),
            InventoryActions::group(),
            ...array_map(fn ($state) => Action::make('set'.$state)
                ->label(['Published' => 'Publish', 'Draft' => 'Unpublish', 'Archived' => 'Archive'][$state])
                ->visible(fn (Product $record) => Gate::allows('products.publish') && $record->publication !== $state)
                ->requiresConfirmation()
                ->action(function (Product $record) use ($state) {
                    Gate::authorize('products.publish');
                    $record->publication = $state;
                    $record->saveOrFail();
                }), ['Published', 'Draft', 'Archived']),
            DeleteAction::make(),
        ])->defaultSort('updated_at', 'desc');
    }

    public static function getPages(): array
    {
        return ['index' => ManageProducts::route('/')];
    }
}
