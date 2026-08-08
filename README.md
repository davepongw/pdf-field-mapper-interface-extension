# PDF Field Mapper — Airtable Interface Extension

Map Airtable record fields onto positions on a PDF template, preview any record on any template live, and download a flattened PDF. This is the **interface extension** build (runs inside an Airtable Interface page); a sibling **dashboard/block extension** version lives at [airtable-pdf-field-mapper](https://github.com/davepongw/airtable-pdf-field-mapper).

Open source under the MIT license.

## Demo

![PDF Field Mapper — Design mode](docs/design-mode.png)

Placing record fields onto a State of North Carolina customer-reference template in Design mode. A short screen recording is in [`docs/pdf-mapper-demo.mp4`](docs/pdf-mapper-demo.mp4).

## What it does

- **Design mode** — pick a template, click a field from your records table to drop it on the PDF, drag it into place, and fine-tune font size, box width, alignment, and color. The layout saves as JSON to the template record.
- **Preview mode** — pick any record and see its real values overlaid on the template, then **Download PDF** to get a flattened file with the values burned in (via [`pdf-lib`](https://pdf-lib.js.org/)).

## How it's configured

Unlike the dashboard extension (which uses a settings screen), the interface extension is configured through **custom properties** in the interface's **properties panel**:

| Custom property | What it is |
| --- | --- |
| **Templates table** | Table holding one PDF per record (in an attachment field) plus a long-text field named **`Mapping`** the extension writes layouts to. |
| **Records table** | The table whose field values get drawn onto templates. |

The **PDF attachment field** and the **`Mapping`** field are auto-detected on the Templates table (attachment field + a long-text field named `Mapping`), so the Templates table just needs those two fields present.

## Interface vs. dashboard extension

Both share the same core logic (PDF rendering with pdf.js, the placement editor, coordinate math, and pdf-lib export). The differences, all forced by the interface-extensions SDK:

| | Dashboard/block extension | Interface extension (this repo) |
| --- | --- | --- |
| SDK entry | `@airtable/blocks/ui` | `@airtable/blocks/interface/ui` |
| React | 16 | 19 |
| UI kit (`Box`, `Button`, pickers) | available | **not available** — plain HTML + inline styles |
| Config | `globalConfig` + settings screen | `useCustomProperties` (properties panel) |
| Registration | `initializeBlock(() => <App/>)` | `initializeBlock({interface: () => <App/>})` |

## Develop & deploy

Requires Node 18+ and the Airtable Blocks CLI.

```bash
npm install --legacy-peer-deps
npx -p @airtable/blocks-cli block set-api-key <your-PAT>   # needs the block:manage scope
npx -p @airtable/blocks-cli block run                      # dev server at https://localhost:9000
```

Add the extension to an Interface page, point it at `https://localhost:9000`, then set the two custom properties in the properties panel. To deploy permanently for everyone (no local server):

```bash
npx -p @airtable/blocks-cli block release
```

## Project structure

```
frontend/
  index.js          Entry: custom properties, readiness gate, main UI, initializeBlock
  TemplateEditor.js Design mode: drop & drag fields, inspector, autosave
  RecordPreview.js  Preview mode: overlay values + download flattened PDF
  PdfPage.js        pdf.js page renderer + overlay
  PlacementBox.js   One draggable / preview placement box
  pdfExport.js      Flatten a record onto the template with pdf-lib
  mapping.js        Parse / serialize / mutate the mapping JSON (defensive)
  attachment.js     Pull the PDF attachment off a template record
  ui.js             Inline-styles theme + Button/Select (no SDK UI kit)
  useElementWidth.js Responsive width hook
block.json          Extension manifest (frontendEntry)
```

## Notes

- **pdf.js worker** is configured via `new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url)` (self-hosted). If your bundler can't resolve it, `PdfPage.js` has a one-line CDN fallback.
- Generated PDF text uses Helvetica, so values are expected to be Latin-script; embed a custom font in `pdfExport.js` for extended glyphs.
- Styling uses inline styles themed for light/dark via the SDK's `useColorScheme`; Tailwind (offered by the template) is intentionally not used to keep the build dependency-free.
