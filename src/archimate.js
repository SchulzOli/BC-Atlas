// ArchiMate is the one vocabulary of BC Atlas. Every node of the graph is an
// ArchiMate element and every edge an ArchiMate relationship; this file is the
// one place that says which. docs/archimate.md is generated from it.
//
// The names are those of the Open Group ArchiMate Model Exchange File Format
// (the `xsi:type` values of https://www.opengroup.org/xsd/archimate/3.1/archimate3_Model.xsd).

/** Every element type of the exchange format, with its layer and aspect. */
export const ELEMENTS = Object.freeze({
  BusinessActor: ["Business", "Active Structure"],
  BusinessRole: ["Business", "Active Structure"],
  BusinessCollaboration: ["Business", "Active Structure"],
  BusinessInterface: ["Business", "Active Structure"],
  BusinessProcess: ["Business", "Behavior"],
  BusinessFunction: ["Business", "Behavior"],
  BusinessInteraction: ["Business", "Behavior"],
  BusinessEvent: ["Business", "Behavior"],
  BusinessService: ["Business", "Behavior"],
  BusinessObject: ["Business", "Passive Structure"],
  Contract: ["Business", "Passive Structure"],
  Representation: ["Business", "Passive Structure"],
  Product: ["Business", "Composite"],
  ApplicationComponent: ["Application", "Active Structure"],
  ApplicationCollaboration: ["Application", "Active Structure"],
  ApplicationInterface: ["Application", "Active Structure"],
  ApplicationFunction: ["Application", "Behavior"],
  ApplicationInteraction: ["Application", "Behavior"],
  ApplicationProcess: ["Application", "Behavior"],
  ApplicationEvent: ["Application", "Behavior"],
  ApplicationService: ["Application", "Behavior"],
  DataObject: ["Application", "Passive Structure"],
  Node: ["Technology", "Active Structure"],
  Device: ["Technology", "Active Structure"],
  SystemSoftware: ["Technology", "Active Structure"],
  TechnologyCollaboration: ["Technology", "Active Structure"],
  TechnologyInterface: ["Technology", "Active Structure"],
  Path: ["Technology", "Active Structure"],
  CommunicationNetwork: ["Technology", "Active Structure"],
  TechnologyFunction: ["Technology", "Behavior"],
  TechnologyProcess: ["Technology", "Behavior"],
  TechnologyInteraction: ["Technology", "Behavior"],
  TechnologyEvent: ["Technology", "Behavior"],
  TechnologyService: ["Technology", "Behavior"],
  Artifact: ["Technology", "Passive Structure"],
  Equipment: ["Physical", "Active Structure"],
  Facility: ["Physical", "Active Structure"],
  DistributionNetwork: ["Physical", "Active Structure"],
  Material: ["Physical", "Passive Structure"],
  Stakeholder: ["Motivation", "Motivation"],
  Driver: ["Motivation", "Motivation"],
  Assessment: ["Motivation", "Motivation"],
  Goal: ["Motivation", "Motivation"],
  Outcome: ["Motivation", "Motivation"],
  Principle: ["Motivation", "Motivation"],
  Requirement: ["Motivation", "Motivation"],
  Constraint: ["Motivation", "Motivation"],
  Meaning: ["Motivation", "Motivation"],
  Value: ["Motivation", "Motivation"],
  Resource: ["Strategy", "Active Structure"],
  Capability: ["Strategy", "Behavior"],
  CourseOfAction: ["Strategy", "Behavior"],
  ValueStream: ["Strategy", "Behavior"],
  WorkPackage: ["Implementation and Migration", "Behavior"],
  Deliverable: ["Implementation and Migration", "Passive Structure"],
  ImplementationEvent: ["Implementation and Migration", "Behavior"],
  Plateau: ["Implementation and Migration", "Composite"],
  Gap: ["Implementation and Migration", "Passive Structure"],
  Grouping: ["Other", "Composite"],
  Location: ["Other", "Composite"]
});

/** Every relationship type of the exchange format. */
export const RELATIONSHIPS = Object.freeze(["Composition", "Aggregation", "Assignment", "Realization", "Serving", "Access", "Influence", "Triggering", "Flow", "Specialization", "Association"]);

/** The `accessType` values of an Access relationship. */
export const ACCESS_TYPES = Object.freeze(["Access", "Read", "Write", "ReadWrite"]);

/** The element an AL object type is: [element, why]. */
export const AL_TYPE_ELEMENTS = Object.freeze({
  codeunit: ["ApplicationComponent", "A unit of the application that holds behavior; its procedures are its functions."],
  query: ["ApplicationComponent", "A unit of the application that reads and joins data."],
  table: ["DataObject", "Data the application keeps."],
  tableextension: ["DataObject", "More fields for a table of another app."],
  enum: ["DataObject", "A fixed set of values."],
  enumextension: ["DataObject", "More values for an enum of another app."],
  page: ["ApplicationInterface", "Where a person uses the application."],
  pageextension: ["ApplicationInterface", "More of a page of another app."],
  pagecustomization: ["ApplicationInterface", "A page as one profile sees it."],
  requestpage: ["ApplicationInterface", "Where a person sets the options of a report."],
  report: ["ApplicationInterface", "Where a person asks for a printout or a batch run."],
  reportextension: ["ApplicationInterface", "More of a report of another app."],
  xmlport: ["ApplicationInterface", "Where data enters and leaves the application as a file."],
  controladdin: ["ApplicationInterface", "A control of the client that a page shows."],
  interface: ["ApplicationInterface", "A contract other code calls; its methods are the services."],
  permissionset: ["BusinessRole", "What a person in a role is allowed to do."],
  permissionsetextension: ["BusinessRole", "More permissions for a permission set of another app."],
  profile: ["BusinessRole", "The role a person signs in with."],
  profileextension: ["BusinessRole", "More of a profile of another app."],
  entitlement: ["BusinessRole", "What a license allows a person to do."],
  // A system object of the platform, such as "Tools, Backup": what a permission set permits.
  system: ["ApplicationService", "Behavior the platform offers to the people a permission set permits."],
  // Inside an object.
  procedure: ["ApplicationFunction", "Behavior of the object it is in."],
  trigger: ["ApplicationFunction", "Behavior the platform starts."],
  subscriber: ["ApplicationFunction", "Behavior an event starts."],
  action: ["ApplicationFunction", "Behavior a person starts on a page."],
  event: ["ApplicationEvent", "Something that happens and that other code can react to."]
});

/**
 * A procedure that is offered to the outside is a service, not a function: a public procedure, and
 * every method of an interface. The AL type stays `procedure`; the element says which it is.
 */
export const SERVICE = Object.freeze(["ApplicationService", "Behavior offered to other code: a public procedure, or a method of an interface."]);

/** The element a node that is not an AL object is, by its kind: [element, why]. */
export const KIND_ELEMENTS = Object.freeze({
  app: ["ApplicationComponent", "An app is the unit that is built, published, and installed."],
  module: ["ApplicationComponent", "A namespace is a part of an app with its own responsibility."],
  area: ["Grouping", "Objects shown as one box."],
  guide: ["BusinessProcess", "What a person does, step by step, read from a documented UI test."],
  rule: ["Constraint", "A rule of the health check that the source has to keep."],
  finding: ["Assessment", "What a rule of the check found in one place: the result of looking at the source."],
  file: ["Artifact", "A file of the source: where objects are written."],
  plateau: ["Plateau", "A state of the source in Git: a branch, a tag, a commit, or the working copy."],
  gap: ["Gap", "What differs between two states of the source."]
});

/**
 * The relationship a relation of the graph is: [relationship, access type or
 * undefined, reversed, why]. `reversed` says the ArchiMate relationship points
 * the other way: BC Atlas draws "A uses B", ArchiMate says "B serves A".
 */
export const RELATION_RELATIONSHIPS = Object.freeze({
  calls: ["Triggering", undefined, false, "One starts behavior of the other."],
  runs: ["Triggering", undefined, false, "One runs the other as a whole."],
  starts: ["Triggering", undefined, false, "One starts the other in a session or a task."],
  publishes: ["Triggering", undefined, false, "Behavior raises an event."],
  subscribes: ["Triggering", undefined, true, "The event starts the subscriber."],
  events: ["Triggering", undefined, false, "A publisher starts its subscribers."],
  reads: ["Access", "Read", false, "Behavior reads data."],
  writes: ["Access", "Write", false, "Behavior changes data."],
  source: ["Access", "ReadWrite", false, "A page or report shows and changes the data it is built on."],
  uses: ["Serving", undefined, true, "What is used serves what uses it."],
  "depends on": ["Serving", undefined, true, "The namespace that is used serves the one that uses it."],
  declared: ["Serving", undefined, true, "A dependency of app.json: the app that is used serves the one that uses it."],
  "declared-unused": ["Serving", undefined, true, "A dependency of app.json that the source does not use."],
  "cross-module": ["Serving", undefined, true, "A namespace of the same app is used."],
  implicit: ["Serving", undefined, true, "A dependency every app has without declaring it."],
  undeclared: ["Serving", undefined, true, "An app is used without a dependency in app.json."],
  unresolved: ["Serving", undefined, true, "A dependency of app.json whose app is not in the source."],
  documents: ["Serving", undefined, true, "The page serves the process a guide describes."],
  triggers: ["Triggering", undefined, false, "One process leads to the next: what a person does after it."],
  performs: ["Assignment", undefined, false, "A business role performs a process: the permission set a guide names."],
  implements: ["Realization", undefined, false, "A codeunit realizes the contract of an interface."],
  extends: ["Specialization", undefined, false, "An extension is a special case of what it extends."],
  contains: ["Composition", undefined, false, "A part that does not exist without its whole."],
  part: ["Composition", undefined, false, "A page shown inside another page."],
  includes: ["Aggregation", undefined, false, "A permission set groups other permission sets, which also exist alone."],
  relates: ["Association", undefined, false, "A table relation: one record points at another."],
  selects: ["Association", undefined, false, "An enum value names the implementation to use."],
  permits: ["Association", undefined, false, "A role is allowed to use an object."],
  defines: ["Realization", undefined, false, "A file is where an object is written: the artifact realizes it."],
  finds: ["Association", undefined, false, "A rule has a finding: the constraint and the assessment of one place."],
  about: ["Association", undefined, false, "A finding is about an object."],
  between: ["Association", undefined, false, "A gap lies between two states of the source."],
  changes: ["Association", undefined, false, "What a gap holds: an object that is new, changed, or removed."],
  error: ["Association", undefined, false, "A rule found an error on an object."],
  warning: ["Association", undefined, false, "A rule found something to look at on an object."],
  info: ["Association", undefined, false, "A rule has a note on an object."]
});

/** What the elements BC Atlas uses mean, in its own words; the ArchiMate specification defines them. */
export const ELEMENT_DEFINITIONS = Object.freeze({
  ApplicationComponent: "A self-contained part of the software that holds behavior and can be replaced as a whole.",
  ApplicationInterface: "A place where the software can be used: by a person, or by other software.",
  ApplicationFunction: "Behavior that one application component performs.",
  ApplicationEvent: "Something that happens in the software and that other behavior reacts to.",
  ApplicationService: "Behavior the software offers to the outside, described by what it does, not by how.",
  DataObject: "Data the software keeps or works on.",
  BusinessRole: "The responsibility a person has when doing a part of the work.",
  BusinessProcess: "A sequence of steps people do to reach a result.",
  Constraint: "A limit on how the system may be built.",
  Assessment: "The result of looking at the state of the system: what was found.",
  Artifact: "A piece of data a system is built from or uses, such as a file.",
  Plateau: "A state of the architecture that is stable for a time.",
  Gap: "The difference between two plateaus.",
  Grouping: "Elements that belong together under one name."
});

/** What the relationships mean, in the words of BC Atlas; the ArchiMate specification defines them. */
export const RELATIONSHIP_DEFINITIONS = Object.freeze({
  Composition: "A whole consists of parts that do not exist without it.",
  Aggregation: "A whole groups parts that also exist alone.",
  Assignment: "Who performs behavior, or where it is carried out.",
  Realization: "One element makes another, more abstract one, real.",
  Serving: "One element provides what another needs to work.",
  Access: "Behavior reads or writes data.",
  Influence: "One element affects how well another reaches its goal.",
  Triggering: "One element starts another: a cause and what follows it.",
  Flow: "Something passes from one element to another.",
  Specialization: "One element is a special kind of another.",
  Association: "Two elements have to do with each other in a way no other relationship names."
});

/** Variable types of AL tests, and the object type each one names. */
const VARIABLE_TYPES = { testpage: "page", testrequestpage: "requestpage" };

/** "ApplicationComponent" as people read it: "Application Component". */
export const elementTitle = (element) => element.replaceAll(/(?<=[a-z])(?=[A-Z])/gu, " ");

/**
 * The ArchiMate element of a node: { element, layer, aspect }.
 * @throws when BC Atlas has no element for it: nothing is in the graph without one.
 */
export function elementOf({ kind, type, service }) {
  // A test names a page it cannot resolve by the type of its variable: a TestPage is a page.
  const entry = kind === "member" && type === "procedure" && service ? SERVICE
    : kind === "object" || kind === "member" ? AL_TYPE_ELEMENTS[VARIABLE_TYPES[type] ?? type] : KIND_ELEMENTS[kind];
  if (!entry) throw new Error(`No ArchiMate element for ${kind === "object" || kind === "member" ? `the AL type "${type}"` : `the node kind "${kind}"`}; add it to src/archimate.js.`);
  const [layer, aspect] = ELEMENTS[entry[0]];
  return { element: entry[0], layer, aspect };
}

/**
 * The ArchiMate relationship of a kind of relation: { relationship, access?, reversed? }.
 * @throws when BC Atlas has no relationship for it.
 */
export function relationshipOf(kind) {
  const entry = RELATION_RELATIONSHIPS[kind];
  if (!entry) throw new Error(`No ArchiMate relationship for the relation "${kind}"; add it to src/archimate.js.`);
  const [relationship, access, reversed] = entry;
  return { relationship, ...(access ? { access } : {}), ...(reversed ? { reversed: true } : {}) };
}

/** The mapping as the Markdown tables of docs/archimate.md. */
export function mappingTables() {
  const row = (cells) => `| ${cells.join(" | ")} |`;
  const elements = (entries, first) => [
    row([first, "Element", "Layer", "Aspect", "Why"]),
    row(["---", "---", "---", "---", "---"]),
    ...Object.entries(entries).map(([name, [element, why]]) => row([`\`${name}\``, elementTitle(element), ...ELEMENTS[element], why]))
  ].join("\n");
  const relations = [
    row(["Relation", "Relationship", "Direction", "Why"]),
    row(["---", "---", "---", "---"]),
    ...Object.entries(RELATION_RELATIONSHIPS).map(([kind, [relationship, access, reversed, why]]) => row([`\`${kind}\``, access ? `${relationship} (${access})` : relationship, reversed ? "reversed" : "as drawn", why]))
  ].join("\n");
  // The one type with two elements: a procedure that is offered is a service.
  const types = `${elements(AL_TYPE_ELEMENTS, "AL type")}\n${row(["`procedure`, public or of an interface", elementTitle(SERVICE[0]), ...ELEMENTS[SERVICE[0]], SERVICE[1]])}`;
  return { types, kinds: elements(KIND_ELEMENTS, "Node"), relations };
}
