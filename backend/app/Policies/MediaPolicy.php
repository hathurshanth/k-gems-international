<?php

namespace App\Policies;

use App\Models\Certificate;
use App\Models\Media;
use App\Models\User;

class MediaPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can('media.view');
    }

    public function view(User $user, Media $media): bool
    {
        return $this->viewAny($user) && (! in_array($media->kind, ['certificate', 'document'], true)
            || $user->can('certificates.manage'));
    }

    public function create(User $user): bool
    {
        return $user->can('media.create');
    }

    public function update(User $user, Media $media): bool
    {
        return $this->view($user, $media) && $user->can('media.create');
    }

    public function delete(User $user, Media $media): bool
    {
        return $this->view($user, $media) && $user->can('media.delete')
            && ! $media->products()->exists() && ! Certificate::withTrashed()->where('media_id', $media->id)->exists();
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
