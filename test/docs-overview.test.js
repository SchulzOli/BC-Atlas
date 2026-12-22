// What the pages say about what is there and what it is for: the words of the
// source (summaries, captions, tooltips, app.json, the README of an app), for a
// repository with one app and for one with many.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { buildLayers } from "../src/app/layers.js";
import { layersProfile } from "../src/app/layers-profile.js";
import { firstSentence, table } from "../src/app/page-text.js";
import { Workspace } from "../src/app/workspace.js";

/** Runs with a folder that holds these files; an app.json is given as an object. */
async function withProject(files, run) {
  const folder = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-overview-"));
  try {
    for (const [file, content] of Object.entries(files)) {
      mkdirSync(path.dirname(path.join(folder, file)), { recursive: true });
      writeFileSync(path.join(folder, file), typeof content === "string" ? content : JSON.stringify(content));
    }
    return await run(folder);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
const build = (folder, options = {}) => buildLayers(new Workspace(folder, {}, { live: false }), { pictures: "none", ...options });
const app = (id, name, more = {}) => ({ id: `00000000-0000-0000-0000-00000000000${id}`, name, publisher: "Test", version: "1.0.0.0", ...more });
const uses = (id, name) => ({ id: `00000000-0000-0000-0000-00000000000${id}`, name, publisher: "Test", version: "1.0.0.0" });
/** The body of a section of a page. */
const section = (text, title) => text.split(`\n## ${title}\n`)[1]?.split(/\n## |\n_Generated/u)[0].trim();

const LOANS = `/// <summary>A device someone borrows. It has to come back.</summary>
table 50100 "Loan"
{
    Caption = 'Device Loan';
    fields
    {
        field(1; "No."; Code[20]) { }
        field(2; "Device No."; Code[20]) { TableRelation = Device; ToolTip = 'Specifies the device | with a <pipe>.'; }
        field(3; State; Enum "Loan State") { Caption = 'Where it is'; }
        field(4; Days; Integer) { FieldClass = FlowField; CalcFormula = count("Loan" where("No." = field("No."))); }
        field(5; Old; Boolean) { ObsoleteState = Pending; ObsoleteReason = 'Use State'; }
    }
    keys { key(PK; "No.") { } }
}
enum 50100 "Loan State"
{
    value(0; Open) { }
    value(1; Back) { Caption = 'Is back'; }
}
page 50100 "Loans"
{
    PageType = List;
    SourceTable = Loan;
    UsageCategory = Lists;
    AboutText = 'Here you see who has which device.';
    layout { area(Content) { repeater(R) {
        field("Device No."; Rec."Device No.") { }
        field(State; Rec.State) { ToolTip = 'Specifies the state, on the page.'; }
    } } }
}
codeunit 50100 "Loan Mgt."
{
    /// <summary>Takes a device back. Fails when it is not out.</summary>
    procedure TakeBack(var Loan: Record Loan)
    begin
        Loan.Modify();
    end;

    procedure Undocumented()
    begin
    end;
}
`;

test("the pages say what each part is for, in the words of the source", () => withProject({
  // A byte order mark, as the AL tools write it.
  "app.json": `\uFEFF${JSON.stringify(app(1, "Lending", { brief: "Lends devices.", description: "Lends devices to employees. Knows who has what.", idRanges: [{ from: 50100, to: 50149 }] }))}`,
  "src/Loans.al": LOANS
}, async (folder) => {
  const { files } = await build(folder);
  const loan = files.get("objects/table-50100-loan.md");
  assert.match(loan, /\n\nA device someone borrows\. It has to come back\.\n\nThe table Loan /u);
  assert.match(loan, /\| Caption \| Device Loan \|/u);
  assert.equal(section(loan, "Fields"), [
    "| No. | Field | Type | Caption | Purpose | Notes |",
    "| ---: | --- | --- | --- | --- | --- |",
    "| 1 | No. | `Code[20]` |  |  | primary key |",
    "| 2 | Device No. | `Code[20]` |  | Specifies the device \\| with a &lt;pipe>. | from `Device` |",
    "| 3 | State | `Enum \"Loan State\"` | Where it is |  |  |",
    "| 4 | Days | `Integer` |  |  | calculated: `count(\"Loan\" where(\"No.\" = field(\"No.\")))` |",
    "| 5 | Old | `Boolean` |  |  | obsolete (pending): Use State |"
  ].join("\n"));
  assert.equal(section(files.get("objects/enum-50100-loan-state.md"), "Values"), "| No. | Value | Caption |\n| ---: | --- | --- |\n| 0 | Open |  |\n| 1 | Back | Is back |");
  // A page has the text of its teaching tip, and a field without words of its own the ones of the table.
  const page = files.get("objects/page-50100-loans.md");
  assert.match(page, /\n\nHere you see who has which device\.\n\n/u);
  assert.equal(section(page, "Fields"), "| Field | Caption | Purpose |\n| --- | --- | --- |\n| Device No. |  | Specifies the device \\| with a &lt;pipe>. |\n| State | Where it is | Specifies the state, on the page. |");
  // A procedure has its summary, and a column with nothing in it is left out.
  assert.match(files.get("objects/codeunit-50100-loan-mgt.md"), /\| `procedure TakeBack\(var Loan: Record Loan\)` \| Takes a device back\. Fails when it is not out\. \| procedure \|/u);
  // A list has room for the first sentence.
  const own = files.get("apps/lending.md");
  assert.match(own, /\n\nLends devices\.\n\nLends devices to employees\. Knows who has what\.\n\nThe app Lending /u);
  assert.match(own, /\| \[Loan\]\(\.\.\/objects\/table-50100-loan\.md\) \| A device someone borrows\. \| table \|/u);
  assert.match(files.get("README.md"), /\| \[Lending\]\(apps\/lending\.md\) \| Lends devices\. \| 1\.0\.0\.0 \|/u);
}));

test("a table leaves out a column that says nothing, and a sentence ends where it ends", () => {
  assert.equal(table(["A", "B?", "C:?"], [["1", "", 2], ["3", undefined, 0]]), "| A | C |\n| --- | ---: |\n| 1 | 2 |\n| 3 | 0 |");
  assert.equal(table(["A"], []), "");
  assert.equal(firstSentence("Posts, e.g. Orders. Then stops."), "Posts, e.g. Orders.");
  assert.equal(firstSentence("Bucht z. B. Belege. Danach nichts."), "Bucht z. B. Belege.");
  assert.equal(firstSentence("Version 1.2 only"), "Version 1.2 only");
  assert.equal(firstSentence(undefined), "");
  assert.equal(firstSentence(`${"word ".repeat(50)}end`).at(-1), "…");
});
