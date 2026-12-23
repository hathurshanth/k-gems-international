<?php

use App\Http\Controllers\ReportController;
use Illuminate\Support\Facades\Route;

Route::get('/', fn () => view('reports'));
Route::match(['get', 'post'], '/verify', [ReportController::class, 'lookup'])->middleware('throttle:12,1')->name('reports.lookup');
Route::get('/verify/{uuid}', [ReportController::class, 'show'])->whereUuid('uuid')->middleware('throttle:60,1')->name('reports.show');
Route::get('/verify/{uuid}/file', [ReportController::class, 'file'])->whereUuid('uuid')->middleware('throttle:60,1')->name('reports.file');
