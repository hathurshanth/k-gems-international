<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Certificate lookup | K Gems International</title>
<style>
*{box-sizing:border-box}body{margin:0;padding:7vh 5vw;min-height:100vh;background:radial-gradient(ellipse at 78% 20%,#183054,#050b14 72%);color:#f5f1e8;font:16px/1.6 system-ui,sans-serif}
main{max-width:680px;margin:auto;padding:clamp(20px,5vw,56px);border:1px solid #d4af3755;background:#0a1628;border-radius:8px}
header,a{color:#ecd498}header{letter-spacing:.2em;text-transform:uppercase;font-size:.8rem}
h1{font:normal clamp(2rem,5vw,3.5rem)/1.08 Georgia,serif}p,dt{color:#b7c6dc}
dl{display:grid;grid-template-columns:1fr 1.6fr;gap:.9rem;padding:1rem 0;border-block:1px solid #253750}
dd{margin:0;overflow-wrap:anywhere}input,button{display:block;font:inherit;padding:.7rem 1rem;margin:.4rem 0 1rem;border-radius:3px}
input{width:100%;border:1px solid #526380;background:#050b14;color:inherit}button{background:#ecd498;border:0;color:#050b14;cursor:pointer}
img{background:white;display:block;margin:2rem 0 1rem}a{display:inline-block;padding:.5rem 0}a:focus-visible,input:focus-visible{outline:2px solid #ecd498}
</style>
</head>
<body>
<main>
<header>K Gems International</header>
@isset($report)
<h1>Company record found</h1>
<p>This matches the K Gems register. Only the issuing laboratory can independently confirm the report.</p>
<dl>
<dt>Product</dt><dd>{{ $report->product->name }}</dd>
<dt>Reference</dt><dd>{{ $report->product->reference }}</dd>
<dt>Laboratory</dt><dd>{{ $report->laboratory->name }}</dd>
<dt>Report number</dt><dd>{{ $report->report_number }}</dd>
@if($report->issued_on)<dt>Issued</dt><dd>{{ $report->issued_on }}</dd>@endif
@if($report->report_type)<dt>Type</dt><dd>{{ $report->report_type }}</dd>@endif
</dl>
@if($report->verification_url && str_starts_with($report->verification_url,'https://'))
<a href="{{ $report->verification_url }}" rel="noopener noreferrer" target="_blank">Check with the issuing laboratory</a><br>
@endif
@if($report->download_allowed && $report->media_id)
<a href="{{ route('reports.file',$report->uuid) }}" rel="noopener" target="_blank">View original report</a>
@endif
<img src="{{ $qr }}" alt="QR code for this company record" width="154" height="154">
<a href="{{ route('reports.lookup') }}">Look up another report</a>
@else
<h1>Certificate lookup</h1>
<p>Enter the laboratory and report number as printed on your certificate to search public K Gems records.</p>
<form method="post" action="{{ route('reports.lookup') }}">
@csrf
<label>Issuing laboratory<input required maxlength="160" name="laboratory" value="{{ old('laboratory') }}"></label>
<label>Report number<input required maxlength="120" name="number" value="{{ old('number') }}"></label>
@if($errors->any())<p role="alert">{{ $errors->first() }}</p>@endif
<button>Search records</button>
</form>
@endisset
</main>
</body>
</html>
