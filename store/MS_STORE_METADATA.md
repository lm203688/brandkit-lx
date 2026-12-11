# BrandKit — Microsoft Store Metadata (EN)

> All user-visible store copy is English. Product name: **BrandKit**. Publisher: **LxStudio**.

## Identity

| Field | Value |
|---|---|
| Product name | BrandKit — Brand kits: palette, typography and a brand guide |
| Publisher | LxStudio |
| Category | Productivity |
| Age rating | Everyone (E) — no adult content, no data collection beyond local processing |
| Primary language | English (United States) |
| Price tier | Free with optional one-time Pro upgrade ($22 one-time) via Paddle (out-of-band) |

## PWABuilder inputs

| Field | Value |
|---|---|
| App URL | https://lm203688.github.io/brandkit-lx/ |
| Web manifest URL | https://lm203688.github.io/brandkit-lx/manifest.webmanifest |
| Package name | com.lxstudio.brandkit |
| Publisher display name | LxStudio |
| Support URL | https://lm203688.github.io/brandkit-lx/ |

## Short description (49 chars, limit 100)

> Brand kits: palette, typography and a brand guide

## Long description

Build a brand kit from a seed colour: a local colour palette, a typography pairing, a logo slot that stays on your device, and a brand guide you can export. Optionally generate a brand voice with your own key. No servers, no accounts, no telemetry.

**Everything is stored on your device.** No servers, no accounts, no telemetry. AI features use your own key (Google Gemini (bring your own key, optional)); requests go directly from your app to that provider — we are not in the middle.

**Free** — no account, no sign-up:
- 3 brand kits per month
- up to 20 AI generations per month

**Pro (one-time, via Paddle)**: Everything in Free, no monthly limits ($22 once).

**FAQ**

- **Does it generate a vector logo?** No. v1 stores the logo file you add and builds the rest of the kit locally. If you need a vector logo, have a designer convert your file.
- **Where is my brand kit stored?** On your device in IndexedDB, including any logo file you add. Nothing is uploaded to us.
- **Does it use AI?** Only optionally. The palette, typography and guide are local and deterministic; the brand voice uses your own Gemini key, sent directly from your browser.
- **What does Pro cost?** $22 one-time, no subscription.

## Keywords (8)

brand kit, brand guide, palette, typography, logo, brand assets, small business, local

## Screenshots (1920×1080, English captions — CAPTURE ON A REAL DEVICE BEFORE SUBMITTING)

| File | Caption |
|---|---|
| `screenshots/01-shot1.png` | Seed colour becomes a full local palette (complementary, analogous or monochrome) |
| `screenshots/02-shot2.png` | Typography pairing chosen by a local rule engine from your industry and tone |
| `screenshots/03-shot3.png` | Logo file stays on your device and is embedded in your guide |
| `screenshots/04-shot4.png` | Optional brand voice and tagline |
| `screenshots/05-shot5.png` | Export a brand guide as Markdown or a single HTML page |

## Icons

- 44×44 (store), 50×50, 120×120, 192×192, 512×512 (repo `icons/`, all generated at assembly).
- Design: product icon glyph, no text.

## Legal / privacy URLs (live)

- Privacy policy: https://lm203688.github.io/brandkit-lx/pages/privacy.html
- Terms of service: https://lm203688.github.io/brandkit-lx/pages/terms.html
- Refund policy: https://lm203688.github.io/brandkit-lx/pages/refund.html

## Release notes

v1.0.0 initial release.

## Open item — out-of-band Paddle (O3)

The Pro upgrade is purchased through **Paddle** (out-of-band checkout), not Microsoft IAP. This path is validated live on PicPress Pro and TextLoom (both MSIX + out-of-band Paddle). If certification flags in-app payments, submit the free-tier store build and keep the PWA (with Paddle Pro) as the full version.
