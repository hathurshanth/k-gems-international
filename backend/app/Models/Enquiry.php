<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Enquiry extends Model
{
    public const STAGES = ['New', 'Contacted', 'In discussion', 'Quotation sent', 'Reserved', 'Converted', 'Closed', 'Cancelled'];

    protected $fillable = ['status', 'assigned_to', 'follow_up_at'];

    protected $casts = ['follow_up_at' => 'datetime'];

    public function customer()
    {
        return $this->belongsTo(Customer::class);
    }

    public function agent()
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function appointment()
    {
        return $this->hasOne(Appointment::class);
    }

    protected static function booted(): void
    {
        static::updated(function (Enquiry $record) {
            $changes = array_intersect_key($record->getChanges(), array_flip($record->getFillable()));
            if ($changes) {
                $record->getConnection()->table('enquiry_activities')->insert([
                    'enquiry_id' => $record->id, 'user_id' => auth()->id(),
                    'note' => json_encode($changes, JSON_THROW_ON_ERROR), 'created_at' => now(), 'updated_at' => now(),
                ]);
            }
        });
    }
}
