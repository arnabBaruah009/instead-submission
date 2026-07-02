# Instead

Declarative annotation layer for filling IRS tax form PDFs. Form layouts are defined as JSON; taxpayer data is bound via JSONPath-style `dataPath` references; each field specifies a typed renderer that controls how values appear on the page.

## Problem Statement

IRS tax forms are fixed-layout PDFs with strict formatting rules: SSNs go in digit grids, currency lines are right-aligned without dollar signs, checkboxes mark filing status, and dates must use `MM/DD/YYYY`. Filling these forms programmatically usually means hard-coding coordinates and formatting logic per field, per form, per tax year.

Instead separates **what to print** (taxpayer data), **where to print it** (bounding boxes on the official PDF), and **how to print it** (renderer types with typed properties). Adding a new form or tax year becomes authoring a JSON annotation file rather than writing bespoke rendering code.

↓

## Design Goals

- **Declarative over imperative** — Form field placement and formatting live in JSON annotations, not in application code.
- **Separation of concerns** — Annotations describe layout; renderer schemas describe formatting; user data files hold values.
- **IRS-accurate rendering** — Renderer types mirror real form conventions (character grids for SSNs, parenthetical negatives, blank zeros, masked client copies).
- **Versioned by tax year** — Each annotation file is tied to a specific template (`IRS-1040-2025`, `IRS-W2-2026`) and source PDF URL.
- **Extensible renderer catalog** — New field types (e.g. barcodes, signatures) can be added to the schema without changing existing annotations.

↓

## Architecture

```
┌─────────────────┐     ┌──────────────────────┐     ┌─────────────────┐
│  Taxpayer Data  │     │  Form Annotation     │     │  Official IRS   │
│  (data/*.json)  │     │  (forms/*.json)      │     │  PDF Template   │
└────────┬────────┘     └──────────┬───────────┘     └────────┬────────┘
         │                         │                          │
         │    dataPath lookup      │   boundingBox + renderer │
         └────────────┬────────────┘                          │
                      ▼                                       │
              ┌───────────────┐                               │
              │ PDF Printer   │◄──────────────────────────────┘
              │   Service     │
              └───────┬───────┘
                      ▼
              ┌───────────────┐
              │ Filled PDF    │
              └───────────────┘
```


| Layer                   | Responsibility                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------ |
| **Form annotations**    | Map logical fields to page coordinates, data paths, and renderer configs                   |
| **Renderer schema**     | TypeScript contracts for each supported renderer and its properties                        |
| **Taxpayer data**       | Structured JSON matching the paths referenced in annotations                               |
| **PDF printer service** | Loads template PDF, resolves data paths, applies renderers, outputs filled PDF *(planned)* |


Coordinates use a **top-left origin** in **points** (`pt`), matching standard PDF page dimensions (e.g. US Letter: 612 × 792 pt).

↓

## Folder Structure

```
instead/
├── README.md
├── schema/
│   └── renderer.schema.ts    # TypeScript types for all renderer variants
├── forms/
│   ├── irs-1040-2025.json    # Form 1040 field annotations (2025)
│   └── irs-w2-2026.json      # W-2 field annotations (2026, stub)
├── data/
│   └── user1.json            # Sample taxpayer data for IRS-1040-2025
└── service/
    └── pdf-printer.service.ts  # PDF rendering engine (placeholder)
```

↓

## Annotation Schema

Each form annotation file describes one IRS template for a given tax year.

### Top-level shape


| Field         | Type     | Description                                           |
| ------------- | -------- | ----------------------------------------------------- |
| `formVersion` | `string` | Optional schema version (e.g. `"1.0.0"`)              |
| `templateId`  | `string` | Unique identifier (e.g. `"IRS-1040-2025"`)            |
| `metadata`    | `object` | Form title, tax year, source PDF URL, page dimensions |
| `fields`      | `array`  | List of annotated fields                              |




### Metadata

```json
{
  "formTitle": "U.S. Individual Income Tax Return",
  "taxYear": 2025,
  "sourcePdfUrl": "https://irs.gov/pub/irs-pdf/f1040.pdf",
  "pages": [
    {
      "pageIndex": 1,
      "dimensions": { "width": 612, "height": 792, "unit": "pt" }
    }
  ],
  "coordinateSystem": {
    "origin": "TOP_LEFT",
    "unit": "POINT"
  }
}
```



### Field definition

Each entry in `fields` binds one printable region on the PDF:


| Field         | Type     | Description                                                             |
| ------------- | -------- | ----------------------------------------------------------------------- |
| `fieldId`     | `string` | Stable identifier (e.g. `page1_primary_ssn`)                            |
| `description` | `string` | Human-readable label matching the form line                             |
| `pageIndex`   | `number` | 1-based page number                                                     |
| `boundingBox` | `object` | `{ x, y, width, height }` in points from top-left                       |
| `dataPath`    | `string` | JSONPath to the value in taxpayer data (e.g. `$.taxpayer.identity.ssn`) |
| `renderer`    | `object` | `{ type, properties }` — see Supported Renderers                        |


Example field:

```json
{
  "fieldId": "page1_primary_first_name",
  "description": "Your first name and middle initial",
  "pageIndex": 1,
  "boundingBox": { "x": 36.0, "y": 680.5, "width": 180.0, "height": 12.0 },
  "dataPath": "$.taxpayer.identity.firstName",
  "renderer": {
    "type": "TEXT",
    "properties": {
      "fontFamily": "Helvetica",
      "fontSize": 9,
      "alignment": "LEFT",
      "transform": "UPPERCASE",
      "overflowStrategy": "SCALE_DOWN"
    }
  }
}
```

↓

## Supported Renderers

Defined in `schema/renderer.schema.ts`.


| Type                | Use case                                                                                                           |
| ------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `TEXT`              | Single-line strings — names, addresses. Supports alignment, case transform, overflow scaling/truncation, rotation. |
| `TEXT_MULTILINE`    | Wrapped text blocks — supplemental information. Supports line height, max lines, rotation.                         |
| `CHARACTER_GRID`    | Fixed-width digit boxes — SSN, EIN, routing numbers. Strips separators (e.g. `-`) before placement.                |
| `MASKED_TEXT`       | Redacted output on client copies — shows last *n* characters, masks the rest (e.g. `***-**-1234`).                 |
| `CHECKBOX`          | Direct value match — marks `X` when data equals `triggerValue`.                                                    |
| `COMPUTED_CHECKBOX` | Logic-based marks — e.g. check when array length exceeds a threshold.                                              |
| `CURRENCY`          | Tax line amounts — decimal formatting, optional blank zeros, negative as minus or parentheses.                     |
| `DATE`              | Date fields — converts ISO / `YYYY-MM-DD` / timestamp input to `MM/DD/YYYY` (IRS standard).                        |


All text-based renderers support optional `rotation` of 90°, 180°, or 270°.

↓

## Rendering Flow

1. **Load annotation** — Read the form JSON for the target `templateId` and tax year.
2. **Fetch template PDF** — Download or load the official PDF from `metadata.sourcePdfUrl`.
3. **Load taxpayer data** — Read the data file (e.g. `data/user1.json`) whose structure matches the annotation's `dataPath` references.
4. **Iterate fields** — For each entry in `fields`:
  - Resolve `dataPath` against taxpayer data to get the raw value.
  - Select the page indicated by `pageIndex`.
  - Dispatch to the renderer matching `renderer.type`.
  - Apply `renderer.properties` (font, alignment, formatting rules) within `boundingBox`.
5. **Output** — Write the composited PDF with all field values rendered at their annotated coordinates.

The PDF printer service (`service/pdf-printer.service.ts`) is the intended home for steps 2–5.

↓

## Example

**Annotation** (`forms/irs-1040-2025.json`) defines seven fields across two pages — first name, SSN grid, filing status checkbox, dependents overflow checkbox, W-2 wages, total tax, and signature date.

**Data** (`data/user1.json`) provides matching values:

```json
{
  "taxYear": 2025,
  "templateId": "IRS-1040-2025",
  "taxpayer": {
    "identity": {
      "firstName": "Jane",
      "lastName": "Doe",
      "ssn": "999887777"
    },
    "filingStatus": "SINGLE",
    "dependents": [ /* 2 children */ ],
    "financials": {
      "income": { "w2WagesTotal": 85000.00 },
      "liabilities": { "totalTax": 12450.75 }
    },
    "filingMetadata": {
      "signatureDate": "2026-04-15"
    }
  }
}
```

**Expected rendering behavior:**


| Field               | Renderer                   | Result                                 |
| ------------------- | -------------------------- | -------------------------------------- |
| First name          | `TEXT` + `UPPERCASE`       | `JANE` in the name box                 |
| SSN                 | `CHARACTER_GRID` (9 cells) | `9 9 9 8 8 7 7 7 7` across digit boxes |
| Filing status       | `CHECKBOX` (`SINGLE`)      | `X` in the Single checkbox             |
| Dependents overflow | `COMPUTED_CHECKBOX` (> 4)  | Unchecked (only 2 dependents)          |
| W-2 wages           | `CURRENCY`                 | `85000.00` right-aligned               |
| Total tax           | `CURRENCY`                 | `12450.75` right-aligned               |
| Signature date      | `DATE`                     | `04/15/2026`                           |


↓

## Future Improvements

### Rendering Engine

- Plugin-based renderer registry for custom field types (QR codes, signatures, images).

### Annotation Model

- Template inheritance allowing yearly IRS forms to inherit from previous versions and only override changed fields.

### Tooling

- Visual annotation editor for creating field coordinates directly on PDFs.

