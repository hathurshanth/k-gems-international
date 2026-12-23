<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Product extends Model
{
    use SoftDeletes;

    protected $fillable = ['reference', 'slug', 'name', 'type', 'summary', 'description', 'category_id',
        'internal_notes', 'featured', 'new_arrival', 'storage_location', 'palette', 'viewer'];

    protected $hidden = ['internal_notes', 'storage_location', 'legacy_id'];

    protected $casts = ['featured' => 'boolean', 'new_arrival' => 'boolean', 'show_price' => 'boolean',
        'palette' => 'array', 'viewer' => 'array'];

    public function scopePublished(Builder $query): Builder
    {
        return $query->where('publication', 'Published');
    }

    public function gemstone()
    {
        return $this->hasOne(Gemstone::class);
    }

    public function jewellery()
    {
        return $this->hasOne(Jewellery::class);
    }

    public function prices()
    {
        return $this->hasMany(ProductPrice::class);
    }

    public function certificates()
    {
        return $this->hasMany(Certificate::class);
    }

    public function media()
    {
        return $this->belongsToMany(Media::class, 'media_product')
            ->withPivot(['featured', 'position'])->orderByPivot('featured', 'desc')->orderByPivot('position');
    }
}
