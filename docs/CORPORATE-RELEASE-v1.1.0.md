# Corporate sections — v1.1.0

## What changed

The homepage now includes Founder & Leadership after the company introduction and Our Partner Companies before Contact. The About Us navigation opens links to Our Company, Our Founder and Partner Companies on desktop and mobile. Existing hero, mineral studies, journey, collections, OCR, enquiry and inventory functionality remains in place.

The founder profile starts with the supplied details: EM. Kiyas, Founder, K GEMS INTERNATIONAL (PVT) LTD. The supplied introduction and leadership statement are editable. The statement is identified as a corporate leadership statement, not a personal quotation.

Eight distinct companies use their corresponding original uploaded logos. Optional company information starts blank. No registration numbers, website addresses, services, ownership relationships or additional business claims have been inferred from logos. Administrators can enter and approve those fields later.

## Admin usage

Sign in as the Owner, then select Founder & Leadership or Partner Companies in the Administration workspace selector.

Founder: edit the name, designation, company, introduction, biography, statement and display order. Upload or replace the official photo and adjust its horizontal/vertical focal point and crop zoom. Use Preview before publishing, Save draft, or confirm approval and Publish updates. Hide from website unpublishes the current version; Restore published version restores that version. There is one founder profile, so display order is retained for future expansion without moving the surrounding homepage sections.

Partners: add or edit a record, replace its logo, upload up to eight company images, edit optional verified fields, preview its details and publish. An unpublished draft does not replace the live record. Hide and Restore preserve both versions. Delete requires a confirmation and removes the company record permanently. Reorder by dragging a row or using its accessible Move up / Move down controls. Reordering and changing the public section heading publish immediately.

Public dialogs show only nonempty approved fields and links. Escape closes a dialog and returns focus to its opening button. Default public heading: Our Partner Companies.

## Data and migration

The implementation extends the existing Store abstraction. No new database service, credentials, schema replacement or destructive migration is required.

- `corporate`: revision, heading, founder draft/live record, partner draft/live records and visibility.
- `corporate-assets`: uploaded corporate image references.
- Corporate image bytes use the existing media storage, under generated `corporate-<UUID>.<extension>` keys.
- Existing `activity` records include successful corporate mutations and uploads.

The approved supplied content seeds an installation when no corporate document exists. The first successful edit persists the complete document. Local Node deployments retain the documents under the existing `.data` directory. Hosted Worker deployments retain them in the existing R2 binding. Back up the complete existing storage, including corporate documents and image bytes. Source ZIPs do not include runtime content or credentials.

Updates use revision checking to prevent concurrent overwrites. Private uploaded images are served only to the Owner until linked by a visible published record. Hiding a record removes its private uploaded images from unauthenticated access unless another visible record uses them. Original supplied assets under `public/corporate` are part of the approved source assets and remain downloadable. Replaced image bytes are retained rather than risking deletion of an image still used by another record.

The public provider loads current approved data without caching, refreshes on tab focus and every 15 seconds while visible, and receives an immediate same-browser notification after admin updates. Hidden and draft records are omitted by the public API.

## Security

Owner-only access is enforced on the server for all corporate edits and uploads. Inventory and Enquiries roles do not gain corporate editing access. Requests reuse the existing origin checks, session expiry behavior and audit log. JSON fields, URL protocols, image references, file sizes and signatures are revalidated server-side. Uploads accept JPEG, PNG and WebP, up to 5 MB. Filenames are generated UUIDs; user-provided paths cannot select a storage location. Website links require HTTPS; blank optional links are omitted.

## Asset verification

All nine WebP assets were copied byte-for-byte from the supplied files. The founder's face, logo colours, registration text, original badge backgrounds and proportions are preserved. Six supplied logos have alpha transparency; the two RGB logos keep their original light backgrounds. The files are already WebP, total approximately 0.95 MiB. Images load lazily below the fold, with dimensions reserved; logos use `object-fit: contain`. No new animation or UI library was installed.

| Company / person | Source asset in project |
| --- | --- |
| EM. Kiyas | `public/corporate/elm-kiyas-founder.webp` |
| HEART OF FOREST (PVT) LTD | `public/corporate/heart-of-forest.webp` |
| GEM BAY — GEMS & JEWELLERY | `public/corporate/gem-bay.webp` |
| KIYAS FASHION HOUSE | `public/corporate/kiyas-fashion-house.webp` |
| HEART OF NATURE (PVT) LTD | `public/corporate/heart-of-nature.webp` |
| GREEN HARVEST SOLUTION & CO (PVT) LTD | `public/corporate/green-harvest.webp` |
| KIYAS FOUNDATION | `public/corporate/kiyas-foundation.webp` |
| GEM STONE CAPITAL (PRIVATE) LIMITED | `public/corporate/gem-stone-capital.webp` |
| KIYAS GEMS INTERNATIONAL (PVT) LTD | `public/corporate/kiyas-gems-international.webp` |

## Validation

- `npm test`: 18 tests passed, including existing catalogue, media, admin, OCR, enquiry and 25-study model mapping tests.
- New corporate tests cover original asset mappings, distinct company logos, unauthenticated and non-owner denial, draft isolation, explicit approval, publish/hide/restore, reorder, heading changes, confirmed deletion, persistence after reopening storage, conflict detection, private upload access, MIME/signature rejection, oversized uploads and cross-origin rejection.
- `npm run lint`: passed.
- Production `npm run build`, through the hosting build helper: passed. Next.js pages, TypeScript and Worker packaging completed.
- Browser: inspected the founder split layout and four-column company grid at desktop width. All eight logos loaded. Checked 360px mobile (two columns) and 768px tablet (three columns) in a responsive iframe harness. No horizontal page overflow was observed at those widths. The founder stacks on mobile, with no photo distortion.
- Browser: About Us disclosure, direct founder/partner anchors, company dialog, Escape dismissal and focus return passed. Mobile company dialog and navigation opened correctly.
- Browser in an isolated QA checkout: founder draft save, preview, approved publication and public biography rendering passed. Partner reordering and hide/restore passed. Production data was not modified for these tests.

### Verification limits

The final browser logo-upload chooser test was blocked by the automatic approval service's usage limit before it executed. Upload and private/public preview behavior passed the server integration test using an actual supplied WebP. Browser-based file selection itself remains unverified in this release. Drag-and-drop reordering is implemented; browser verification used its keyboard-accessible Move up button. No physical mobile-device or broad cross-browser performance benchmark was run.

The development browser reported an extension-induced hydration attribute warning on `<html>` for `--oai-browser-agent-cursor-opacity`; this was not an application-generated attribute. No change was made to suppress it. The production build passed.

## Source changes

Created: `data/corporate.ts`, `server/corporate.ts`, `components/corporate/Corporate.tsx`, `components/corporate/corporate.css`, `components/admin/CorporateManager.tsx`, `tests/corporate.test.ts`, this release report, and nine files under `public/corporate`.

Updated: `app/page.tsx`, `components/site/Header.tsx`, `components/admin/Portal.tsx`, `server/api.ts`, the image signature helper export in `server/product-media.ts`, package version metadata and README.

The release ZIP contains source plus the Git history bundle and personal-account handoff instructions. It contains no QA routes, test login fixtures, runtime secrets, uploaded certificates, customer enquiries or development data.
