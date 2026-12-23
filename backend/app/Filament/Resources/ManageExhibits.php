<?php

namespace App\Filament\Resources;

use App\Models\GemstoneExhibit;
use App\Models\HeroSetting;
use Filament\Actions\Action;
use Filament\Forms\Components\Hidden;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Resources\Pages\ManageRecords;
use Filament\Schemas\Components\Section;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class ManageExhibits extends ManageRecords
{
    protected static string $resource = GemstoneExhibitResource::class;

    protected function getHeaderActions(): array
    {
        $options = fn () => GemstoneExhibit::where('visible', true)->orderBy('name')->pluck('name', 'slug');
        $fields = [
            Hidden::make('revision')->required(),
            Select::make('initial')->required()->options($options),
            Toggle::make('intro_enabled'),
            Toggle::make('auto_rotate'),
            TextInput::make('duration')->numeric()->required()->minValue(8)->maxValue(20),
            TextInput::make('orbit_speed')->numeric()->required()->minValue(0)->maxValue(2),
            TextInput::make('rotation_speed')->numeric()->required()->minValue(0)->maxValue(2),
            TextInput::make('particle_intensity')->numeric()->required()->minValue(0)->maxValue(1),
        ];
        foreach (['Centre', 'Upper right', 'Lower right', 'Lower left', 'Upper left'] as $i => $label) {
            $fields[] = Section::make($label)->columns(2)->schema([
                Select::make("featured.$i")->label('Study')->columnSpanFull()->required()->options($options),
                TextInput::make("positions.$i.x")->label('X (%)')->numeric()->minValue(12)->maxValue(88)->required(),
                TextInput::make("positions.$i.y")->label('Y (%)')->numeric()->minValue(12)->maxValue(88)->required(),
                TextInput::make("positions.$i.size")->label('Size (%)')->numeric()->minValue(12)->maxValue(46)->required(),
                TextInput::make("positions.$i.depth")->label('Depth')->numeric()->minValue(0)->maxValue(1)->required(),
            ]);
        }

        return [Action::make('hero')->label('Hero and animation settings')
            ->visible(fn () => Gate::allows('exhibits.manage') && HeroSetting::whereKey(1)->exists())
            ->fillForm(fn () => HeroSetting::findOrFail(1)->toArray())
            ->schema($fields)->action(function (array $data) {
                Gate::authorize('exhibits.manage');
                $hero = HeroSetting::lockForUpdate()->findOrFail(1);
                if ((int) $hero->revision !== (int) $data['revision']) {
                    throw ValidationException::withMessages(['initial' => 'Settings changed. Reopen before saving.']);
                }
                if (count(array_unique($data['featured'])) !== 5) {
                    throw ValidationException::withMessages(['featured.0' => 'Select five different studies.']);
                }
                $data['positions'] = array_map(fn ($p) => array_map('floatval', $p), $data['positions']);
                $hero->fill($data)->saveOrFail();
            })];
    }
}
