# The pages of the system, in sync with the source

`bca docs` writes the documentation of a system in layers: from the whole
down to each procedure, one page per part, each with a picture and a sentence
that says what it is. It is generated from the AL source, the `app.json`,
and the [README of each app](#the-page-of-an-app): the same
graph the [BC Atlas view](./vscode.md#the-bc-atlas-view) shows, and it is
kept in sync: a run changes only the pages whose source changed.

It documents the source as it is now, for a repository with one app or with
many. The same run writes the
[user guides from the AL UI tests](./al-ui-test-documentation.md) to
`guides/` in the same folder; this page is about the pages of the system.

It answers two questions, on two pages:

| Question | Page |
| --- | --- |
| How does it work? | `README.md`: the [overview](./vscode.md#the-overview-how-it-works) as a picture, the apps with their purpose, and where to go from there |
| How is it connected? | `architecture.md` |

```sh
bca docs                        # docs/atlas: the source as it is now
bca docs --check                # in sync? fails when a run would change something
```

The pages of the example with three apps are in
[examples/docs/multi-app](../examples/docs/multi-app/README.md); the ones of
the warehouse example, with its user guides, in
[examples/docs/warehouse-app](../examples/docs/warehouse-app/README.md).

## How it is connected

`architecture.md` is the architecture on one page.

- **Apps.** A picture and a table of the apps of the repository: what each
  depends on and what depends on it, with the number of relations, and
  whether the dependency is declared in `app.json`, undeclared (used, but
  not named there), or leads to objects that are not found.
- **Namespaces.** A picture and a table of the namespaces, the way the
  source itself groups its objects: the app of each, what it depends on, and
  what depends on it, with the number of relations.

## The layers

The pages follow the levels of the map, and name them as the map does:

| Level | Page | Holds |
| --- | --- | --- |
| System | `README.md` | [The first page](#the-first-page): the apps and what each is for, where to start, how much is documented, findings, and what it was read from |
| Apps | `apps/<app>.md` | [The profile of an app](#the-page-of-an-app): what it is for, how it is used, its data, what other apps can build on, and its objects |
| | `apps/<app>/<topic>.md` | [An app in depth](#an-app-in-depth): its data model, flows, permissions, operations, what is public and internal, and where its code could be cleaner |
| Namespaces | `namespaces/<name>.md` | The objects of a namespace and what it uses |
| Objects | `objects/<type>-<id>-<name>.md` | What an object is for, its facts, its fields or values, what writes each field of a table, what it uses and what uses it, the user guides that show a page, its findings with the fix, and its place in the source |
| Procedures | inside the page of the object | Every procedure, trigger, and event with its signature, its `/// <summary>`, its size, and what it reads, writes, and calls |

Across the layers:

| Page | Holds |
| --- | --- |
| `objects.md` | Every object of every app by its name, without the affix of the app (`CON Item` is under I), with its purpose |
| `views.md` | Every view and every story |
| `views/<view>.md` | The map as pages, each with its picture: every level (landscape, apps, modules, objects), every viewpoint on the level of the objects (information, cooperation, structure, usage, process, motivation, implementation, organization), and every status (health, guides, permissions, coupling, visibility) |
| `stories/<story>.md` | The generated walks through the system: what it is, and what to fix when there are findings |
| `architecture.md` | [How it is connected](#how-it-is-connected): apps and namespaces, each with a picture |
| `findings.md` | Everything the checks found, the most severe first, each linked to the objects it is about |
| `guides/` | The [user guides](./al-ui-test-documentation.md) from the AL UI tests |
| `layers.json` | What the folder holds, the numbers of the system, and the page of every object |

Every page links one layer up and one layer down: an object names its app
and namespace; an app and a namespace list their objects; a procedure links
to the objects it touches. Pictures are SVG diagrams, drawn by BC Atlas itself.

**What something is for.** Lists have a **Purpose** column, and a page begins
with the whole text. For an object it is its `/// <summary>`, else the
`AboutText` of the page, the `Description`, or the caption of a permission
set; for an app the `brief` of its `app.json`, else the `description`, else
the first paragraph of its README. A list where nothing has one has no such
column.

**User guides.** The page of a page lists the user guides from the AL UI
tests that show it, with the steps that happen there and who performs them,
each as a link into `guides/`. Every guide has an **In the system** section
with links back to the pages of the system it uses.

## The first page

- **Apps.** Every app with its purpose, its version, how many objects it
  has, and what it depends on. An app of tests (it holds test codeunits, and
  is named so or holds little else) comes last.
- **Start here.** The pages by what someone wants: know what it is, use it,
  build on it, change it, make it better.
- **Documentation.** How much of each app is documented, and of all of them:
  objects with a purpose, public procedures with a `/// <summary>` (of public
  codeunits and interfaces, as the rule
  [`undocumented-public-api`](./health-checks.md) counts them), and pages
  with a user guide. Tests are not counted. `bca check` reports the same.

With one app, its namespaces are here too. With many they are on the pages of
the apps, and all of them in `architecture.md`. The README of a repository
with many apps says what the system is: its first paragraph stands at the
top.

## The page of an app

| Section | Holds |
| --- | --- |
| About | The `README.md` next to the `app.json`: why the app is there, what the source does not say |
| In depth | The pages below: its data, its flows, and so on |
| Entry points | The pages and reports the search of Business Central finds (`UsageCategory`); when there is none, the pages no other page opens |
| User guides | The guides that show its pages |
| Data | Its tables, the most used first |
| For other apps | What is public: APIs, events, interfaces and extensible enums, and public procedures, each with the other apps that use it |
| Extends | The objects of other apps it extends |
| Documentation | How much of it is documented, and which objects to describe first: those most others use |

After these: its namespaces, the apps it depends on and that depend on it,
its objects, and its findings.

**The README of an app** is included as the team wrote it. Its title is left
out, its headings go below the ones of the page, and its relative links and
pictures lead to the same files from where the page is; a link to another app
leads to the page of that app. It is part of the sync: when it changes,
`bca docs --check` fails until the next run. A README that `bca docs` wrote
itself is not read. To leave it out, name the other sections in
[`sections`](#sections).

## An app in depth

Each app has up to six more pages, about one side of it each. They are read
from the code itself, and a page is written only when there is something to
say. An app of tests has none, and what a test does counts nowhere.

| Page | Holds |
| --- | --- |
| `apps/<app>/data.md` | **Data model.** A picture of the tables with their keys and relations; what each table refers to and which code writes it; the tables of other apps it adds fields to; the fields that more than one object sets |
| `apps/<app>/flows.md` | **Flows.** What happens from an action on a page, from an event of another app, and in the background: the calls over objects and apps, the events and who listens, the tables written with the triggers that run, and each `Commit` |
| `apps/<app>/permissions.md` | **Permissions.** Tables and objects by permission set, with the rights of included sets and of permission set extensions; the tables in no set; the rights of code (`Permissions` property) |
| `apps/<app>/operations.md` | **Operations.** Install and upgrade code, jobs, the code that calls external services and the hosts it names, setup tables with their pages, isolated storage, and telemetry by its ID |
| `apps/<app>/visibility.md` | **Public and internal.** How much is on each level, what other apps can use with the apps that do, and what is internal |
| `apps/<app>/refactoring.md` | **Refactoring.** Candidates, each with its reason |

**Flows** follow the source from top to bottom. Conditions are not
evaluated: a flow says what can happen, not what happens for one record.
Calls without an effect (nothing written, raised, or opened) are left out. The
table has every flow; the 30 that do most are told step by step. A call
that could reach several overloads is told only when the types of its
arguments decide it.

**Written by**, on the page of a table, says for every field which code sets
or validates it and on which pages a user enters it. A temporary record is
not the table, so it does not count. Neither does a write through a
`RecordRef`, which names no field.

**Refactoring** has four kinds of candidates. They come from the structure of
the code, so whoever knows the app decides:

| Section | A candidate is |
| --- | --- |
| Copies | The same statements in more than one place, also under other names of the local variables: a whole procedure of 5 statements or more, or 10 statements in a row. When several apps have a copy, it names the closest app all of them depend on: the place for one version |
| Split up | A codeunit with groups of procedures (3 or more, 40 lines or more) that share no call, no global variable, no table, and no interface |
| Another place | An object that has more to do with another app or namespace than with its own. What uses its own app cannot move alone, so it is not named |
| Logic in pages | Code in a page that writes data and is long (25 lines) or has many ways through (complexity 6) |

Upgrade code and obsolete code are not named.

## What is written, and how: the documentation profile

Without settings, `bca docs` writes every page, every section, in English,
under the names of the tables above. The profile changes that: the keys
below, under `docs` in `.bca.json`. Settings that are not valid write
nothing; the error says what is wrong and what can be chosen.

```json
{
  "docs": {
    "outputDir": "docs/atlas",
    "pages": { "stories": false, "views": ["information", "cooperation"] },
    "scope": { "apps": ["Contoso Sales"], "types": ["table", "codeunit", "page"], "exclude": ["*Test*"] },
    "sections": { "object": ["Inside", "Uses", "Used by"], "readme": ["Start here", "Apps"] },
    "titles": { "Used by": "Who uses it", "README": "Our system" },
    "language": "de",
    "names": { "objects": "objekte/{type}/{name}.md", "readme": "index.md" },
    "templates": "docs/templates",
    "profiles": {
      "management": { "outputDir": "docs/overview", "pages": { "objects": false, "namespaces": false } }
    }
  }
}
```

| Key | Does |
| --- | --- |
| `pages` | Which pages are written |
| `scope` | Which part of the system is documented |
| `sections` | Which sections a page has, and their order |
| `titles` | Other headings |
| `language` | `de`: the fixed headings and labels in German |
| `names` | The file name of each kind of page |
| `templates` | A folder with your own layout per kind of page |
| `profiles` | Named sets of these keys: `bca docs --profile management` |

### Pages

`pages` has one key per kind of page: `readme`, `architecture`, `findings`,
`index` (`objects.md`), `map` (`views.md`), `apps`, `data`, `flows`,
`permissions`, `operations`, `visibility`, `refactoring`, `namespaces`,
`objects`, `views`, `stories`. For the six topics of an app a list names apps:
`"refactoring": ["Contoso Core"]`.

- `false` leaves the kind out.
- A list keeps the pages of the kind that match one entry: by name
  (`"CON Item*"`), by ID (`"50000"`, `"data"`), or by type and name
  (`"table CON Item"`). `*` and `?` are wildcards; case does not matter.
  The five kinds with one page take only `true` or `false`.

A page that is not written is still named where it was linked, as text
without a link. A view or a story that is left out is also left out of
`views.md`.

### Scope

`scope` documents a part of the system. An object is in the scope when it
matches every list that is not empty:

| List | Matches |
| --- | --- |
| `apps` | The name of its app |
| `namespaces` | Its namespace; `Contoso.Sales*` also takes the ones below |
| `types` | Its type: `table`, `codeunit`, `page`, ... |
| `exclude` | Leaves it out, by name (`*Test*`) or by type, ID, and name |

Only objects in the scope get a page. An app or a namespace gets one when
it holds such an object, and its page counts and lists only those. An object outside the scope is still named where one inside uses it,
without a link. The first page says that the pages are about a part, and of
what.

The scope is about objects. The relations and the health in the first
sentence, `findings.md`, the views, and the stories are the
ones of the whole system; leave them out with `pages` when they do not fit.

### Sections

`sections` names, per kind of page, the sections (the headings of the second
level) to write, in that order. A section that is not named is left out. A
section a page does not have is skipped: a page has a section only when
there is something to say in it. A name that is not a section of the kind
is an error that lists the ones it has:

| Kind of page | Sections |
| --- | --- |
| `readme` | Apps, Namespaces, Start here, Documentation, Findings, Read from |
| `architecture` | Apps, Namespaces |
| `findings` | Error, Warning, Info |
| `index` | Objects |
| `map` | Levels, Viewpoints, Statuses, Stories |
| `app` | About, In depth, Entry points, User guides, Data, For other apps, Extends, Namespaces, Depends on, Used by, Documentation, Objects, Findings |
| `data` | Tables, Extended tables, Relations, Written in many places |
| `flows` | Actions, Events of other apps, In the background |
| `permissions` | Permission sets, Tables, Objects, Rights of code |
| `operations` | Install and upgrade, Jobs, External services, Setup, Isolated storage, Telemetry |
| `visibility` | Overview, Public, Internal |
| `refactoring` | Copies, Split up, Another place, Logic in pages |
| `namespace` | Depends on, Used by, Objects, Findings |
| `object` | Fields, Values, Written by, Inside, Uses, Used by, User guides, Findings |
| `view` | Findings |
| `story` | Its steps (`1. <title>`); `[]` leaves what stands above them |

Sections are always named in English, as in this table, whatever `language`
and `titles` say. What stands above the first section (the way up, the
sentence, the facts, the picture) and the footer are not sections: a
[template](#templates) moves or drops them.

### Titles and language

`titles` gives a heading another text: the key is the heading as BC Atlas
writes it in English, the value is what to call it.

- `"Used by": "Who uses it"` renames the section on every kind of page.
- `"object.Used by": "Callers"` renames it on the pages of objects only.
- `"How it is connected"` and `"Findings"` are also the titles of their
  pages; `"README"` is the title of the first page, which is the name of the
  system otherwise.

Links that name a renamed page, and links to a renamed section, follow.

`"language": "de"` writes what BC Atlas itself says in the same way on every
page in German. `titles` goes over it.

| In German | Stays as it is |
| --- | --- |
| The titles of `architecture.md`, `findings.md`, and every section heading | The sentences made from the source: what a part is and holds, the numbers of the first page |
| Table headers, the names of the facts, the table under **Start here** | The message and fix of a finding |
| The way up at the top of a page (`Apps`, `Namespaces`) | The pages of views and stories, except their table headers and section headings |
| The fixed sentences that explain a section, and the footer | Names from the source and its words: object types, relation kinds (`reads`, `writes`), severities |
| The labels `Fix`, `On`, `Source` | What your team wrote: the README of an app, summaries, captions |

### Names

`names` gives each kind of page its file, relative to the folder of the
pages. A pattern ends with `.md` and can hold folders.

| Kind | Default | Placeholders |
| --- | --- | --- |
| `readme`, `architecture`, `findings` | `README.md`, `architecture.md`, `findings.md` | none |
| `index`, `map` | `objects.md`, `views.md` | none |
| `apps` | `apps/{name}.md` | `{name}` |
| `data`, `flows`, `permissions`, `operations`, `visibility`, `refactoring` | `apps/{name}/data.md` and so on | `{name}` (the app) |
| `namespaces` | `namespaces/{name}.md` | `{name}`, `{app}` |
| `objects` | `objects/{type}-{id}-{name}.md` | `{name}`, `{type}`, `{id}`, `{app}`, `{namespace}` |
| `views`, `stories` | `views/{id}.md`, `stories/{id}.md` | `{id}`, `{name}` (the title) |

A value is written in lower case, with `-` for everything that is not a
letter or a digit; a part that is empty (an object without a namespace) is
`unnamed`. Every link follows, and so do the pictures: the picture of a page
has the name of the page with `.svg`, the one of the first page is
`system.svg` next to it. `layers.json` lists the files as they are written,
and names the first page as `start` when it is not `README.md`.

Two pages that would get one file are an error that names both; add
`{id}` or `{type}`.

### Templates

`templates` is a folder, relative to the project, with a Markdown file per
kind of page you want to lay out yourself: `readme.md`, `architecture.md`,
`findings.md`, `index.md`, `map.md`, `app.md`, `namespace.md`, `object.md`, `view.md`, `story.md`. A kind without a file is written as
always; other files in the folder are ignored.

```markdown
# {{title}}

> {{type}} {{id}} of the app {{app}}

{{picture}}

{{summary}}

{{section "Used by"}}

## Needs

{{body "Uses"}}

{{sections}}

Ask the team before you change it.

{{footer}}
```

| Placeholder | Becomes |
| --- | --- |
| <code v-pre>{{title}}</code> | The title of the page, without the `#` |
| <code v-pre>{{summary}}</code> | What stands between the title and the first section: the way up, the sentence, the facts, and the picture, unless the template has <code v-pre>{{picture}}</code> |
| <code v-pre>{{picture}}</code> | The picture of the page |
| <code v-pre>{{section "Uses"}}</code> | A section with its heading; nothing when the page does not have it |
| <code v-pre>{{body "Uses"}}</code> | The same without the heading |
| <code v-pre>{{sections}}</code> | Every section the template does not place by name, in the order of `sections` |
| <code v-pre>{{footer}}</code> | The line that says the page is generated; on the first page also where the graph is |
| <code v-pre>{{name}}</code>, <code v-pre>{{type}}</code>, <code v-pre>{{id}}</code>, <code v-pre>{{app}}</code>, <code v-pre>{{namespace}}</code>, <code v-pre>{{system}}</code> | Facts about what the page is of; empty when it has none |

A line that holds only placeholders with nothing to say is left out. A
section that `sections` leaves out is empty in a template too. A placeholder
that is not known, or a section the kind does not have, is an error that
names the template and the placeholder. Links you write in a template are
written as they are.

A template is part of the sync: change it, and the next run writes the pages
of its kind again; `--check` fails until then.

### Profiles

A profile is a named set of the same keys, for another reader of the same
system.

```sh
bca docs --profile management
bca docs --profile management --check
```

- A key of the profile replaces the key of `docs` as a whole: a profile
  with `pages` does not inherit single entries of `docs.pages`. A key it
  does not set is the one of `docs`.
- Every profile has a folder of its own: its `outputDir`, or
  `<outputDir>-<name>` (here `docs/atlas-management`) without one. Two
  profiles with one folder are an error, because a run removes the pages it
  wrote before and no longer writes.
- `layers.json` records the profile of its folder. A run with another
  profile into that folder (`-o`) stops with an error; delete `layers.json`
  to give the folder to the other profile.
- A name that is not a profile is an error that lists the profiles.

## In sync

The same source gives the same files, byte for byte. Nothing in them says
when they were written. So:

- A run writes only the files whose content changed, and removes the ones it
  wrote before and no longer writes (an object that is gone loses its page).
  Files of yours in the folder stay.
- `bca docs --check` writes nothing and fails (exit code 1) when a run
  would change something. Use it in a pipeline to keep the pages from
  falling behind the source.

```json
{
  "docs": { "outputDir": "docs/atlas", "pictures": "auto" }
}
```

| Setting | Default | Does |
| --- | --- | --- |
| `docs.outputDir` | `docs/atlas` | The folder of the documentation |
| `docs.pictures` | `auto` | Pictures of single objects: `auto` (up to 400 objects), `all`, or `none` (no pictures at all) |

What is written, and how, is [the documentation profile](#what-is-written-and-how-the-documentation-profile).

## Next to the other exports

| You want | Use |
| --- | --- |
| The system explained layer by layer, and the user guides, in sync with the source | `bca docs` |
| One part of the graph as text, data, or a picture | [`bca view`](./cli-reference.md#view) |
| The view itself as one file to share | `bca export` |
