<?php

namespace App\Policies;

use App\Models\Certificate;
use App\Models\User;

class CertificatePolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can('certificates.manage');
    }

    public function view(User $user, Certificate $record): bool
    {
        return $this->viewAny($user);
    }

    public function create(User $user): bool
    {
        return $this->viewAny($user);
    }

    public function update(User $user, Certificate $record): bool
    {
        return $this->viewAny($user);
    }

    public function delete(User $user, Certificate $record): bool
    {
        return ! $record->public && $user->can('certificates.approve');
    }

    public function deleteAny(User $user): bool
    {
        return false;
    }

    public function reorder(User $user): bool
    {
        return false;
    }

    public function restore(User $user, Certificate $record): bool
    {
        return false;
    }

    public function forceDelete(User $user, Certificate $record): bool
    {
        return false;
    }
}
