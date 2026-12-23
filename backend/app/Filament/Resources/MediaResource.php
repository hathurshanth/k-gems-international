<?php

namespace App\Filament\Resources;

use App\Models\Media;
use App\Models\Product;
use App\Services\MediaLibrary;
use Filament\Actions\Action;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Resources\Resource;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;

class MediaResource extends Resource
{
    protected static ?string $model = Media::class;

    protected static ?string $recordTitleAttribute = 'original_name';

    protected static string|\UnitEnum|null $navigationGroup = 'Media';

    protected static ?string $navigationLabel = 'Media library';

    protected static ?string $slug = 'media';

    public static function kinds(): array
    {
        return ['photo' => 'Photo', 'video' => 'Video', 'model' => '3D model'] +
            (Gate::allows('certificates.manage') ? ['certificate' => 'Certificate', 'document' => 'Document'] : []);
    }

    public static function getEloquentQuery(): Builder
    {
        return parent::getEloquentQuery()->whereIn('kind', array_keys(self::kinds()));
    }

    public static function table(Table $table): Table
    {
        return $table->columns([
            TextColumn::make('original_name')->searchable()->limit(40),
            TextColumn::make('kind')->badge(),
            TextColumn::make('alt')->limit(35),
            TextColumn::make('products.reference')->label('Linked products')->limitList(3),
            TextColumn::make('bytes')->numeric()->sortable(),
            TextColumn::make('public')->formatStateUsing(fn ($state) => $state ? 'Public' : 'Private'),
            TextColumn::make('created_at')->dateTime()->sortable(),
        ])->filters([SelectFilter::make('kind')->options(fn () => self::kinds())])
            ->recordActions([
                Action::make('download')->action(function (Media $record) {
                    Gate::authorize('view', $record);

                    return Storage::disk($record->disk)->download($record->path, $record->original_name,
                        ['Cache-Control' => 'no-store', 'X-Content-Type-Options' => 'nosniff']);
                }),
                Action::make('attach')->label('Product links')
                    ->visible(fn (Media $record) => Gate::allows('products.edit') && in_array($record->kind, ['photo', 'video', 'model'], true))
                    ->schema([
                        Select::make('product')->required()->searchable()->getSearchResultsUsing(fn (string $search) => Product::where(fn ($q) => $q->where('reference', 'like', "%$search%")->orWhere('name', 'like', "%$search%"))
                            ->limit(50)->pluck('reference', 'id'))->getOptionLabelUsing(fn ($value) => Product::find($value)?->reference),
                        TextInput::make('position')->default(0)->integer()->minValue(0)->maxValue(10000)->required(),
                        Toggle::make('featured')->label('Use as featured media'),
                        Toggle::make('detach')->label('Remove this link instead'),
                    ])->action(fn (Media $record, array $data) => MediaLibrary::link($record, $data['product'], $data['position'], $data['featured'], $data['detach'])),
                Action::make('visibility')->label('Publish settings')
                    ->visible(fn (Media $record) => Gate::allows('products.publish') && in_array($record->kind, ['photo', 'video', 'model'], true))
                    ->fillForm(fn (Media $record) => $record->only(['alt', 'public']))
                    ->schema([
                        TextInput::make('alt')->maxLength(255),
                        Toggle::make('public')->label('Show on all linked published products'),
                    ])->action(function (Media $record, array $data) {
                        Gate::authorize('products.publish');
                        abort_unless(in_array($record->kind, ['photo', 'video', 'model'], true), 403);
                        $record->alt = $data['alt'] ?? null;
                        $record->public = $data['public'];
                        $record->saveOrFail();
                    }),
                Action::make('remove')->color('danger')->requiresConfirmation()
                    ->visible(fn (Media $record) => Gate::allows('delete', $record))
                    ->action(function (Media $record) {
                        $record = Media::lockForUpdate()->findOrFail($record->id);
                        Gate::authorize('delete', $record);
                        $record->deleteOrFail();
                        DB::afterCommit(fn () => Storage::disk($record->disk)->delete(
                            array_filter([$record->path, $record->thumbnail_path])));
                    }),
            ])->defaultSort('created_at', 'desc');
    }

    public static function getPages(): array
    {
        return ['index' => ManageMedia::route('/')];
    }
}
