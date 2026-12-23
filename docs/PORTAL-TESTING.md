# Laravel and Next.js integration checks

Use the repository root in PowerShell. Install the locked Node and backend dependencies first. The Playwright test uses locally installed Chrome. It uses two loopback servers separate from the developer site. Start each command in a separate PowerShell process.

```powershell
.\scripts\e2e-backend.ps1
```

Wait until the server listens on 127.0.0.1 port 8011. It seeds roles in outputs/e2e/portal.sqlite, imports the bundled gemstone studies, creates a test owner with a freshly generated local password and uses private storage under outputs/e2e/files. Real email delivery is disabled. Do not publish the test database, local password, or test files.

```powershell
.\scripts\e2e-frontend.ps1
```

The test frontend listens on port 3011. Run the following in the third terminal after both services are ready.

```powershell
npm run test:portal
```

The test changes the animation duration and restores it. It creates a distinct draft, uploads a study preview and an isolated file for certificate attachment, checks the product is private, publishes it, checks the resulting image bytes and guest access restriction, opens the product page, submits an enquiry, verifies the dashboard reference, marks the product sold and verifies the changed public status. Test files are never evidence of a real certificate. Stop the two test terminals using Ctrl+C. Test records remain in the test database only.

## Cutover controls

Leave KG_CATALOGUE_API and KG_EXHIBITION_API unset until each source is ready. Values must point to the Laravel API base including /api/v1, for example http://127.0.0.1:8000/api/v1. These server-only settings are independent. Restart Next.js after changing environment settings.

KG_CATALOGUE_API switches the Node inventory, product detail, sitemap and enquiry submission together. Legacy management endpoints for migrated data reject edits. The client uses its regular five-second refresh instead of opening the file adapter's event stream. On an upstream failure it shows an unavailable state. The Laravel API never receives the browser's authentication cookie from the media proxy.

For KG_EXHIBITION_API run the following with both applications installed. Review dry-run counts before applying.

```powershell
npm run export:exhibition
. .\scripts\php-runtime.ps1
Set-Location backend
php artisan kgems:import-exhibition --dry-run
php artisan kgems:import-exhibition --apply
```

The importer verifies local model and poster checksums, inserts the studies and settings within a transaction, and refuses to replace conflicting data. It supports the bundled vault. A custom uploaded asset requires separate migration. An identical snapshot preserves edits in Laravel. Compare both API responses against outputs/migration/exhibition.json before switching. To revert, pause edits, preserve a database backup and reconcile any newer changes before removing the corresponding variable and restarting. The importer does not change the source data.
