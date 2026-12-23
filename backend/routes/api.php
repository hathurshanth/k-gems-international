<?php

use App\Http\Controllers\CatalogueController;
use App\Http\Controllers\EnquiryController;
use App\Http\Controllers\ExhibitionController;
use App\Http\Controllers\PublicMediaController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->middleware('throttle:120,1,public-v1:')->group(function () {
    Route::post('enquiries', EnquiryController::class)->middleware('throttle:5,1');
    Route::post('appointments', EnquiryController::class)->middleware('throttle:5,1')->name('appointments.store');
    Route::get('products', [CatalogueController::class, 'index']);
    Route::get('exhibits', [ExhibitionController::class, 'index']);
    Route::get('hero', [ExhibitionController::class, 'hero']);
    Route::get('media/{uuid}', PublicMediaController::class)->whereUuid('uuid')->name('public.media');
    Route::get('products/{slug}', [CatalogueController::class, 'show']);
    Route::get('gemstones', [CatalogueController::class, 'index'])->defaults('type', 'Gemstone');
    Route::get('jewellery', [CatalogueController::class, 'index'])->defaults('type', 'Fine Jewellery');
});
