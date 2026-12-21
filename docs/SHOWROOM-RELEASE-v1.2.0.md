# Showrooms & Locations — v1.2.0

Released 15 December 2026 (Asia/Colombo).

## Changes

- Added the Majestic City Coming Soon announcement immediately after the existing 3D hero.
- Added `/showroom`, gallery, category filters, linked location cards, accessible map markers, logo popups and Google Maps directions.
- Preserved Colombo Head Office and Oddamavadi Branch. The contact section and footer now share the managed location records.
- Added owner-only **Showrooms & Locations** administration: add/edit branches, save publication visibility, five opening states, address, coordinates, Google Maps link, floor/unit, contacts, confirmed dates/hours, description, cover, twelve gallery photographs, conceptual-render disclosure, marker category and display order.
- Retained founder EM. Kiyas, all eight partner logos, inventory, sold-out controls, certificate OCR, educational gemstone exhibition, 49 original GLBs and all unrelated functionality.
- Status publication refreshes the current browser and other same-origin tabs immediately through a notification. Other active visitors refresh automatically within five seconds; hidden tabs refresh on return. Failed saves never report success.

## Data/storage migration

No destructive migration or new database service. The existing repository-standard document Store persists `locations` in local `.data` for development and the configured R2 bucket for hosting. Initial records are used only until the first save. Updates use revision checking and atomic writes; stale edits return 409. Existing inventory and corporate documents are untouched.

Showroom uploads reuse the protected, byte-validated corporate image endpoint and durable media store. JPEG, PNG and WebP are accepted up to 5 MB. Images linked only to hidden locations are not publicly served. Uploads do not change a published record until Save and publish succeeds. Existing photos remain when no replacement is supplied. Secrets, runtime documents and private QA data are excluded from release archives.

## Location evidence

- Majestic City official address: https://www.majesticcity.lk/contactus.html — No. 10 Station Road, Bambalapitiya, Colombo 04.
- Mall coordinate reference: https://lk.near-place.com/majestic-city-10-station-road-colombo — 6.8941733, 79.8550363.
- This is a mall-level destination, not a confirmed showroom unit. Floor, unit, opening date, opening hours and location-specific contact numbers remain blank.
- Existing office coordinates resolve the existing project’s Plus Codes: WR7X+4P Colombo and WG5J+V9 Oddamavadi. Existing directions retain these destination queries.
- No mining or partner-company addresses have been fabricated. These categories appear publicly only when an owner publishes a verified record.

## Maps and media

Existing Google Maps iframe technology remains in Contact. Leaflet 1.9.4 with attributed OpenStreetMap tiles supports custom markers and synchronized selection on the new locations page without a Google Maps JavaScript API key. Map scrolling is disabled by default; touch-page scrolling is preserved. Directions use Google Maps. Public map tiles need Internet access; textual addresses and directions remain usable if tiles fail.

No genuine showroom photographs were supplied. The gallery is therefore omitted until the owner uploads photographs. No stock or generated showroom photographs were presented as real. The owner can label conceptual media as architectural previews. The disclosure currently applies to the complete location gallery; do not mix real photographs and conceptual renders in one gallery without marking the conceptual content.

## Validation

- `npm test`: 19 passing tests, including original inventory/availability/OCR/corporate regressions and the new location API test.
- New test covers unauthorized access, persistent status changes across storage reinitialization, hidden publication, conflict detection, invalid coordinates/URLs/dates/media, safe image upload, public image access and withdrawal, and future branches.
- `npm run lint` and `npm run build`: passing.
- Browser: desktop showroom, rendered map tiles, location-card/popup synchronization, category filter, 360 px mobile and 768 px tablet layouts, owner module, successful status save and public update verified in an isolated QA checkout. The deployed data remains Coming Soon.
- Browser upload-dialog flow was not re-tested; upload persistence and access control were tested through the real API. Real showroom gallery appearance awaits supplied photographs.
- The cloud browser extension injected an HTML style attribute, producing a development hydration warning. The diff identified the browser cursor extension attribute; no application-origin hydration error was observed.

## Personal GitHub / VS Code

Use the `K-GEMS-Website` folder in the final ZIP for VS Code. The separate Git bundle preserves the full release history. Follow START-HERE.md to create or update your own personal repository. Nothing has been pushed to the unrelated public GitHub repository.
