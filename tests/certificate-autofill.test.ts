import test from "node:test";
import assert from "node:assert/strict";
import { certificatePrefill, extractLabelledPages } from "../server/extraction";
import { applyImportedFields } from "../components/admin/import-fields";
import { gemstones } from "../data/gemstones";
import type { RecordGem } from "../server/storage";

const asForm = (changes: Partial<RecordGem> = {}): RecordGem => ({
  ...gemstones[0],
  name: "",
  weight: "",
  colour: "",
  origin: "",
  cut: "",
  family: "",
  treatment: null,
  productType: "Gemstone",
  publicationStatus: "Draft",
  attributes: {},
  extractionJobs: [],
  ...changes,
});
const read = (text: string, confidence?: number) =>
  certificatePrefill(
    extractLabelledPages([{ page: 1, text, confidence }]).fields,
  );

test("certificate text fills real editable fields and preserves existing input on retries", () => {
  const fields = read(
    [
      "GEMSTONE IDENTIFICATION REPORT",
      "Identification: Blue Sapphire",
      "Colour: Blue   Carat Weight: 2.035 cts.",
      "Species: Corundum",
      "Mineral family: Corundum",
      "Category: Loose stone",
      "Measurements: 8 x 5 mm",
      "Laboratory: Fixture laboratory",
      "Report No.: QA-014",
      "Treatment: Not stated",
      "Customer: Private test name",
    ].join("\n"),
  );
  const first = applyImportedFields(
    asForm({ colour: "Colour entered by staff" }),
    fields,
    "scan-1",
    true,
  );
  assert.equal(first.name, "Blue Sapphire");
  assert.equal(first.colour, "Colour entered by staff");
  assert.equal(first.weight, "2.035");
  assert.equal(first.category, "Loose stone");
  assert.equal(first.attributes?.Species, "Corundum");
  assert.equal(first.attributes?.Dimensions, "8 x 5 mm");
  assert.equal(first.attributes?.["Mineral family"], "Corundum");
  assert.equal(first.laboratory, "Fixture laboratory");
  assert.equal(first.reportNumber, "QA-014");
  assert.equal(first.treatment, null);
  assert.equal(first.attributes?.Customer, undefined);
  assert.deepEqual(first.extractionJobs, ["scan-1"]);
  assert.equal(applyImportedFields(first, fields, "scan-1", true), first);
  assert.equal(first.publicationStatus, "Draft");
  assert.equal(
    applyImportedFields(first, { colour: "Checked blue" }, "scan-1", false)
      .colour,
    "Checked blue",
  );
});

test("uncertain scans, conflicting measurements, unlabeled units and separate stones stay out of automatic product values", () => {
  assert.deepEqual(Object.keys(read("Colour: Blue", 41)), []);
  assert.equal(read("Weight: 2.0 ct\nCarat weight: 2.8 ct").weight, undefined);
  assert.equal(read("Weight: 2.0 g").weight, undefined);
  assert.equal(read("Weight: 2.0").weight, undefined);
  assert.equal(read("Weight: 2.0\nWeight unit: ct").weight, "2.0");
  assert.equal(read("Weight: 2.0 ct\nWeight unit: g").weight, undefined);
  assert.equal(read("Weight (ct): 2.0").weight, "2.0");
  assert.equal(read("Name: Example Customer").name, undefined);
  assert.equal(
    read("Stone 1\nColour: Blue\nStone 2\nColour: Red").colour,
    undefined,
  );
  assert.equal(
    read("Identification: Ruby\nIdentification: Sapphire\nSpecies: Corundum")
      .specimenName,
    undefined,
  );
  const variety = read("Variety: Sapphire\nColour: Blue");
  assert.equal(
    applyImportedFields(asForm(), variety, "scan-2", true).name,
    "Sapphire",
  );
  assert.equal(
    applyImportedFields(
      asForm({ productType: "Fine Jewellery" }),
      variety,
      "scan-2",
      true,
    ).name,
    "",
  );
});
