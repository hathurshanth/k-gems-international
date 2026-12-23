<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $inventory = ['products.view', 'products.create', 'products.edit', 'stock.manage', 'media.view'];
        $sales = ['products.view', 'customers.manage', 'enquiries.manage', 'sales.manage', 'reservations.manage'];
        $content = ['pages.manage', 'partners.manage', 'showrooms.manage', 'exhibits.manage', 'media.view', 'media.create'];
        $business = [...$inventory, ...$sales, ...$content, 'products.delete', 'products.publish',
            'prices.manage', 'costs.view', 'certificates.manage', 'certificates.approve', 'media.delete',
            'reports.view', 'reports.export', 'audit.view'];
        $all = array_unique([...$business, 'users.manage', 'settings.manage', 'backups.manage']);
        foreach (['panel.access', ...$all] as $name) {
            Permission::findOrCreate($name, 'web');
        }
        foreach ([
            'Super Administrator' => $all,
            'Administrator' => $business,
            'Inventory Manager' => [...$inventory, 'prices.manage', 'media.create'],
            'Sales Manager' => [...$sales, 'reports.view'],
            'Gemologist' => ['products.view', 'certificates.manage', 'media.view'],
            'Content Manager' => $content,
            'Photographer / Media Manager' => ['products.view', 'media.view', 'media.create'],
            'Staff' => ['products.view'],
            'Read-only Auditor' => ['products.view', 'reports.view', 'audit.view'],
        ] as $role => $abilities) {
            Role::findOrCreate($role, 'web')->syncPermissions(array_unique(['panel.access', ...$abilities]));
        }
    }
}
