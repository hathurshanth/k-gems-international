<?php

namespace App\Filament\Resources;

use App\Models\Certificate;
use App\Models\Media;
use Filament\Actions\Action;
use Filament\Actions\DeleteAction;
use Filament\Actions\EditAction;
use Filament\Forms\Components\DatePicker;
use Filament\Forms\Components\Hidden;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Schema;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rules\Unique;
use Illuminate\Validation\ValidationException;

class CertificateResource extends Resource
{
    protected static ?string $model = Certificate::class;

    protected static ?string $recordTitleAttribute = 'report_number';

    protected static string|\UnitEnum|null $navigationGroup = 'Media';

    public static function form(Schema $schema): Schema
    {
        return $schema->components([
            Select::make('product_id')->relationship('product', 'reference')->searchable()->preload()->required(),
            Select::make('laboratory_id')->relationship('laboratory', 'name')->searchable()->preload()->required()
                ->createOptionForm([TextInput::make('name')->unique('laboratories', 'name')->required()->maxLength(160)]),
            TextInput::make('report_number')->required()->maxLength(120)->unique(ignoreRecord: true,
                modifyRuleUsing: fn (Unique $rule, Get $get) => $rule->where('laboratory_id', $get('laboratory_id'))),
            TextInput::make('report_type')->maxLength(255),
            DatePicker::make('issued_on')->maxDate(today()),
            TextInput::make('verification_url')->url()->startsWith('https://')->maxLength(2048),
            Select::make('media_id')->label('Private report file')
                ->options(fn () => Media::where('kind', 'certificate')->pluck('original_name', 'id'))
                ->searchable()->required()->helperText('Changes return this report to private review.'),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table->columns([
            TextColumn::make('report_number')->searchable(),
            TextColumn::make('laboratory.name')->searchable(),
            TextColumn::make('product.reference')->searchable(),
            TextColumn::make('issued_on')->date()->sortable(),
            TextColumn::make('reviewed_at')->dateTime()->placeholder('Pending review'),
            TextColumn::make('public')->formatStateUsing(fn ($state) => $state ? 'Public' : 'Private'),
        ])->recordActions([
            EditAction::make(),
            Action::make('reviewFile')->label('Inspect file')->visible(fn (Certificate $record) => (bool) $record->media_id)
                ->action(function (Certificate $record) {
                    Gate::authorize('view', $record);
                    $file = $record->media;
                    abort_unless($file?->kind === 'certificate', 404);

                    return Storage::disk($file->disk)->download($file->path, $file->original_name);
                }),
            Action::make('approve')->label('Review and publish')->visible(fn () => Gate::allows('certificates.approve'))
                ->fillForm(fn (Certificate $record) => ['version' => $record->reviewVersion()])
                ->schema([
                    Hidden::make('version')->required(),
                    Toggle::make('confirmed')->label('I checked the uploaded report and all entered fields.')->accepted()->required(),
                    Toggle::make('download_allowed')->label('Allow public access to the original file'),
                ])->action(function (Certificate $record, array $data) {
                    Gate::authorize('certificates.approve');
                    $record = Certificate::lockForUpdate()->findOrFail($record->id);
                    if ($record->reviewVersion() !== $data['version']) {
                        throw ValidationException::withMessages([
                            'confirmed' => 'The report changed during review. Reopen it and check the latest details.',
                        ]);
                    }
                    abort_unless($record->media?->kind === 'certificate' && $record->product, 422);
                    $record->public = true;
                    $record->reviewed_by = auth()->id();
                    $record->reviewed_at = now();
                    $record->download_allowed = $data['download_allowed'];
                    $record->saveOrFail();
                }),
            Action::make('withdraw')->requiresConfirmation()
                ->visible(fn (Certificate $record) => $record->public && Gate::allows('certificates.approve'))
                ->action(function (Certificate $record) {
                    Gate::authorize('certificates.approve');
                    $record->public = false;
                    $record->download_allowed = false;
                    $record->saveOrFail();
                }),
            Action::make('verify')->url(fn (Certificate $record) => route('reports.show', $record->uuid))
                ->visible(fn (Certificate $record) => $record->public && $record->product?->publication === 'Published')->openUrlInNewTab(),
            DeleteAction::make(),
        ]);
    }

    public static function getPages(): array
    {
        return ['index' => ManageCertificates::route('/')];
    }
}
