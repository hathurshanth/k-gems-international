<?php

namespace App\Filament\Resources;

use App\Models\GemstoneExhibit;
use Filament\Actions\EditAction;
use Filament\Forms\Components\Hidden;
use Filament\Forms\Components\KeyValue;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Resources\Resource;
use Filament\Schemas\Schema;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Validation\ValidationException;

class GemstoneExhibitResource extends Resource
{
    protected static ?string $model = GemstoneExhibit::class;

    protected static ?string $recordTitleAttribute = 'name';

    protected static string|\UnitEnum|null $navigationGroup = 'Gemstone Universe';

    protected static ?string $navigationLabel = 'Gemstone encyclopedia';

    protected static ?string $slug = 'exhibits';

    public static function form(Schema $schema): Schema
    {
        return $schema->components([
            Hidden::make('revision')->required(),
            TextInput::make('name')->required()->maxLength(255),
            TextInput::make('family')->required()->maxLength(255),
            TextInput::make('colour')->required()->maxLength(1000),
            TextInput::make('profile.species')->required()->maxLength(255),
            Textarea::make('profile.description')->required()->columnSpanFull()->maxLength(8000),
            KeyValue::make('profile.properties')->required()->columnSpanFull(),
            TextInput::make('profile.source')->url()->startsWith('https://')->maxLength(2048)->required()->columnSpanFull(),
            TextInput::make('model')->disabled(),
            TextInput::make('alternate')->disabled(),
            TextInput::make('scale')->numeric()->minValue(0.35)->maxValue(1.5)->required(),
            TextInput::make('tilt')->numeric()->minValue(-pi())->maxValue(pi())->required(),
            TextInput::make('yaw')->numeric()->minValue(-pi())->maxValue(pi())->required(),
            TextInput::make('camera_x')->numeric()->minValue(-5)->maxValue(5)->required(),
            TextInput::make('camera_y')->numeric()->minValue(-5)->maxValue(5)->required(),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table->columns([
            TextColumn::make('name')->searchable(),
            TextColumn::make('family')->searchable(),
            TextColumn::make('model')->limit(55),
            TextColumn::make('revision'),
        ])->defaultSort('position')->recordActions([
            EditAction::make()->using(function (GemstoneExhibit $record, array $data) {
                $study = GemstoneExhibit::lockForUpdate()->findOrFail($record->id);
                if ((int) $study->revision !== (int) $data['revision']) {
                    throw ValidationException::withMessages(['name' => 'The study changed. Reopen it before saving.']);
                }
                $profile = array_replace($study->profile, $data['profile']);
                $profile['name'] = $data['name'];
                $profile['colours'] = $data['colour'];
                $profile['group'] = $data['family'];
                $data['profile'] = $profile;
                $study->fill($data)->saveOrFail();

                return $study;
            }),
        ]);
    }

    public static function getPages(): array
    {
        return ['index' => ManageExhibits::route('/')];
    }
}
