<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProductPrice extends Model
{
    protected $table = 'product_prices';

    protected $hidden = ['purchase', 'wholesale', 'manufacturing', 'labour'];

    public function product()
    {
        return $this->belongsTo(Product::class);
    }
}
