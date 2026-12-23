<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Media extends Model
{
    protected $table = 'media';

    protected $hidden = ['disk', 'path', 'thumbnail_path', 'original_name', 'sha256', 'uploaded_by'];

    public function products()
    {
        return $this->belongsToMany(Product::class, 'media_product');
    }
}
