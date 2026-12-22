// The pages about one side of an app (src/app/topics.js), and what they read
// from the code (src/knowledge/): data, flows, permissions, operations, what is
// public, and what could be cleaner, over a repository with several apps.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { analyze } from "../src/analyzer.js";
import { buildLayers } from "../src/app/layers.js";
import { layersProfile } from "../src/app/layers-profile.js";
import { Workspace } from "../src/app/workspace.js";
import { codeIndex } from "../src/knowledge/code-index.js";
import { fieldWriters } from "../src/knowledge/data-model.js";
import { flowReader } from "../src/knowledge/flows.js";
import { copies, misplaced, pageLogic, sharedHomes, splits } from "../src/knowledge/refactoring.js";
import { resolveModel } from "../src/resolver.js";

const id = (number) => `00000000-0000-0000-0000-00000000000${number}`;
const app = (number, name, ...dependencies) => ({ id: id(number), name, publisher: "Test", version: "1.0.0.0", dependencies: dependencies.map(([of, called]) => ({ id: id(of), name: called, publisher: "Test", version: "1.0.0.0" })) });

/** A routine with the same statements under other names of its variables. */
const checksum = (name, text, total) => `    ${name}(${text}: Text): Integer
    var
        ${total}: Integer;
        Position: Integer;
    begin
        if ${text} = '' then
            exit(0);
        ${total} := StrLen(${text}) * 7;
        for Position := 1 to StrLen(${text}) do
            ${total} := ${total} + Position * ${text}[Position];
        if ${total} > 100000 then
            ${total} := ${total} mod 99991;
        ${total} := ${total} * 31 + StrLen(${text});
        if ${total} < 0 then
            ${total} := -${total};
        exit(${total} mod 97);
    end;
`;
const filler = Array.from({ length: 14 }, (_, at) => `        Total := Total + ${at};`).join("\n");
const other = filler.replaceAll("Total + ", "2 * ");

const FILES = {
  "core/app.json": app(1, "Core"),
  "core/Core.al": `table 50000 "Core Setup"
{
    fields { field(1; "Primary Key"; Code[10]) { } field(2; "Service URL"; Text[250]) { } }
    keys { key(PK; "Primary Key") { } }
}
page 50000 "Core Setup"
{
    PageType = Card; SourceTable = "Core Setup";
    layout { area(Content) { field("Service URL"; Rec."Service URL") { } } }
}
table 50001 "Device"
{
    fields
    {
        field(1; "No."; Code[20]) { }
        field(2; State; Integer) { }
        field(3; Name; Text[50]) { }
    }
    keys { key(PK; "No.") { } }
    trigger OnModify()
    var
        Entry: Record "Device Entry";
    begin
        Entry.Insert();
    end;
}
table 50002 "Device Entry"
{
    fields { field(1; "Entry No."; Integer) { } field(2; "Device No."; Code[20]) { TableRelation = Device."No."; } }
    keys { key(PK; "Entry No.") { } }
}
codeunit 50000 "Device Mgt."
{
    procedure Release(var Device: Record Device)
    begin
        Device.State := 1;
        Device.Modify(true);
        OnAfterRelease(Device);
        Commit();
    end;

    internal procedure Hidden()
    begin
    end;

    [IntegrationEvent(false, false)]
    local procedure OnAfterRelease(var Device: Record Device)
    begin
    end;
}
codeunit 50001 "Rental Fee"
{
    procedure Fee(): Decimal
    begin
        exit(1);
    end;
}
codeunit 50002 "Core Install"
{
    Subtype = Install;
    trigger OnInstallAppPerCompany()
    var
        Setup: Record "Core Setup";
    begin
        Setup.Insert();
    end;
}
permissionset 50000 "Core Read" { Assignable = false; Permissions = tabledata Device = R, tabledata "Device Entry" = Ri; }
permissionset 50001 "Core Edit" { Assignable = true; IncludedPermissionSets = "Core Read"; Permissions = tabledata Device = IMD, codeunit "Device Mgt." = X; }
`,
  "sales/app.json": app(2, "Sales", [1, "Core"]),
  "sales/Sales.al": `tableextension 50100 "Sales Device" extends Device
{
    fields { field(50100; Price; Decimal) { } }
}
pageextension 50101 "Sales Setup" extends "Core Setup" { }
page 50100 "Device List"
{
    PageType = List; SourceTable = Device; UsageCategory = Lists;
    layout { area(Content) { repeater(R) { field(Name; Rec.Name) { } field(State; Rec.State) { Editable = false; } } } }
    actions { area(Processing) {
        action(Release) {
            Caption = 'Release it';
            trigger OnAction()
            var
                Mgt: Codeunit "Device Mgt.";
            begin
                Mgt.Release(Rec);
            end;
        }
        action(Book) {
            trigger OnAction()
            begin
                if Rec.State = 1 then
                    if Rec.Name <> '' then
                        if Rec.Price > 1 then
                            if Rec.Price < 9 then
                                if Rec."No." <> '' then
                                    Rec.State := 2;
                Rec.Modify();
            end;
        }
        action(Look) {
            trigger OnAction()
            begin
                Page.Run(Page::"Core Setup");
            end;
        }
    } }
}
codeunit 50100 "Sales Sync"
{
    TableNo = "Job Queue Entry";
    trigger OnRun()
    var
        Client: HttpClient;
        Response: HttpResponseMessage;
        Device: Record Device;
        AddressLbl: Label 'https://user:secret@api.example.com/devices?key=secret', Locked = true;
    begin
        Client.Get(AddressLbl, Response);
        IsolatedStorage.Set('Token', 'x');
        Session.LogMessage('SAL001', 'Synchronized', Verbosity::Normal, DataClassification::SystemMetadata, TelemetryScope::All, 'a', 'b');
        Device.ModifyAll(State, 3);
    end;

${checksum("procedure Checksum", "Input", "Sum")}}
codeunit 50101 "Two Things"
{
    procedure A1() begin A2(); end;
    local procedure A2() begin A3(); end;
    local procedure A3()
    var
        Total: Integer;
    begin
${filler}
${filler}
${filler}
    end;
    procedure B1() begin B2(); end;
    local procedure B2() begin B3(); end;
    local procedure B3()
    var
        Total: Integer;
    begin
${other}
${other}
${other}
    end;
}
`,
  "rental/app.json": app(3, "Rental", [1, "Core"]),
  "rental/Rental.al": `codeunit 50200 "Rental Mgt."
{
    [EventSubscriber(ObjectType::Codeunit, Codeunit::"Device Mgt.", 'OnAfterRelease', '', false, false)]
    local procedure WriteName(var Device: Record Device)
    begin
        Device.Validate(Name, 'Free');
        Device.Modify();
    end;

    procedure Fee(): Decimal
    var
        Rental: Codeunit "Rental Fee";
    begin
        exit(Rental.Fee());
    end;

${checksum("local procedure Hash", "Value", "Result")}}
codeunit 50201 "Rental Report"
{
    procedure Fee(): Decimal
    var
        Rental: Codeunit "Rental Fee";
    begin
        exit(Rental.Fee());
    end;
}
`,
  "test/app.json": app(4, "Core Test", [1, "Core"]),
  "test/Test.al": `codeunit 50300 "Device Test"
{
    Subtype = Test;
    [Test]
    procedure Releases()
    var
        Device: Record Device;
    begin
        Device.State := 9;
        Device.Modify();
    end;

${checksum("local procedure Copy", "Value", "Result")}}
`
};

let folder;
test.before(() => {
  folder = mkdtempSync(path.join(os.tmpdir(), "bc-atlas-topics-"));
  for (const [file, content] of Object.entries(FILES)) {
    mkdirSync(path.dirname(path.join(folder, file)), { recursive: true });
    writeFileSync(path.join(folder, file), typeof content === "string" ? content : JSON.stringify(content));
  }
});
test.after(() => rmSync(folder, { recursive: true, force: true }));

const build = (settings, options = {}) => buildLayers(new Workspace(folder, {}, { live: false }), { pictures: "none", ...(settings ? { profile: layersProfile(settings) } : {}), ...options });
const indexOf = async () => codeIndex(resolveModel(await analyze(folder)));
const section = (text, title) => text.split(`\n## ${title}\n`)[1]?.split(/\n## |\n_Generated/u)[0].trim();
/** The rows of the first table of a text, without the head, with links as their text. */
const rows = (text) => text.split("\n").filter((line) => line.startsWith("|")).slice(2).map((line) => line.replace(/\[([^\]]*)\]\([^)]*\)/gu, "$1").slice(2, -2).split(" | "));
/** Every link and picture of the pages leads to a file that is written. */
function assertLinks(files) {
  for (const [file, text] of files) {
    if (!file.endsWith(".md")) continue;
    for (const [, href] of text.matchAll(/\]\(([^)\s#]+)(?:#[^)]*)?\)/gu)) {
      if (!/^[a-z]+:/u.test(href)) assert.ok(files.has(path.posix.normalize(path.posix.join(path.posix.dirname(file), href))), `${file}: ${href}`);
    }
  }
}

test("each app has the topics it has something to say about, and a test app has none", async () => {
  const { files } = await build();
  const topics = [...files.keys()].filter((file) => /^apps\/.+\//u.test(file)).sort();
  assert.deepEqual(topics, ["core/data", "core/operations", "core/permissions", "core/refactoring", "core/visibility", "rental/flows", "rental/refactoring", "rental/visibility",
    "sales/data", "sales/flows", "sales/operations", "sales/refactoring", "sales/visibility"].map((name) => `apps/${name}.md`));
  assertLinks(files);
  assert.match(files.get("apps/core.md"), /\n## In depth\n\n\| Page \| Holds \|\n\| --- \| --- \|\n\| \[Data model\]\(core\/data\.md\) \|/u);
  assert.doesNotMatch(files.get("apps/core-test.md"), /## In depth/u);
  assert.match(files.get("apps/core/data.md"), /^# Data model: Core\n\n\[System\]\(\.\.\/\.\.\/README\.md\) › \[Core\]\(\.\.\/core\.md\) › Data model\n/u);
  assert.match(files.get("README.md"), /\| know its data, flows, and permissions \| In depth, on the page of each \[app\]\(#apps\) \|/u);
  // The same source gives the same files.
  assert.deepEqual([...(await build()).files], [...files]);
});

test("data: keys, relations, and what writes a field, in every app", async () => {
  const { files } = await build(undefined, { pictures: "auto" });
  const data = files.get("apps/core/data.md");
  assert.deepEqual(rows(section(data, "Tables")), [["Core Setup", "`Primary Key`", "", "Core Install"], ["Device", "`No.`", "", "Device List, Device Mgt., Rental Mgt., Sales Sync"], ["Device Entry", "`Entry No.`", "Device", "Device"]]);
  assert.deepEqual(rows(section(data, "Relations")), [["Device Entry", "`Device No.`", "Device", "`No.`"]]);
  assert.deepEqual(rows(section(data, "Written in many places")), [["Device", "`State`", "3", "Device List, Device Mgt., Sales Sync"]]);
  assert.match(files.get("apps/core/data.svg"), /PK No\./u);
  assert.deepEqual(rows(section(files.get("apps/sales/data.md"), "Extended tables")), [["Device", "Core", "Sales Device", "`Price`"]]);
  // A field nobody can edit on a page is not entered there, and a test writes nothing.
  assert.deepEqual(rows(section(files.get("objects/table-50001-device.md"), "Written by")), [["State", "Device List (`OnAction`), Device Mgt. (`Release`), Sales Sync (`OnRun`)", ""], ["Name", "Rental Mgt. (`WriteName`)", "Device List"]]);

  const index = await indexOf();
  const device = index.resolver.object("table", "Device");
  assert.deepEqual(fieldWriters(index)(device, "name").code.map(({ object, how }) => [object.name, how]), [["Rental Mgt.", "validates"]]);
});

test("flows: from an action over the apps, with events, triggers, and commits", async () => {
  const { files } = await build(undefined, { pictures: "auto" });
  const flows = files.get("apps/sales/flows.md");
  const release = flows.split("\n### Device List: Release\n")[1].split("\n### ")[0].split("\n## ")[0].replace(/\[([^\]]*)\]\([^)]*\)/gu, "$1");
  assert.match(release, /On: page Device List, "Release it"\./u);
  assert.equal(release.split("\n").filter((line) => /^ *- /u.test(line)).join("\n"), [
    "- calls `Release` in codeunit Device Mgt. (app Core)",
    "  - **modifies** Device, which runs `OnModify`",
    "    - **inserts** Device Entry",
    "  - raises `OnAfterRelease` of codeunit Device Mgt., heard by:",
    "    - `WriteName` in codeunit Rental Mgt. (app Rental)",
    "      - **modifies** Device",
    "  - **commits**"
  ].join("\n"));
  assert.ok(files.has("apps/sales/flows-1.svg"));
  // An action that only opens a page says nothing.
  assert.doesNotMatch(flows, /Device List: Look/u);
  assert.deepEqual(rows(section(flows, "Actions")).find(([name]) => name === "Device List: Release"), ["Device List: Release", "Device, Device Entry", "1", "Core, Rental"]);
  assert.match(section(flows, "In the background"), /On: codeunit \[Sales Sync\]\([^)]+\), the job queue\.\n\n!\[[^\n]+\n\n- calls an external service\n- \*\*modifies\*\*/u);
  assert.match(section(files.get("apps/rental/flows.md"), "Events of other apps"), /### Device Mgt\.: OnAfterRelease\n/u);

  const index = await indexOf();
  const { starts, flowFrom } = flowReader(index);
  const { actions } = starts(index.own);
  assert.deepEqual(flowFrom(actions.find(({ action }) => action === "Release").record).apps, ["Sales", "Core", "Rental"]);
});

test("permissions: what a set grants with the ones it includes, and the tables in none", async () => {
  const { files } = await build();
  const page = files.get("apps/core/permissions.md");
  assert.deepEqual(rows(section(page, "Permission sets")), [["Core Edit", "yes", "Core Read"], ["Core Read", "no", ""]]);
  assert.deepEqual(rows(section(page, "Tables")), [["Device", "RIMD", "R"], ["Device Entry", "Ri", "Ri"]]);
  assert.match(page, /\nIn no permission set: \[Core Setup\]\([^)]+\)\.\n/u);
  assert.deepEqual(rows(section(page, "Objects")), [["codeunit Device Mgt.", "X"]]);
});

test("operations: install, jobs, services, setup, storage, and telemetry, and no secret of an address", async () => {
  const { files } = await build();
  const sales = files.get("apps/sales/operations.md");
  assert.deepEqual(rows(section(sales, "Jobs")), [["Sales Sync", "the job queue"]]);
  assert.deepEqual(rows(section(sales, "External services")), [["codeunit Sales Sync", "`OnRun`", "`api.example.com`"]]);
  assert.deepEqual(rows(section(sales, "Isolated storage")), [["codeunit Sales Sync", "`OnRun`"]]);
  assert.deepEqual(rows(section(sales, "Telemetry")), [["`SAL001`", "Synchronized", "Sales Sync (`OnRun`)"]]);
  assert.doesNotMatch(sales, /secret|user:/u);
  const core = files.get("apps/core/operations.md");
  assert.deepEqual(rows(section(core, "Install and upgrade")), [["Core Install", "install", "`OnInstallAppPerCompany`", "Core Setup"]]);
  assert.deepEqual(rows(section(core, "Setup")), [["Core Setup", "Core Setup"]]);
});

test("visibility: what is public with the apps that use it, and what is internal", async () => {
  const { files } = await build();
  const page = files.get("apps/core/visibility.md");
  assert.deepEqual(rows(section(page, "Public")).find(([name]) => name === "Device Mgt."), ["Device Mgt.", "codeunit", "`Release`", "`OnAfterRelease`", "Rental, Sales"]);
  assert.deepEqual(rows(section(page, "Internal")), [["Device Mgt.", "codeunit", "`Hidden`", "0"]]);
});

test("refactoring: copies over apps with a place for them, what to split, what to move, and logic in pages", async () => {
  const index = await indexOf();
  const [copy, ...more] = copies(index);
  assert.equal(more.length, 0);
  // Other names of the variables, but the same code; the copy in a test does not count.
  assert.deepEqual(copy.places.map(({ record }) => [record.owner.name, record.procedure.name]), [["Rental Mgt.", "Hash"], ["Sales Sync", "Checksum"]]);
  assert.equal(copy.whole, true);
  assert.deepEqual(sharedHomes(index, ["Sales", "Rental"]), ["Core"]);
  assert.deepEqual(sharedHomes(index, ["Sales", "Core"]), ["Core"]);
  assert.deepEqual(splits(index, index.own).map(({ object, groups }) => [object.name, groups.map(({ routines }) => routines.map(({ procedure }) => procedure.name).join())]), [["Two Things", ["A1,A2,A3", "B1,B2,B3"]]]);
  assert.deepEqual(misplaced(index, index.own).map(({ object, to, there, here }) => [object.name, to, there, here]), [["Rental Fee", "Rental", 2, 0]]);
  assert.deepEqual(pageLogic(index, index.own).map(({ record, tables }) => [record.owner.name, record.procedure.action, tables]), [["Device List", "Book", ["Device"]]]);

  const { files } = await build();
  const [found] = rows(section(files.get("apps/sales/refactoring.md"), "Copies"));
  assert.equal(found.at(-1), "Core");
  assert.equal(found[1], "whole procedure");
  assert.match(section(files.get("apps/core/refactoring.md"), "Another place"), /\| codeunit \[Rental Fee\]/u);
});

test("the profile leaves topics out, names them, picks their sections, and says them in German", async () => {
  const some = (await build({ pages: { flows: false, data: ["Core"], refactoring: ["Sal*"] }, sections: { operations: ["Jobs"] }, names: { data: "{name}-data.md" } })).files;
  assertLinks(some);
  assert.deepEqual([...some.keys()].filter((file) => /flows|data|refactoring/u.test(file)), ["core-data.md", "apps/sales/refactoring.md"]);
  assert.match(some.get("apps/core.md"), /\| \[Data model\]\(\.\.\/core-data\.md\) \|/u);
  assert.deepEqual([...some.get("apps/sales/operations.md").matchAll(/^## (.+)$/gmu)].map(([, title]) => title), ["Jobs"]);

  const { files } = await build({ language: "de" });
  assertLinks(files);
  assert.match(files.get("apps/core.md"), /\n## Im Detail\n\n\| Seite \| Enthält \|\n\| --- \| --- \|\n\| \[Datenmodell\]\(core\/data\.md\) \| Ihre Tabellen, /u);
  const flows = files.get("apps/sales/flows.md");
  assert.match(flows, /^# Abläufe: Sales\n\n\[System\]\(\.\.\/\.\.\/README\.md\) › \[Sales\]\(\.\.\/sales\.md\) › Abläufe\n/u);
  assert.match(flows, /\n {2}- \*\*ändert\*\* \[Device\]\([^)]+\), mit `OnModify`\n/u);
  assert.match(flows, /\n {2}- löst aus: `OnAfterRelease` von codeunit \[Device Mgt\.\]\([^)]+\), darauf hören:\n/u);
  // Nothing BC Atlas says itself is left in English.
  for (const [file, text] of files) {
    if (!/^apps\/[^/]+\/.+\.md$/u.test(file)) continue;
    assert.doesNotMatch(text, /^(?:The|What|Each|Every|Where|Objects|Candidates|On:|In no) |^ *- (?:calls|raises|runs|opens|validates|asks) |\*\*commits|\((?:as above)\)|\b(?:yes|whole procedure|the job queue)\b/mu, file);
    for (const [, title] of text.matchAll(/^## (.+)$/gmu)) assert.doesNotMatch(title, /^(?:Tables|Relations|Actions|Permission|Objects|Install|External|Public|Internal|Copies|Split|Another|Logic|Overview|In|Events|Written|Extended|Isolated|Telemetry|Setup)\b/u, `${file}: ${title}`);
  }
});
