<?php

namespace App\Console\Commands;

use App\Models\GemstoneExhibit;
use App\Models\HeroSetting;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use RuntimeException;

class ImportExhibition extends Command
{
    protected $signature = 'kgems:import-exhibition {--apply : Commit validated records} {--dry-run : Validate only}';

    protected $description = 'Verify the exported educational studies and original files, then populate empty exhibition tables';

    public function handle(): int
    {
        $file = base_path(app()->environment('testing', 'browser-test')
            ? '../outputs/e2e/exhibition.json' : '../outputs/migration/exhibition.json');
        if (! is_file($file)) {
            $this->error('Run node --import tsx scripts/export-exhibition.ts from the frontend root first.');

            return self::FAILURE;
        }
        $raw = file_get_contents($file);
        $data = json_decode($raw, true, 128, JSON_THROW_ON_ERROR);
        $hash = hash('sha256', $raw);
        $checks = Validator::make($data, [
            'exhibits' => 'required|array|min:5',
            'exhibits.*.slug' => 'required|alpha_dash:ascii|distinct',
            'exhibits.*.name' => 'required|string|max:255',
            'exhibits.*.colour' => 'required|string',
            'exhibits.*.family' => 'required|string|max:255',
            'exhibits.*.profile' => 'required|array',
            'exhibits.*.profile.properties' => 'required|array',
            'exhibits.*.profile.description' => 'required|string',
            'exhibits.*.visible' => 'required|boolean',
            'exhibits.*.revision' => 'required|integer|min:0',
            'exhibits.*.model' => ['required', 'regex:~^/gem-vault-all/[\w-]+\.glb$~D'],
            'exhibits.*.alternate' => ['nullable', 'regex:~^/gem-vault-all/[\w-]+\.glb$~D'],
            'exhibits.*.poster' => ['required', 'regex:~^/gem-vault-all/[\w-]+\.png$~D'],
            'exhibits.*.scale' => 'required|numeric|min:0.01',
            'exhibits.*.cameraX' => 'required|numeric',
            'exhibits.*.cameraY' => 'required|numeric',
            'exhibits.*.yaw' => 'required|numeric',
            'exhibits.*.tilt' => 'required|numeric',
            'hero' => 'required|array',
            'hero.featured' => 'required|array|size:5',
            'hero.featured.*' => 'required|string|distinct',
            'hero.positions' => 'required|array|size:5',
            'hero.positions.*.x' => 'required|numeric|between:12,88',
            'hero.positions.*.y' => 'required|numeric|between:12,88',
            'hero.positions.*.size' => 'required|numeric|between:12,46',
            'hero.positions.*.depth' => 'required|numeric|between:0,1',
            'hero.introEnabled' => 'required|boolean',
            'hero.autoRotate' => 'required|boolean',
            'hero.duration' => 'required|numeric|between:8,20',
            'hero.rotationSpeed' => 'required|numeric|between:0,2',
            'hero.orbitSpeed' => 'required|numeric|between:0,2',
            'hero.particleIntensity' => 'required|numeric|between:0,1',
            'hero.revision' => 'required|integer|min:0',
            'hero.initial' => 'required|string',
            'assets' => 'required|array',
        ]);
        if ($checks->fails()) {
            foreach ($checks->errors()->all() as $error) {
                $this->error($error);
            }

            return self::FAILURE;
        }
        $hero = $data['hero'];
        $visible = collect($data['exhibits'])->where('visible', true)->pluck('slug')->all();
        if (array_diff([...$hero['featured'], $hero['initial']], $visible)) {
            $this->error('Unknown or hidden hero study.');

            return self::FAILURE;
        }
        $studies = [];
        $verified = [];
        foreach ($data['exhibits'] as $position => $study) {
            $assets = [];
            foreach (['model', 'alternate', 'poster'] as $key) {
                if (! isset($study[$key])) {
                    continue;
                }
                $path = $study[$key];
                $source = base_path('../public'.$path);
                if (! is_file($source) || hash_file('sha256', $source) !== ($data['assets'][$path] ?? null)) {
                    $this->error('Missing or changed original '.$path);

                    return self::FAILURE;
                }
                $assets[$key] = $verified[$path] = $data['assets'][$path];
            }
            $studies[] = collect($study)->only(['slug', 'name', 'colour', 'family', 'model', 'alternate', 'poster', 'profile',
                'tilt', 'yaw', 'scale', 'visible', 'revision'])->all() + [
                    'camera_x' => $study['cameraX'], 'camera_y' => $study['cameraY'], 'position' => $position, 'asset_hashes' => $assets,
                ];
        }
        $this->info(count($studies).' studies, '.count($verified).' verified files, snapshot '.$hash);
        if (HeroSetting::exists() || GemstoneExhibit::exists()) {
            if (HeroSetting::where('source_hash', $hash)->exists() &&
                GemstoneExhibit::whereIn('slug', array_column($studies, 'slug'))->count() === count($studies)) {
                $this->info('Already imported. Existing edits preserved.');

                return self::SUCCESS;
            }
            $this->error('Conflicting exhibition records. No changes made.');

            return self::FAILURE;
        }
        if (! $this->option('apply') || $this->option('dry-run')) {
            $this->info('Dry run only.');

            return self::SUCCESS;
        }
        DB::transaction(function () use ($studies, $hero, $hash) {
            foreach ($studies as $study) {
                GemstoneExhibit::forceCreate($study);
            }
            HeroSetting::forceCreate([
                'id' => 1, 'initial' => $hero['initial'], 'featured' => $hero['featured'], 'positions' => $hero['positions'],
                'intro_enabled' => $hero['introEnabled'], 'auto_rotate' => $hero['autoRotate'], 'duration' => $hero['duration'],
                'orbit_speed' => $hero['orbitSpeed'], 'rotation_speed' => $hero['rotationSpeed'],
                'particle_intensity' => $hero['particleIntensity'], 'revision' => $hero['revision'], 'source_hash' => $hash,
            ]);
            if (GemstoneExhibit::count() !== count($studies)) {
                throw new RuntimeException('Study count mismatch.');
            }
        });
        $this->info('Exhibition imported. No source files modified.');

        return self::SUCCESS;
    }
}
