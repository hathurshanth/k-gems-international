<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Appointment extends Model
{
    protected $casts = ['requested_at' => 'datetime'];

    protected $fillable = ['requested_at', 'status'];

    public function enquiry()
    {
        return $this->belongsTo(Enquiry::class);
    }
}
