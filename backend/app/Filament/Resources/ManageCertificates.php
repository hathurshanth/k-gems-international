<?php

namespace App\Filament\Resources;

use Filament\Actions\CreateAction;
use Filament\Resources\Pages\ManageRecords;

class ManageCertificates extends ManageRecords
{
    protected static string $resource = CertificateResource::class;

    protected function getHeaderActions(): array
    {
        return [CreateAction::make()->label('Add certificate')];
    }
}
