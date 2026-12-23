<?php

namespace App\Filament\Resources;

use App\Models\Media;
use App\Services\MediaLibrary;
use Filament\Actions\Action;
use Filament\Forms\Components\FileUpload;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Resources\Pages\ManageRecords;
use Illuminate\Support\Facades\Gate;

class ManageMedia extends ManageRecords
{
    protected static string $resource = MediaResource::class;

    protected function getHeaderActions(): array
    {
        return [
            Action::make('upload')->label('Upload media')
                ->visible(fn () => Gate::allows('create', Media::class))
                ->schema([
                    Select::make('kind')->options(fn () => MediaResource::kinds())->required(),
                    TextInput::make('alt')->label('Alternative text')->maxLength(255),
                    FileUpload::make('files')->multiple()->minFiles(1)->maxFiles(10)->required()
                        ->storeFiles(false)->maxSize(20480)->previewable(false)
                        ->helperText('Private by default. Models must contain all textures and buffers.'),
                ])->action(fn (array $data) => MediaLibrary::upload($data['files'], $data['kind'], $data['alt'] ?? null))
                ->successNotificationTitle('Files stored privately'),
        ];
    }
}
