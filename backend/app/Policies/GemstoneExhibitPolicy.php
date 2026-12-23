<?php

namespace App\Policies;

use App\Models\GemstoneExhibit;
use App\Models\User;

class GemstoneExhibitPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can('exhibits.manage');
    }

    public function view(User $user, GemstoneExhibit $study): bool
    {
        return $this->viewAny($user);
    }

    public function update(User $user, GemstoneExhibit $study): bool
    {
        return $this->viewAny($user);
    }

    public function create(User $user): bool
    {
        return false;
    }

    public function delete(User $user, GemstoneExhibit $study): bool
    {
        return false;
    }

    public function deleteAny(User $user): bool
    {
        return false;
    }

    public function reorder(User $user): bool
    {
        return false;
    }
}
