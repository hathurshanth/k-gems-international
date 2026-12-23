# K Gems enterprise migration

## Backend foundation and initial inventory integration

Branch feature/laravel-enterprise-platform starts with 25 modified and 6 untracked frontend files. Preserve them. No staging, publishing or production changes.

## Baseline

The Next.js application remains at the repository root. Its catch-all API delegates to server/api.ts. The local adapter uses locked JSON documents under .data. Only sessions.json was present during inspection. Never import sessions. The existing Worker and Node paths, administrator authentication, private media, SSE inventory stream, corporate content, showroom, OCR and exhibition APIs remain operational targets for parity before switching writes. Public assets include 49 GLB files. The existing local owner credential stays in .env.local.

## Changes and tests

- Added backend/ as a sibling Laravel application. Root ESLint and TypeScript exclude backend and ignored outputs. Added database and secret exclusions.
- Extended tests/universe.test.ts with both directions at all 25 positions for both viewport configurations. npm test passed 21/21 on December 22, 2026.
- Composer installed Laravel 12.77, Filament 5.12, Sanctum 4.5, permission management, S3 adapter and Dompdf. composer validate passed. scripts/php-runtime.ps1 scopes extra PHP modules to the development process.
- backend/app/Providers/AdminPanelProvider.php registers the management portal. Nine roles and a one-time interactive kgems:bootstrap-admin command are tested. No default user.
- Added catalog, media, certificate and CRM migrations. Filament supports product drafts, publication controls, inventory counts and enquiry assignment. API routes in backend/routes/api.php serve filtered product data, enforce linked media visibility and receive enquiries and appointment requests.
- SQLite test suite passed 8 tests with 89 assertions, including Livewire product creation, publication and enquiry tracking. See backend/tests/Feature. Browser and MySQL-compatible checks remain separate.

## Local verification on December 22

The official MariaDB 11.4.14 Windows archive was checksum verified. scripts/local-database.ps1 started an isolated loopback instance on port 33316. The local data directory is outputs/kgems-db. Preserve this directory and the ignored local credentials when cleaning build artifacts. Do not use the default XAMPP instance. All eight Laravel migrations ran. Nine roles exist and there are no users or business records. Run the interactive administrator command only for an authorised owner.

The Next homepage on port 3000 and Laravel /up, /admin/login, /api/v1/products, /api/v1/gemstones and /api/v1/jewellery on port 8000 returned HTTP 200. Authenticated panel actions have been verified with isolated PHPUnit and Livewire tests only.

## Inventory, media and certificate workflow

- Product actions now include five-currency pricing, price visibility, restricted costs, stock history and jewellery allocation. Stock changes lock rows and include linked stones in a single sale transaction.
- MediaLibrary stores originals privately and validates image, video, PDF and embedded model formats. Filament manages batch upload, product links, ordering, display permission and deletion of unlinked files.
- Certificate reviewers can inspect uploaded files and approve records independently from permission to expose originals. Edits require new review. /verify supports laboratory and report lookup with a QR link and explicit company-register disclaimer.
- PHPUnit passed 15 tests with 170 assertions against isolated SQLite, including rollback, repeat sale denial, file visibility, Livewire upload and report approval. Composer validation passed and /verify returned HTTP 200. Real concurrent MariaDB transactions, browser-level form interactions and remote object storage still need checks.

## Catalogue bridge and three-dimensional exhibition

- Next.js now has independent server-only KG_CATALOGUE_API and KG_EXHIBITION_API switches. Added lib/api/client.ts, services, typed responses, media streaming, paginated catalogue reads, dynamic product lookup, sitemap and enquiry forwarding. Migrated endpoints reject legacy writes. The developer instance still uses its previous storage pending cutover.
- The dedicated local MariaDB has 25 educational records, hero settings and 74 verified asset hashes. Dry run, apply, second apply and exact equality with both initial API responses passed. Original GLB and PNG files stay in place. Filament includes study metadata, camera and animation controls.
- Chrome on isolated ports 3011 and 8011 passed the requested 12-step portal flow including original media byte comparison. The latest run also changed the animation duration, checked Next's response and restored it. Browser tests use private SQLite and no external notifications. See docs/PORTAL-TESTING.md. Test servers stopped after verification.
- Node tests 25/25, TypeScript and targeted lint passed. PHPUnit passed 16 tests with 194 assertions. Developer servers on 3000 and 8000 responded with HTTP 200.

## Pending

Complete thumbnails, previews, file replacement, OCR integration, inventory import and export, remaining migration commands, additional v1 APIs, model and lighting settings, CRM, sales, company management, operational tooling, performance measurements, deployment and documentation. The legacy application remains authoritative until a verified cutover. No customer or commercial records migrated.
