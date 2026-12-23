<?php

namespace App\Http\Controllers;

use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class EnquiryController extends Controller
{
    public function __invoke(Request $request)
    {
        abort_unless($request->isJson(), 415);
        $appointment = $request->routeIs('appointments.store');
        $data = $request->validate([
            'fullName' => 'required|string|min:2|max:120',
            'email' => 'required|email:rfc|max:254',
            'phone' => ['required', 'string', 'max:32', 'regex:/^(?=(?:\D*\d){6})[+()\d][\d\s().-]{5,31}$/'],
            'country' => 'required|string|min:2|max:80',
            'intent' => 'nullable|string|max:120',
            'gemstone' => 'nullable|string|max:160',
            'budget' => 'nullable|string|max:80',
            'message' => 'required|string|min:10|max:4000',
            'productSlug' => 'nullable|string|max:255',
            'website' => 'prohibited',
            'consent' => 'required|accepted',
            'startedAt' => 'required|integer|max:'.(now()->getTimestampMs() - 1200),
            'appointmentAt' => $appointment ? 'required|date_format:Y-m-d\TH:i:sP|after:now' : 'prohibited',
        ]);
        $reference = 'KG-'.Str::upper(Str::random(14));
        DB::transaction(function () use ($data, $reference, $appointment) {
            $product = null;
            if (isset($data['productSlug'])) {
                $product = Product::published()->where('slug', $data['productSlug'])->sharedLock()->first();
                if (! $product || ($product->availability === 'Sold' && ($data['intent'] ?? '') !== 'Similar items')) {
                    throw ValidationException::withMessages(['productSlug' => 'This product is unavailable.']);
                }
            }
            if (($data['intent'] ?? '') === 'Purchase request' &&
                (! $product || $product->availability !== 'Available' || ! $product->show_price ||
                    ! $product->prices()->whereNotNull('selling')->exists())) {
                throw ValidationException::withMessages(['productSlug' => 'This item is unavailable for purchase.']);
            }
            $timestamps = ['created_at' => now(), 'updated_at' => now()];
            // Public submissions are unverified. Never overwrite an existing client by email.
            $customer = DB::table('customers')->insertGetId($timestamps + [
                'full_name' => $data['fullName'], 'email' => Str::lower($data['email']),
                'phone' => $data['phone'], 'country' => $data['country'],
            ]);
            $enquiry = DB::table('enquiries')->insertGetId($timestamps + [
                'customer_id' => $customer, 'reference' => $reference, 'product_id' => $product?->id,
                'message' => $data['message'], 'intent' => $data['intent'] ?? null,
                'gemstone' => $product?->name ?? $data['gemstone'] ?? null,
                'budget' => $data['budget'] ?? null, 'consented_at' => now(),
            ]);
            if ($appointment) {
                DB::table('appointments')->insert($timestamps + [
                    'enquiry_id' => $enquiry, 'requested_at' => Carbon::parse($data['appointmentAt'])->utc(),
                ]);
            }
        });

        return response()->json(['reference' => $reference], 201);
    }
}
