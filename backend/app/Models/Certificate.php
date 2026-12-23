<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class Certificate extends Model
{
    use SoftDeletes;

    protected $hidden = ['extraction', 'reviewed_by'];

    protected $fillable = ['product_id', 'laboratory_id', 'report_number', 'issued_on', 'report_type', 'verification_url', 'media_id'];

    public function reviewVersion(): string
    {
        return hash('sha256', json_encode($this->only([...$this->getFillable(), 'uuid', 'extraction']), JSON_THROW_ON_ERROR));
    }

    protected static function booted(): void
    {
        static::creating(function (self $record) {
            $record->uuid = (string) Str::uuid();
        });
        static::saving(function (self $record) {
            if (! $record->exists || $record->isDirty([...$record->getFillable(), 'extraction'])) {
                $record->public = false;
                $record->download_allowed = false;
                $record->reviewed_by = null;
                $record->reviewed_at = null;
            }
        });
    }

    public function scopeVisible($query)
    {
        return $query->where('public', true)->whereNotNull('reviewed_at')->whereNotNull('reviewed_by')
            ->whereHas('product', fn ($q) => $q->published());
    }

    public function product()
    {
        return $this->belongsTo(Product::class);
    }

    public function media()
    {
        return $this->belongsTo(Media::class);
    }

    public function laboratory()
    {
        return $this->belongsTo(Laboratory::class);
    }
}
