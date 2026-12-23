<?php

namespace App\Http\Controllers;

use App\Models\Certificate;
use chillerlan\QRCode\QRCode;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class ReportController extends Controller
{
    public function lookup(Request $request)
    {
        if ($request->isMethod('get')) {
            return view('reports');
        }
        $data = $request->validate(['laboratory' => 'required|string|max:160', 'number' => 'required|string|max:120']);
        $record = Certificate::visible()->where('report_number', $data['number'])
            ->whereHas('laboratory', fn ($q) => $q->where('name', $data['laboratory']))->first();
        if (! $record) {
            return back()->withErrors(['number' => 'No matching public K Gems record was found.'])->withInput();
        }

        return redirect()->route('reports.show', $record->uuid);
    }

    public function show(string $uuid)
    {
        $report = Certificate::visible()->with('laboratory', 'product')->where('uuid', $uuid)->firstOrFail();
        $qr = (new QRCode)->render(route('reports.show', $uuid));

        return response()->view('reports', compact('report', 'qr'))->header('Cache-Control', 'private, no-store')
            ->header('X-Robots-Tag', 'noindex, noarchive');
    }

    public function file(string $uuid)
    {
        $report = Certificate::visible()->where('download_allowed', true)->where('uuid', $uuid)->firstOrFail();
        $file = $report->media;
        abort_unless($file?->kind === 'certificate' && in_array($file->mime,
            ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/avif'], true), 404);
        $disk = Storage::disk($file->disk);
        abort_unless($disk->exists($file->path), 404);

        return $disk->response($file->path, 'report.'.pathinfo($file->path, PATHINFO_EXTENSION), [
            'Content-Type' => $file->mime, 'Content-Security-Policy' => "sandbox; default-src 'none'; frame-ancestors 'self'",
            'Cache-Control' => 'no-store', 'X-Content-Type-Options' => 'nosniff', 'X-Robots-Tag' => 'noindex',
        ]);
    }
}
