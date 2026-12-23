<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Gemstone extends Model
{
    protected $table = 'gemstones';

    protected $fillable = ['carats', 'family', 'species', 'variety', 'colour', 'intensity', 'clarity', 'shape',
        'cut', 'dimensions', 'origin', 'treatment', 'transparency', 'lustre', 'refractive_index',
        'specific_gravity', 'hardness', 'classification'];

    public function product()
    {
        return $this->belongsTo(Product::class);
    }
}
