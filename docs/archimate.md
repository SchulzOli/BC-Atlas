# ArchiMate in BC Atlas

BC Atlas describes an AL project in one vocabulary:
[ArchiMate](https://www.opengroup.org/archimate-forum/archimate-overview), the
open standard of The Open Group for describing architecture. Every node of the
graph is an ArchiMate element, and every relation an ArchiMate relationship.
An architect who knows ArchiMate reads a BC Atlas map without learning new
words, and a developer who knows AL finds every object under its AL type.

- The specification: [ArchiMate 3.2](https://pubs.opengroup.org/architecture/archimate32-doc/) (free to read with an Open Group account).
- The names on this page are those of the [ArchiMate Model Exchange File Format](https://www.opengroup.org/open-group-archimate-model-exchange-file-format) ([schema](https://www.opengroup.org/xsd/archimate/)).
- The mapping lives in one file, `src/archimate.js`. A test fails when the tables below differ from it, and when an AL type or a relation has no entry.

## What a node carries

| Field | Holds |
| --- | --- |
| `element` | The ArchiMate element, as the exchange format names it: `ApplicationComponent`. |
| `layer` | The layer of the element: Business, Application, Technology, Motivation, ... |
| `aspect` | The aspect of the element: Active Structure, Behavior, Passive Structure, ... |
| `type` | The AL type, for an object and for what is inside it: `codeunit`, `procedure`. |

A kind of relation carries `relationship`, for an Access relationship also
`access` (`Read`, `Write`, `ReadWrite`), and `reversed` when the ArchiMate
relationship points the other way than BC Atlas draws it.

## AL types

| AL type | Element | Layer | Aspect | Why |
| --- | --- | --- | --- | --- |
| `codeunit` | Application Component | Application | Active Structure | A unit of the application that holds behavior; its procedures are its functions. |
| `query` | Application Component | Application | Active Structure | A unit of the application that reads and joins data. |
| `table` | Data Object | Application | Passive Structure | Data the application keeps. |
| `tableextension` | Data Object | Application | Passive Structure | More fields for a table of another app. |
| `enum` | Data Object | Application | Passive Structure | A fixed set of values. |
| `enumextension` | Data Object | Application | Passive Structure | More values for an enum of another app. |
| `page` | Application Interface | Application | Active Structure | Where a person uses the application. |
| `pageextension` | Application Interface | Application | Active Structure | More of a page of another app. |
| `pagecustomization` | Application Interface | Application | Active Structure | A page as one profile sees it. |
| `requestpage` | Application Interface | Application | Active Structure | Where a person sets the options of a report. |
| `report` | Application Interface | Application | Active Structure | Where a person asks for a printout or a batch run. |
| `reportextension` | Application Interface | Application | Active Structure | More of a report of another app. |
| `xmlport` | Application Interface | Application | Active Structure | Where data enters and leaves the application as a file. |
| `controladdin` | Application Interface | Application | Active Structure | A control of the client that a page shows. |
| `interface` | Application Interface | Application | Active Structure | A contract other code calls; its methods are the services. |
| `permissionset` | Business Role | Business | Active Structure | What a person in a role is allowed to do. |
| `permissionsetextension` | Business Role | Business | Active Structure | More permissions for a permission set of another app. |
| `profile` | Business Role | Business | Active Structure | The role a person signs in with. |
| `profileextension` | Business Role | Business | Active Structure | More of a profile of another app. |
| `entitlement` | Business Role | Business | Active Structure | What a license allows a person to do. |
| `system` | Application Service | Application | Behavior | Behavior the platform offers to the people a permission set permits. |
| `procedure` | Application Function | Application | Behavior | Behavior of the object it is in. |
| `trigger` | Application Function | Application | Behavior | Behavior the platform starts. |
| `subscriber` | Application Function | Application | Behavior | Behavior an event starts. |
| `action` | Application Function | Application | Behavior | Behavior a person starts on a page. |
| `event` | Application Event | Application | Behavior | Something that happens and that other code can react to. |

## Other nodes

| Node | Element | Layer | Aspect | Why |
| --- | --- | --- | --- | --- |
| `app` | Application Component | Application | Active Structure | An app is the unit that is built, published, and installed. |
| `module` | Application Component | Application | Active Structure | A namespace is a part of an app with its own responsibility. |
| `area` | Grouping | Other | Composite | Objects shown as one box. |
| `guide` | Business Process | Business | Behavior | What a person does, step by step, read from a documented UI test. |
| `rule` | Constraint | Motivation | Motivation | A rule of the health check that the source has to keep. |

## Relations

BC Atlas draws a line from what uses to what is used. ArchiMate says it the
other way for Serving: what is used serves what uses it. Those relations are
marked *reversed*; an event also triggers its subscriber, not the other way.

| Relation | Relationship | Direction | Why |
| --- | --- | --- | --- |
| `calls` | Triggering | as drawn | One starts behavior of the other. |
| `runs` | Triggering | as drawn | One runs the other as a whole. |
| `starts` | Triggering | as drawn | One starts the other in a session or a task. |
| `publishes` | Triggering | as drawn | Behavior raises an event. |
| `subscribes` | Triggering | reversed | The event starts the subscriber. |
| `events` | Triggering | as drawn | A publisher starts its subscribers. |
| `reads` | Access (Read) | as drawn | Behavior reads data. |
| `writes` | Access (Write) | as drawn | Behavior changes data. |
| `source` | Access (ReadWrite) | as drawn | A page or report shows and changes the data it is built on. |
| `uses` | Serving | reversed | What is used serves what uses it. |
| `depends on` | Serving | reversed | The namespace that is used serves the one that uses it. |
| `declared` | Serving | reversed | A dependency of app.json: the app that is used serves the one that uses it. |
| `declared-unused` | Serving | reversed | A dependency of app.json that the source does not use. |
| `cross-module` | Serving | reversed | A namespace of the same app is used. |
| `implicit` | Serving | reversed | A dependency every app has without declaring it. |
| `undeclared` | Serving | reversed | An app is used without a dependency in app.json. |
| `unresolved` | Serving | reversed | A dependency of app.json whose app is not in the source. |
| `documents` | Serving | reversed | The page serves the process a guide describes. |
| `triggers` | Triggering | as drawn | One process leads to the next: what a person does after it. |
| `performs` | Assignment | as drawn | A business role performs a process: the permission set a guide names. |
| `implements` | Realization | as drawn | A codeunit realizes the contract of an interface. |
| `extends` | Specialization | as drawn | An extension is a special case of what it extends. |
| `contains` | Composition | as drawn | A part that does not exist without its whole. |
| `part` | Composition | as drawn | A page shown inside another page. |
| `includes` | Aggregation | as drawn | A permission set groups other permission sets, which also exist alone. |
| `relates` | Association | as drawn | A table relation: one record points at another. |
| `selects` | Association | as drawn | An enum value names the implementation to use. |
| `permits` | Association | as drawn | A role is allowed to use an object. |
| `error` | Association | as drawn | A rule found an error on an object. |
| `warning` | Association | as drawn | A rule found something to look at on an object. |
| `info` | Association | as drawn | A rule has a note on an object. |

## The overview

The landscape reads from left to right in three elements: **Application
Interfaces** (where the application is used), **Application Components** (what
holds the behavior), and **Data Objects** (what the application keeps).
Business roles, such as permission sets, are not part of that flow; the
viewpoint Organization shows them.

## The exchange file

`bca export --format archimate` writes the model as an ArchiMate Model
Exchange File of the Open Group: the format ArchiMate tools such as Archi
read (File › Import › Open Exchange Format Model). The file is valid against
`archimate3_Model.xsd` of the Open Group; the pipeline of BC Atlas checks
that for the three examples.

```text
bca export ./app --format archimate -o model.xml
```

- **Elements:** every app, namespace, object, and user guide, with its AL
  type, object ID, namespace, app, and file as properties. The rules of the
  check are not part of the model.
- **Relationships:** every relation, with its name in BC Atlas as the name
  of the relationship (`calls`, `reads`) and how often it occurs as the
  property Weight. An app is composed of its namespaces.
- **Folders** (`organizations`): the apps with their namespaces, the user
  guides, and what is of other apps.
- **Identifiers** come from the names, so the same source gives the same
  file and a tool can merge a newer one.

The file has no views: the diagrams are drawn in the tool, or by `bca view`.

### Which relationship between which elements

ArchiMate does not have every relationship between every two elements. BC
Atlas writes a relationship only where the relationship tables of the
specification have it
([ArchiMate 3.2, Appendix B](https://pubs.opengroup.org/architecture/archimate32-doc/ch-relationships-Normative.html),
section B.5). This is what they say for the elements BC Atlas writes, from
the element of the row to the element of the column:

| From ↓ to → | Business Process | Business Role | Application Component | Application Event | Application Function | Application Interface | Application Service | Data Object | Grouping |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Business Process | `scgvtfo` | `vtfo` | `vtfo` | `vtfo` | `vtfo` | `vtfo` | `vtfo` | `ao` | `scgrvantfo` |
| Business Role | `ivtfo` | `scgvtfo` | `vtfo` | `vtfo` | `vtfo` | `vtfo` | `vtfo` | `ao` | `scgirvantfo` |
| Application Component | `rvtfo` | `vtfo` | `scgrvtfo` | `irvtfo` | `irvtfo` | `cgrvtfo` | `irvtfo` | `ao` | `scgirvantfo` |
| Application Event | `vtfo` | `vtfo` | `vtfo` | `scgvtfo` | `vtfo` | `vtfo` | `vtfo` | `ao` | `scgrvantfo` |
| Application Function | `rvtfo` | `vtfo` | `vtfo` | `vtfo` | `scgvtfo` | `vtfo` | `rvtfo` | `ao` | `scgrvantfo` |
| Application Interface | `vtfo` | `vtfo` | `vtfo` | `vtfo` | `vtfo` | `scgvtfo` | `ivtfo` | `ao` | `scgirvantfo` |
| Application Service | `vtfo` | `vtfo` | `vtfo` | `vtfo` | `vtfo` | `vtfo` | `scgvtfo` | `ao` | `scgrvantfo` |
| Data Object | `o` | `o` | `o` | `o` | `o` | `o` | `o` | `scgo` | `scgrno` |
| Grouping | `scgirvtfo` | `scgirvtfo` | `scgrvtfo` | `scgirvtfo` | `scgirvtfo` | `scgrvtfo` | `scgirvtfo` | `scgrao` | `scgirvantfo` |

The letters are those of the specification: (a)ccess, (c)omposition, (f)low,
a(g)gregation, ass(i)gnment, i(n)fluence, ass(o)ciation, (r)ealization,
(s)pecialization, (t)riggering, ser(v)ing. The table was read cell by cell
from the specification and includes the relationships it derives.

Where a relation of the source has no such relationship, the file has an
**Association** with the name of the relation, and the property Mapped from
says what it would have been. That is so for a data object that is used or
called: a codeunit that calls a procedure of a table `uses` and `calls` the
table, but in ArchiMate a data object neither serves nor is triggered; it is
accessed. The `reads` and `writes` of the same pair are Access
relationships. An enum that `implements` an interface is an Association as
well: a data object realizes nothing but data. `bca export` says how many
relations became an Association.
