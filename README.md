# K Gems International

K Gems is a premium gemstone showroom inspired by Sri Lankan Ceylon gem heritage. It combines an interactive Three.js exhibition, realistic facet-based gemstone rendering, product galleries, fine jewellery, video stories, enquiries, and a private inventory workspace.

## Highlights

- Interactive 3D gemstone exhibition with 25 educational studies
- Realistic transmission, internal reflection, colour absorption, and facet lighting
- Product collections for gemstones and fine jewellery
- Viewing, purchase, price, and similar-item enquiries
- Private administration for inventory, media, certificates, exhibitions, and corporate content
- Local certificate text extraction and English OCR review workflow
- Next.js App Router with Node and Cloudflare Worker deployment support

## Technology

Next.js 16, React 19, TypeScript, Three.js, React Three Fiber, Drei, Tailwind CSS 4, Leaflet, PDF.js, and Cloudflare Workers.

## Getting started

Requirements are Node.js 22.13 or newer.

```bash
npm ci
cp .env.example .env.local
```

Set a strong `ADMIN_PASSWORD` and the correct `NEXT_PUBLIC_SITE_URL` in `.env.local`, then run:

```bash
npm run dev
```

The showroom is available at `/`. Other public sections include `/collection`, `/gemstones`, `/fine-jewellery`, `/videos`, and `/enquiry`. The private workspace is available at `/admin`.

## Validation and production

```bash
npm run lint
npm test
npm run build
npm start
```

For Node deployments, keep `.data/` on a persistent volume. For Cloudflare Workers, deploy the generated Worker and static assets together with the configured R2 `BUCKET` binding. Keep runtime data, customer documents, passwords, and API keys out of Git.

## Environment variables

The complete template is in [`.env.example`](.env.example). Important values include `NEXT_PUBLIC_SITE_URL`, `ADMIN_PASSWORD`, optional enquiry webhook settings, and optional document-processing settings.

## Repository structure

| Directory | Purpose |
| --- | --- |
| `app/` | App Router pages and API routes |
| `components/` | Showroom, exhibition, admin, and reusable UI components |
| `data/` | Gemstone, product, exhibition, and location data |
| `public/` | Models, renders, images, video frames, and static assets |
| `server/` | Storage, inventory, media, enquiries, and administration services |
| `tests/` | Application and workflow tests |

## Versioned delivery

Each GitHub push runs application checks and creates a source ZIP artifact. To create an archive locally:

```bash
git archive --format=zip --prefix=K-GEMS-Website/ -o K-GEMS-source.zip HEAD
```

## Security and licence

Certificate scans, customer enquiries, unpublished products, uploaded media, sessions, and administration records are private application data. Use HTTPS, protected storage, fresh deployment secrets, and restricted access.

The supplied gemstone models, imagery, brand assets, educational content, and application source are proprietary to K Gems International unless a file states otherwise.
