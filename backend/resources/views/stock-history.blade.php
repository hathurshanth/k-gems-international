<ol class="space-y-4">
@forelse ($movements as $move)
    <li><time>{{ $move->created_at }} UTC</time>
        <strong>{{ $move->from_status }} &rarr; {{ $move->to_status }}</strong>
        <p>{{ $move->reason }}</p>
    </li>
@empty
    <li>No stock changes recorded.</li>
@endforelse
</ol>
