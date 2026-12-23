<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Customer extends Model
{
    use SoftDeletes;

    protected $fillable = ['full_name', 'company', 'email', 'phone', 'whatsapp', 'country', 'preferred_currency', 'type', 'private_notes'];

    public function enquiries()
    {
        return $this->hasMany(Enquiry::class);
    }
}
