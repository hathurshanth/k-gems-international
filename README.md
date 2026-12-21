# K Gems International

A Next.js App Router showroom with an educational Three.js exhibition and private inventory administration. The supplied Sapphire opens the exhibition. Twenty-four studies each use two GLB variations and a matching preview. The clear quartz cluster uses its original GLB and a rendered fallback. The six-chapter journey uses 200 supplied frames.

## Run and check

Use Node 22.13+ or 24. Run `npm ci`, copy `.env.example` to `.env.local`, set the site origin and a strong `ADMIN_PASSWORD`, then run `npm run dev`. Run `npm run lint`, `npm test` and `npm run build` before deploying. Use `npm start` for the standalone Node service after building. Set `NEXT_PUBLIC_SITE_URL` to the real HTTPS origin at build time and runtime.

## Showroom

- `/` opens the Sapphire study. The index, arrow keys, touch gestures and reduced-motion stills cover all 25 entries. Link directly to a profile with `/?study=sapphire`.
- `/collection`, `/gemstones`, `/fine-jewellery` and `/videos` read published product records. Original media, approved attributes and optional public certificates populate the cards and detailed pages.
- `/enquiry` records product-specific price, purchase, viewing and similar-item requests. Fixed prices accept LKR and USD. Orders and payments are confirmed directly by the house.
- `/admin` accepts the deployment owner's password or an enabled staff account. The owner manages access and website settings. Inventory staff work on products, original media, educational assets and document import. Enquiry staff manage the private customer inbox.
- An original picture, product type and name are required to publish. Other fields may remain blank. Selling a product preserves its publication state and media. Withdraw it to hide it or confirm deletion to remove the record.
- The editor supports staged uploads, ordered photos and videos and individually public or private certificates. Video upload accepts MP4 or WebM. Convert MOV footage before uploading. Thumbnail derivatives preserve the original file.
- The exhibition manager controls educational information, geometry, layout, visibility and ordering independently of inventory. Scientific references and review notes are included with the built-in profiles.

## Certificate review

In the product editor, add a certificate under Original product media or open Certificate scanner. Selecting a PDF, JPEG, PNG or WebP starts local extraction and fills matching empty fields. Replacing a certificate or selecting one from the media library also starts a scan. The local reader uses embedded PDF text and English OCR for scanned pages and photographs (8 MiB per scan, up to 20 PDF pages). Compare the results with the original, correct the form and save a draft or publish explicitly. Existing entries, uncertain text and conflicting measurements can be resolved in the field review. The original certificate starts private. The optional multimodal provider accepts image or PDF bytes only after the administrator explicitly requests external processing. Set the server secrets `OPENAI_API_KEY` and optional `OPENAI_DOCUMENT_MODEL` to enable it. A direct photograph supports suggestions about visible characteristics. Review field-level evidence, correct or reject values, then explicitly save the product. A scan does not authenticate a specimen or issue a laboratory report. Original scans and review history require staff access.

## Data schema, compatibility and deployment

The Node adapter stores data under `.data/` with atomic JSON replacement and restricted file permissions. Use a persistent volume on a single Node deployment. The hosted Worker uses an R2 bucket bound to `BUCKET` and conditional writes against the current object version. The packaging command emits the Worker at `dist/server/index.js` and static assets in `dist/client/`. Deploy the assets and Worker together with the bucket binding. Forward `/api/*` and product detail routes to the Worker. Set `ADMIN_PASSWORD` as a runtime secret. The optional HTTPS enquiry webhook uses `ENQUIRY_WEBHOOK_URL` and `ENQUIRY_WEBHOOK_SECRET`. Configure `ENQUIRY_TRUSTED_IP_HEADER` only for a header set by your trusted ingress.

| Data | Layout |
| --- | --- |
| Products | `inventory.json`. Each record has stable product ID, slug, reference, type, publication/availability, media gallery, optional pricing, gemstone/jewellery attributes and stones, plus private workflow data. |
| Media | Immutable uploaded bytes and optional derivatives. Gallery references are checked against publication and per-document permissions before serving. |
| Exhibition | Built-in registry with versioned overrides and uploaded educational assets. |
| Documents and administration | Typed JSON documents for media registry, extraction jobs and reviewed evidence, users, revocable sessions, categories, settings, recent audit events and enquiry statuses. |
| Enquiries | Per-enquiry objects on R2, or newline-delimited JSON locally. Product references and enquiry type are recorded at submission. |

Existing single-photo and video records are read in place and projected into galleries. Existing certificates default to private. Existing published and draft records keep their state. Additive fields receive safe defaults on read. IDs are assigned on the next edit of an older product. This deployment does not require a destructive database migration.

Before migrating hosts, pause writes, back up the entire bucket or the complete local data directory with restricted access and record the matching source revision. Restore the backup to a separate instance, set fresh secrets, remove restored sessions and check product / media counts, draft access, private certificates and a sample video before switching traffic. If restoring a local directory after an interrupted write, clear stale lock directories only while all writers are stopped. Keep runtime data, customer documents, passwords and API keys out of Git and source archives.

## Versioned delivery

Each push to GitHub builds and tests the application and packages the tracked tree for that commit as a ZIP artifact. Download the artifact from the repository's Actions tab. To reproduce a ZIP locally use `git archive --format=zip --prefix=K-GEMS-Website/ -o K-GEMS-source.zip HEAD`. The delivered release history uses a separate ZIP for each saved website revision and a Git bundle preserving commit ancestry. Exact commits and archive checksums are listed with those releases.

## Founder & partner companies (v1.1.0)

Owner administrators can manage Founder & Leadership and Partner Companies from the workspace selector. Save drafts, preview and publish approved details, replace photos/logos, adjust the founder portrait crop, hide/restore records, reorder partners and confirm deletions. The eight supplied logos and official EM. Kiyas portrait are preserved. Optional company fields remain blank until an owner supplies and approves them.

Corporate content extends the existing local/R2 storage; no new database setup is needed. Include `corporate`, `corporate-assets` and corporate media bytes in existing deployment backups. See [the release report](docs/CORPORATE-RELEASE-v1.1.0.md) for controls, security, asset mapping and validation limits.
