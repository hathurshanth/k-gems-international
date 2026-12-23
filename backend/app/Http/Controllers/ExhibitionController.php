<?php

namespace App\Http\Controllers;

use App\Models\GemstoneExhibit;
use App\Models\HeroSetting;

class ExhibitionController extends Controller
{
    public function index()
    {
        $rows = GemstoneExhibit::where('visible', true)->orderBy('position')->orderBy('id')->get();

        return response()->json($rows->map->payload())->header('Cache-Control', 'no-store');
    }

    public function hero()
    {
        return response()->json(HeroSetting::findOrFail(1)->payload())->header('Cache-Control', 'no-store');
    }
}
