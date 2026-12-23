<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Jewellery extends Model
{
    protected $table = 'jewellery';

    protected $fillable = ['kind', 'metal', 'purity', 'metal_grams', 'dimensions', 'ring_size', 'total_carats'];

    public function product()
    {
        return $this->belongsTo(Product::class);
    }
}
