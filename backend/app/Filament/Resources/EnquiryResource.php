<?php

namespace App\Filament\Resources;

use App\Models\Enquiry;
use Filament\Actions\EditAction;
use Filament\Forms\Components\DateTimePicker;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;

class EnquiryResource extends Resource
{
    protected static ?string $model = Enquiry::class;

    protected static ?string $recordTitleAttribute = 'reference';

    protected static string|\UnitEnum|null $navigationGroup = 'Customers';

    public static function form(Schema $schema): Schema
    {
        return $schema->components([
            Section::make('Customer')->relationship('customer')->columnSpanFull()->columns(2)
                ->schema(array_map(fn ($key) => TextInput::make($key)->disabled(), ['full_name', 'email', 'phone', 'country'])),
            TextInput::make('gemstone')->disabled(),
            TextInput::make('budget')->disabled(),
            Textarea::make('message')->disabled()->columnSpanFull()->rows(4),
            Select::make('status')->options(array_combine(Enquiry::STAGES, Enquiry::STAGES))->required(),
            Select::make('assigned_to')->relationship('agent', 'name',
                fn ($query) => $query->permission('enquiries.manage'))->searchable()->preload(),
            DateTimePicker::make('follow_up_at')->label('Follow up (UTC)'),
            Section::make('Appointment')->relationship('appointment')->visible(fn (Enquiry $record) => $record->appointment !== null)
                ->columns(2)->columnSpanFull()->schema([
                    DateTimePicker::make('requested_at')->label('Viewing (UTC)')->required(),
                    Select::make('status')->options(['Requested' => 'Requested', 'Confirmed' => 'Confirmed',
                        'Completed' => 'Completed', 'Cancelled' => 'Cancelled'])->required(),
                ]),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table->columns([
            TextColumn::make('reference')->searchable(),
            TextColumn::make('customer.full_name')->searchable(),
            TextColumn::make('gemstone')->limit(40),
            TextColumn::make('status')->badge(),
            TextColumn::make('agent.name'),
            TextColumn::make('appointment.requested_at')->dateTime(),
            TextColumn::make('follow_up_at')->dateTime()->sortable(),
        ])->filters([
            SelectFilter::make('status')->options(array_combine(Enquiry::STAGES, Enquiry::STAGES)),
        ])->recordActions([EditAction::make()])->defaultSort('created_at', 'desc');
    }

    public static function getPages(): array
    {
        return ['index' => ManageEnquiries::route('/')];
    }
}
