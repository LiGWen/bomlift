export interface UseCaseSection {
  h2: string;
  paras: string[];
  bullets?: string[];
}

export interface UseCase {
  slug: string;
  title: string;
  h1: string;
  metaDescription: string;
  kicker: string;
  intro: string;
  sample: string;
  sampleLabel: string;
  sections: UseCaseSection[];
  closing: string;
}

export const USE_CASES: UseCase[] = [
  {
    slug: "bom-pdf-to-excel",
    title: "BOM PDF to Excel — multi-page bills of materials without retyping",
    h1: "BOM PDF to Excel, including the pages nobody wants to retype.",
    metaDescription:
      "Convert a multi-page bill of materials from a PDF spec sheet into an Excel-ready table. Repeated headers removed, pages stitched, qty × price checked.",
    kicker: "Hardware buying · assembly BOMs",
    intro:
      "An assembly BOM is rarely one page. Page 1 carries the electrical summary, page 2 continues the parts list, the header row repeats, every page prints its own subtotal, and a footer sits under both. Copy-pasting that into Excel is how part numbers get transposed and quantities get doubled.",
    sample: "nx-240-connector-bom.pdf",
    sampleLabel: "NX-240 connector BOM (2 pages)",
    sections: [
      {
        h2: "What BOMLift does with a two-page BOM",
        paras: [
          "The parser reads every text item with its coordinates, rebuilds rows by baseline and columns by header anchors, then looks for tables that continue across a page break. When the second page repeats the same header labels, the rows are appended to the first table and the duplicated header is dropped — you get 13 line items, not 13 plus a header row pretending to be an item.",
        ],
        bullets: [
          "Repeated header rows removed before the table is finalised",
          "Each page's printed subtotal reconciled against that page's own rows",
          "Every line checked with qty × unit price = line total",
          "Pages recorded per row so you can trace any value back to its sheet",
        ],
      },
      {
        h2: "What the Excel export looks like",
        paras: [
          "Downloading XLSX gives you a styled Items sheet — frozen header, filters, numeric cells typed as numbers — plus a Summary sheet listing the source file, page count, confidence score and the full check log. Part numbers stay text so leading zeros survive.",
          "You can also fix cells directly in the browser before exporting: rename a column, patch a quantity, clear a flag. Your edits are what lands in the file.",
        ],
      },
    ],
    closing:
      "Try it on the bundled NX-240 BOM: two pages in, one stitched 13-line table out, with a reconciliation line for each page.",
  },
  {
    slug: "supplier-quote-pdf-to-csv",
    title: "Supplier quote PDF to CSV — right-aligned prices and decimal commas",
    h1: "Supplier quotes: right-aligned prices, decimal commas, totals that must add up.",
    metaDescription:
      "Extract quoted line items from supplier PDF quotes into CSV. Handles right-aligned numeric columns, European decimal commas, currency headers and total reconciliation.",
    kicker: "EMS quoting · purchasing",
    intro:
      "Quotes are where tables get weird. Prices are right-aligned so their left edges move with every digit width. European suppliers write 0,85 instead of 0.85. Currency lives in the column header — Unit (EUR) — and the total sits on its own line ten millimetres below the last row.",
    sample: "fx-7-relay-quote.pdf",
    sampleLabel: "FX-7 relay quote (EUR, right-aligned)",
    sections: [
      {
        h2: "Why generic PDF-to-CSV tools mangle quotes",
        paras: [
          "Most extractors assume a cell starts at the column's left edge. When numbers are right-aligned, each value starts at a different x position, so the tool either shifts the column or invents extra ones. BOMLift clusters identical right edges as well as left edges, which is what makes a right-aligned price column come out as one column.",
          "Decimal commas are parsed properly: 0,85 becomes 0.85, 1.234,56 becomes 1234.56. Amounts in brackets are treated as negative.",
        ],
      },
      {
        h2: "The quote gets audited, not just scraped",
        paras: [
          "For every quoted row that has quantity, unit price and line total, the three are multiplied and compared. A supplier quoting 4 × 0,41 = 1,80 is flagged amber on that row, and the check log says exactly which row and which numbers disagree. A second check sums the rows per page and compares them with the printed total — so a quote that does not foot is caught before it reaches your cost model.",
        ],
        bullets: [
          "Row-level mismatch flags with the arithmetic spelled out",
          "Printed total vs sum of line items, per page",
          "Duplicate part numbers listed with counts",
          "Rows without an MPN kept and marked, never dropped silently",
        ],
      },
    ],
    closing:
      "Open the bundled FX-7 quote to see one intentionally broken line total get caught, plus a duplicate and a missing MPN.",
  },
  {
    slug: "connector-datasheet-extraction",
    title: "Connector and module datasheet tables to CSV",
    h1: "Connector datasheets: pull the parts table out of the marketing.",
    metaDescription:
      "Extract pin counts, part numbers, quantities and package data from connector and module datasheet PDFs into structured CSV or JSON.",
    kicker: "Component engineering · sourcing",
    intro:
      "Datasheets bury a small ordered table inside a large designed document: header band at the top, notes at the bottom, a title on top of the table, and the grid itself either fully ruled or held together by whitespace alone. The table is the only structured thing on the page, and it is exactly what you need for a comparison sheet.",
    sample: "pv-9-inverter-rfq.pdf",
    sampleLabel: "PV-9 part list (borderless, wrapped descriptions)",
    sections: [
      {
        h2: "Borderless tables are a first-class case",
        paras: [
          "When there are no lines, BOMLift uses the header labels as column anchors and assigns every token to the column whose anchor it starts at — or whose right edge it ends on. Wrapped description lines that leave the other columns blank are merged into the row above instead of showing up as items with only a description and no part number.",
          "Generators love to glue a narrow package column to the quantity next to it. BOMLift detects the glued token, checks where the column boundary should be under the header anchors and splits the cells back apart.",
        ],
      },
      {
        h2: "Structured JSON for your own pipeline",
        paras: [
          "Every column is typed and given a role — part, description, qty, unit price, total, package — and the JSON export carries rows, flags, pages, confidence and the check log. That makes it easy to feed into an ERP import, a comparison spreadsheet or a parametric search script instead of scraping CSV headers that change with every supplier.",
        ],
        bullets: [
          "Column roles detected in English, German, Spanish, French and Chinese",
          "Merged wrapped descriptions folded back into their item row",
          "Scanned datasheets flagged as scanned rather than guessed at",
          "Confidence score and check log included in the JSON",
        ],
      },
    ],
    closing:
      "The PV-9 sample is borderless with wrapped descriptions and a squeezed package column — a good stress test for any extractor.",
  },
  {
    slug: "packing-list-to-csv",
    title: "Packing list PDF to CSV — short kits without the manual typing",
    h1: "Packing lists and hardware kits: short tables, still not worth typing.",
    metaDescription:
      "Turn packing lists and hardware kit tables from PDFs into CSV or JSON. Four-column tables, SKUs and quantities extracted cleanly.",
    kicker: "Logistics · kitting · receiving",
    intro:
      "A packing list is small enough that people keep typing it, and repetitive enough that they keep making mistakes. SKUs with leading zeros, a quantity column wedged between two text columns, weights with one decimal. It is a five-minute job that should be a five-second one.",
    sample: "br-3-hardware-kit.pdf",
    sampleLabel: "BR-3 enclosure hardware kit",
    sections: [
      {
        h2: "Clean output for receiving and stock checks",
        paras: [
          "SKUs and quantities are detected by role, not by column position: the first column is recognised as the part number, the description column as text, the quantity column as right-aligned numbers. Export as CSV with a UTF-8 BOM and Excel opens it with leading zeros intact and non-English descriptions unbroken.",
        ],
        bullets: [
          "CSV ready to paste into receiving, MRP or a stock check sheet",
          "Numbers exported as numbers in XLSX, part numbers kept as text",
          "Works on kits with as few as two rows",
        ],
      },
      {
        h2: "Built for the boring middle of the day",
        paras: [
          "The free plan covers 10 pages a month, which is a lot of packing lists. There is no account to create, no upload folder to clean out afterwards, and the file is gone when the response is returned. If you are processing supplier documents all day, Pro raises the ceiling to 500 pages and adds the styled Excel workbook with a summary sheet.",
        ],
      },
    ],
    closing: "Open the BR-3 kit sample and watch a four-column packing list come out as rows you can trust.",
  },
];

export function getUseCase(slug: string): UseCase | undefined {
  return USE_CASES.find((u) => u.slug === slug);
}
