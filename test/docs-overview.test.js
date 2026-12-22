// What the pages say about what is there and what it is for: the words of the
// source (summaries, captions, tooltips, app.json, the README of an app), for a
// repository with one app and for one with many.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { buildLayers } from "../src/app/layers.js";
import { layersProfile, parsePage } from "../src/app/layers-profile.js";
import { firstSentence, table } from "../src/app/page-text.js";
import { embedReadme, firstParagraph } from "../src/app/readme.js";
import { isTestApp, shareText } from "../src/coverage.js";
import { Workspace } from "../src/app/workspace.js";
import { syncDocs } from "../src/commands/docs.js";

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

/** Three apps: what others build on, what is built on it, and the tests of both in an app of their own. */
const SHOP = {
  "base/app.json": app(1, "Shop Base", { brief: "What a shop has." }),
  "base/src/Base.al": `table 50100 "SHP Shop" { fields { field(1; Code; Code[10]) { } } keys { key(PK; Code) { } } }
table 50101 "SHP Unused" { fields { field(1; Code; Code[10]) { } } }
interface "SHP Shipping" { procedure Ship(); }
enum 50100 "SHP Carrier" { Extensible = true; value(0; None) { } }
enum 50101 "SHP Fixed" { Extensible = false; value(0; None) { } }
codeunit 50100 "SHP Shop Mgt."
{
    procedure Open(var Shop: Record "SHP Shop") begin OnAfterOpen(); end;
    internal procedure Hidden() begin end;
    [IntegrationEvent(false, false)]
    local procedure OnAfterOpen() begin end;
    [InternalEvent(false)]
    local procedure OnInside() begin end;
}
codeunit 50101 "SHP Internal" { Access = Internal; procedure Secret() begin end; }
page 50100 "SHP Shops" { PageType = List; SourceTable = "SHP Shop"; UsageCategory = Lists; Caption = 'Shops'; }
page 50101 "SHP Shop API" { PageType = API; SourceTable = "SHP Shop"; APIPublisher = 'contoso'; APIGroup = 'shop'; APIVersion = 'v1.0', 'v2.0'; EntityName = 'shop'; EntitySetName = 'shops'; }
page 50102 "SHP Shop Part" { PageType = ListPart; SourceTable = "SHP Shop"; }
`,
  "web/app.json": app(2, "Shop Web", { dependencies: [uses(1, "Shop Base")] }),
  "web/src/Web.al": `tableextension 50200 "SHW Shop" extends "SHP Shop" { fields { field(50200; Url; Text[100]) { } } }
tableextension 50201 "SHW Customer" extends Customer { fields { field(50200; Url; Text[100]) { } } }
codeunit 50200 "SHW Web"
{
    [EventSubscriber(ObjectType::Codeunit, Codeunit::"SHP Shop Mgt.", 'OnAfterOpen', '', false, false)]
    local procedure AfterOpen() begin end;
}
`,
  "test/app.json": app(3, "Shop Tests", { dependencies: [uses(1, "Shop Base"), uses(2, "Shop Web")] }),
  "test/src/Tests.al": `codeunit 50300 "SHT Shop Tests"
{
    Subtype = Test;
    [Test]
    procedure Opens()
    var Shop: Record "SHP Shop"; Mgt: Codeunit "SHP Shop Mgt.";
    begin Mgt.Open(Shop); end;
}
`
};

test("the page of an app is its profile: where to start, its data, what it offers, and what it changes", () => withProject(SHOP, async (folder) => {
  const { files } = await build(folder);
  const base = files.get("apps/shop-base.md");
  // Only what the search finds: not the part, not the API.
  assert.equal(section(base, "Entry points").split("\n\n")[1], "| Object | Type | Caption | Category |\n| --- | --- | --- | --- |\n| [SHP Shops](../objects/page-50100-shp-shops.md) | page | Shops | Lists |");
  // The most used first, with the apps that use it.
  const data = section(base, "Data").split("\n");
  assert.equal(data[4], "| [SHP Shop](../objects/table-50100-shp-shop.md) | 1 | 6 | [Shop Tests](shop-tests.md), [Shop Web](shop-web.md) |");
  assert.match(data[5], /^\| \[SHP Unused\]/u);
  const offers = section(base, "For other apps");
  assert.match(offers, /### APIs\n\n\| Object \| Address \|\n.+\n\| \[SHP Shop API\]\(.+\) \| `\/api\/contoso\/shop\/v1\.0, v2\.0\/shops` \|/u);
  assert.match(offers, /### Events\n\n.+\n.+\n\| \[SHP Shop Mgt\.\]\(.+?\) \| `OnAfterOpen` \| /u);
  assert.match(offers, /\[SHP Carrier\]/u);
  // What is internal is nothing another app can use.
  assert.doesNotMatch(offers, /SHP Internal|SHP Fixed|Hidden|OnInside/u);
  assert.equal(section(base, "Extends"), undefined);

  const web = files.get("apps/shop-web.md");
  assert.match(section(web, "Extends"), /\| \[?SHP Shop\]?.* \| table \| \[Shop Base\]\(shop-base\.md\) \| \[SHW Shop\]/u);
  assert.match(section(web, "Extends"), /\| Customer \| table \| .+ \| \[SHW Customer\]/u);
  assert.equal(section(web, "Data"), undefined, "a section with nothing to say is left out");
  // An app of tests offers nothing.
  assert.equal(section(files.get("apps/shop-tests.md"), "For other apps"), undefined);
  assert.match(base, /\| Folder \| `base` \|/u);
}));

test("a long table of the profile names the first, and says how many more there are", () => withProject({
  "app.json": app(1, "Many"),
  "Many.al": Array.from({ length: 30 }, (_, at) => `table ${50100 + at} "Many ${at}" { fields { field(1; Code; Code[10]) { } } }`).join("\n")
}, async (folder) => {
  const many = (await build(folder)).files.get("apps/many.md");
  assert.equal(section(many, "Data").match(/^\| \[/gmu).length, 25);
  assert.match(many, /\n\nAnd 5 more, in \[Objects\]\(#objects\)\.\n/u);
  const german = (await build(folder, { profile: layersProfile({ language: "de" }) })).files.get("apps/many.md");
  assert.match(german, /\n\nUnd 5 weitere, unter \[Objekte\]\(#objekte\)\.\n/u);
  assert.match(german, /\n## Daten\n\nDie Tabellen der App, die meistverwendeten zuerst\.\n/u);
}));

test("the README of an app is a part of its page, and its links lead to the same places", () => withProject({
  ...SHOP,
  "README.md": "[![build](https://example.com/b.svg)](https://example.com)\n\nThe *shop* of [Contoso](https://example.com), in three apps. More text.\n",
  "base/app.json": app(1, "Shop Base"),
  "base/README.md": [
    "---", "layout: page", "---", "<!-- a note", "of the team -->", "Shop Base", "=========", "", "Opens shops. Closes none.", "",
    "## Objects", "", "See [how](docs/how.md#why), ![a picture](img/a.png \"A\"), [the web](../web/README.md), [code](../web), [out](https://example.com/x.md), and `[no](link.md)`.", "",
    "| Type | Value |", "| --- | --- |", "| a | b |", "", "~~~al", "## no heading", "[no](link.md)", "~~~", "", "#### Deep", "", "<img src=\"img/b.png\">", "", "[ref]: docs/ref.md", "", "```", "never closed"
  ].join("\r\n"),
  "web/README.md": "_Generated by BC Atlas from the AL source. Do not edit; run `bca docs` again._\n"
}, async (folder) => {
  const { files } = await build(folder);
  const page = files.get("apps/shop-base.md");
  assert.equal(parsePage(page, "app").sections.find(({ title }) => title === "About").body, [
    "Opens shops. Closes none.", "", "### Objects", "",
    "See [how](../../../base/docs/how.md#why), ![a picture](../../../base/img/a.png \"A\"), [the web](shop-web.md), [code](shop-web.md), [out](https://example.com/x.md), and `[no](link.md)`.", "",
    "| Type | Value |", "| --- | --- |", "| a | b |", "", "~~~al", "## no heading", "[no](link.md)", "~~~", "", "##### Deep", "", "<img src=\"../../../base/img/b.png\">", "", "[ref]: ../../../base/docs/ref.md", "", "```", "never closed", "```"
  ].join("\n"));
  // What follows is there, also after a fence nobody closed.
  assert.ok(section(page, "Entry points") && section(page, "Objects"));
  // Without a brief, the list says how the README begins; the first page how the one of the repository does.
  const start = files.get("README.md");
  assert.match(start, /\| \[Shop Base\]\(apps\/shop-base\.md\) \| Opens shops\. \|/u);
  assert.match(start, /\n\nThe shop of Contoso, in three apps\. More text\.\n\n/u);
  assert.match(start, /\| README \| the repository, Shop Base \|/u, "a README bca docs wrote is none of the team");
  assert.equal(section(files.get("apps/shop-web.md"), "About"), undefined);

  // Somewhere else, under another name, in German: the links follow, and the words of the team stay.
  const other = (await build(folder, { output: path.join(folder, "wiki"), profile: layersProfile({ language: "de", names: { apps: "a/b/{name}.md" } }) })).files.get("a/b/shop-base.md");
  assert.match(other, /\n## Über die App\n\nOpens shops/u);
  assert.match(other, /\[how\]\(\.\.\/\.\.\/\.\.\/base\/docs\/how\.md#why\).+\[the web\]\(shop-web\.md\)/u);
  assert.match(other, /\n\| Type \| Value \|\n/u);
  // And a profile leaves the section out.
  assert.equal(section((await build(folder, { profile: layersProfile({ sections: { app: ["Objects"] } }) })).files.get("apps/shop-base.md"), "About"), undefined);
}));

test("bca docs into the folder of the app does not read back what it wrote", () => withProject({
  "app.json": app(1, "Lending"), "src/Loans.al": LOANS
}, async (folder) => {
  assert.equal((await syncDocs(folder, { output: folder, pictures: "none" })).inSync, true);
  assert.equal((await syncDocs(folder, { output: folder, pictures: "none", check: true })).inSync, true);
  // A README of the team is a source: when it changes, the pages are behind.
  const docs = path.join(folder, "docs", "atlas");
  await syncDocs(folder, { output: docs, pictures: "none" });
  writeFileSync(path.join(folder, "README.md"), "# Lending\n\nWho has what.\n");
  const behind = await syncDocs(folder, { output: docs, pictures: "none", check: true });
  assert.deepEqual([behind.inSync, behind.changed.sort()], [false, ["README.md", "apps/lending.md"]]);
}));

test("the first page leads with the apps, and says how much of each is documented", () => withProject(SHOP, async (folder) => {
  const { files } = await build(folder);
  const start = files.get("README.md");
  // An app of tests comes last, says what it tests, and is no app to document.
  assert.deepEqual([...section(start, "Apps").matchAll(/^\| \[([^\]]+)\]\([^)]+\) \| ([^|]*) \|/gmu)].map(([, name, purpose]) => [name, purpose]),
    [["Shop Base", "What a shop has."], ["Shop Web", ""], ["Shop Tests", "Tests of Shop Base, Shop Web."]]);
  const shares = section(start, "Documentation");
  assert.match(shares, /\| \[Shop Base\]\(apps\/shop-base\.md\) \| 0 of 10 \(0%\) \| 0 of 2 \(0%\) \|/u);
  assert.match(shares, /\| \*\*All\*\* \| 0 of 13 \(0%\) \|/u);
  assert.doesNotMatch(shares, /Shop Tests/u);
  assert.match(section(files.get("apps/shop-base.md"), "Documentation"), /Describe first, .+: \[table 50100 SHP Shop\]/u);
  assert.equal(section(files.get("apps/shop-tests.md"), "Documentation"), undefined);

  // Every object of every app on one page, by its name: the affix of an app does not sort.
  const index = files.get("objects.md");
  assert.match(index, /\n14 objects in 3 apps, by name without the affix \(SHP, SHW\)\.\n/u);
  assert.ok(index.indexOf("[SHP Carrier]") < index.indexOf("[SHW Customer]") && index.indexOf("[SHW Customer]") < index.indexOf("[SHP Fixed]"));
  assert.match(index, /\| \[SHW Web\]\(objects\/codeunit-50200-shw-web\.md\) \| codeunit \| 50200 \| \[Shop Web\]\(apps\/shop-web\.md\) \|/u);

  // In German, and with a section renamed.
  const german = (await build(folder, { profile: layersProfile({ language: "de", titles: { Documentation: "Doku" } }) })).files.get("README.md");
  assert.match(german, /\[Doku\]\(#doku\) \|/u);
  assert.match(german, /\| 0 von 10 \(0%\) \| 0 von 2 \(0%\) \|/u);

  // The lists can be left out: what named them is text.
  const bare = (await build(folder, { profile: layersProfile({ pages: { index: false, map: false } }) })).files;
  assert.ok(!bare.has("objects.md") && !bare.has("views.md"));
  assert.match(bare.get("README.md"), /\| change it \| All objects, Views and stories \|/u);
}));

test("a long list of objects is cut by letter, and one app has its namespaces on the first page", () => withProject({
  "app.json": app(1, "Many"),
  "Many.al": `namespace Many.Things;\n${Array.from({ length: 60 }, (_, at) => `table ${50100 + at} "XYZ ${at % 2 ? "Äpfel" : "Birne"} ${at}" { fields { field(1; Code; Code[10]) { } } }`).join("\n")}`
}, async (folder) => {
  const { files } = await build(folder);
  assert.match(files.get("objects.md"), /\n60 objects, by name without the affix \(XYZ\)\.\n\n## Objects\n\n\[A\]\(#a\) · \[B\]\(#b\)\n\n### A\n\n\| Object \| Type \| ID \| Namespace \|/u);
  assert.match(files.get("README.md"), /\n## Namespaces\n\n\| Namespace \| App \|/u);
}));

test("a share is never rounded up to all, and an app that has tests is not an app of tests", () => {
  assert.equal(shareText({ documented: 199, total: 200 }), "199 of 200 (99%)");
  assert.equal(shareText({ documented: 0, total: 0 }), "");
  const codeunit = (subtype) => ({ type: "codeunit", metadata: { subtype } });
  const page = { type: "page", metadata: {} };
  assert.equal(isTestApp("Shop", [page, codeunit("Test")]), false);
  assert.equal(isTestApp("Shop Test", [page, codeunit("Test")]), true, "with a page to test with");
  assert.equal(isTestApp("Shop Quality", [codeunit("Test"), codeunit()]), true);
  assert.equal(isTestApp("Test Management", [page, codeunit()]), false, "a name alone is not enough");
});

test("a README keeps no comment, also not one that is left when another is cut out", () => {
  assert.equal(firstParagraph("One <!-- a --> two <!-- b --> three.\n"), "One two three.");
  assert.equal(firstParagraph("One <!<!-- a -->-- b --> two <!-- c\nd --> three.\n"), "One two three.");
  assert.doesNotMatch(embedReadme("Text <!<!-- a -->-- b\nhidden", { folder: "/p", page: "/p/x.md" }), /<!--|hidden/u);
});
