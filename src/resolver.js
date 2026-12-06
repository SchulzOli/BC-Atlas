import { classifyPermissionSet } from "./permission-semantics.js";

// Names repeat across a model (every reference names its target), so the
// normalized form is remembered; the memo is cleared when it grows large.
const normalized = new Map();

export function normalizeIdentifier(value) {
  const text = typeof value === "string" ? value : String(value ?? "");
  let result = normalized.get(text);
  if (result === undefined) {
    result = text
      .trim()
      .replace(/"((?:""|[^"])*)"/gu, (_match, content) => content.replaceAll('""', '"'))
      .toLocaleLowerCase("en-US");
    if (normalized.size >= 200000) normalized.clear();
    normalized.set(text, result);
  }
  return result;
}

function symbolKey(object) {
  const app = object.app?.id ?? object.app?.name ?? "workspace";
  const identity = object.id || normalizeIdentifier(object.name);
  return [app, object.namespace, object.type, identity].join("::");
}

function lookupKeys(object) {
  const values = [
    normalizeIdentifier(object.name),
    normalizeIdentifier(`${object.namespace}.${object.name}`)
  ];
  if (object.id) values.push(String(object.id));
  return values.flatMap((value) => [
    `${object.type}:${value}`,
    `*:${value}`
  ]);
}

// Variable types that reference an object of another type.
const TYPE_ALIASES = { testpage: "page", testrequestpage: "report" };

function appIdentity(app) {
  return normalizeIdentifier(app?.id ?? app?.name);
}

function dependencyIds(app) {
  return new Set((app?.dependencies ?? []).flatMap((dependency) =>
    [dependency.id, dependency.appId, dependency.name]
      .filter(Boolean)
      .map(normalizeIdentifier)
  ));
}

function targetOrigin(source, target) {
  if (!target) return "unknown";
  if (target.externalSymbol && /microsoft/iu.test(target.app?.publisher ?? "")) {
    return "microsoft-base-app";
  }
  if (dependencyIds(source.app).has(appIdentity(target.app))) return "declared-dependency";
  if (appIdentity(source.app) && appIdentity(source.app) === appIdentity(target.app)) {
    return "same-app";
  }
  return target.externalSymbol ? "unknown" : "workspace-app";
}

function inferredCardinality(target, relation) {
  if (
    relation.property !== "tablerelation" ||
    !relation.sourceField ||
    !relation.relatedField ||
    target?.primaryKeyFields?.length !== 1 ||
    (relation.relatedField &&
      normalizeIdentifier(relation.relatedField) !== normalizeIdentifier(target.primaryKeyFields[0]))
  ) return {};
  return {
    cardinality: "0..* -> 0..1",
    cardinalityEvidence: `TableRelation ${relation.sourceField} -> primary key ${target.primaryKeyFields[0]}`
  };
}

export function resolveModel(model) {
  const diagnostics = [...(model.diagnostics ?? [])];
  const index = new Map();

  for (const object of model.objects) {
    object.key = symbolKey(object);
    for (const key of lookupKeys(object)) {
      const candidates = index.get(key) ?? [];
      candidates.push(object);
      index.set(key, candidates);
    }
  }

  function resolve(source, relation) {
    const target = normalizeIdentifier(relation.target);
    // A typed reference (Record User) only matches objects of that type; the
    // platform table User must not resolve to a codeunit named User.
    const type = TYPE_ALIASES[relation.targetType] ?? relation.targetType ?? "*";
    let candidates = index.get(`${type}:${target}`) ?? [];
    if (relation.targetAppId) {
      const targetAppId = normalizeIdentifier(relation.targetAppId);
      candidates = candidates.filter((candidate) => appIdentity(candidate.app) === targetAppId);
    }
    if (candidates.length > 1 && source.app) {
      const sameApp = candidates.filter(
        (candidate) => appIdentity(candidate.app) === appIdentity(source.app)
      );
      if (sameApp.length) candidates = sameApp;
    }
    if (candidates.length > 1) {
      const sameNamespace = candidates.filter(
        (candidate) => candidate.namespace === source.namespace
      );
      if (sameNamespace.length) candidates = sameNamespace;
    }
    if (candidates.length > 1 && source.app?.dependencies?.length) {
      const declaredIds = dependencyIds(source.app);
      const dependencyCandidates = candidates.filter(
        (candidate) => declaredIds.has(appIdentity(candidate.app))
      );
      if (dependencyCandidates.length) candidates = dependencyCandidates;
    }
    // Source in the workspace over a compiled copy from a symbol package.
    if (candidates.length > 1) {
      const fromSource = candidates.filter((candidate) => !candidate.externalSymbol);
      if (fromSource.length) candidates = fromSource;
    }
    if (candidates.length === 1) return candidates[0];
    if (candidates.length > 1) {
      const describe = (candidate) => [
        `${candidate.type} ${candidate.id ? `${candidate.id} ` : ""}"${candidate.name}"`,
        candidate.namespace ? `namespace ${candidate.namespace}` : undefined,
        candidate.app ? `app ${[candidate.app.name ?? candidate.app.id, candidate.app.version].filter(Boolean).join(" ")}` : undefined,
        candidate.externalSymbol ? undefined : candidate.file
      ].filter(Boolean).join(", ");
      diagnostics.push({
        severity: "warning",
        code: "ambiguous-reference",
        message: `${source.type} "${source.name}" references ambiguous ${relation.targetType ?? "object"} "${relation.target}": it matches ${candidates.map((candidate) => `${describe(candidate)}`).join("; and ")}`,
        file: relation.location?.file ?? source.file,
        line: relation.location?.line ?? source.location?.line,
        candidates: candidates.map(({ key }) => key)
      });
    }
    return undefined;
  }

  // The fields of a table, with those its extensions add.
  let extensionFields;
  function fieldsOf(table) {
    if (!extensionFields) {
      extensionFields = new Map();
      for (const extension of model.objects) {
        if (extension.type !== "tableextension") continue;
        const extended = extension.relations.find(({ kind }) => kind === "extends");
        const base = extended && resolve(extension, extended);
        if (base) extensionFields.set(base.key, [...(extensionFields.get(base.key) ?? []), ...(extension.fields ?? [])]);
      }
    }
    return [...(table.fields ?? []), ...(extensionFields.get(table.key) ?? [])];
  }

  // Header.Status::Open: the enum that is the type of the field Status of the table Header.
  function enumBehindField(source, { table: tableName, field: fieldName }) {
    const table = resolve(source, { target: tableName, targetType: "table" });
    if (!table) return undefined;
    const wanted = normalizeIdentifier(fieldName);
    const field = fieldsOf(table).find(({ name }) => name && normalizeIdentifier(name) === wanted);
    const type = field?.type?.match(/^enum\s+(.+)$/iu)?.[1]?.trim();
    return type ? resolve(table, { target: type.replace(/^"(.*)"$/u, "$1").replaceAll('""', '"'), targetType: "enum" }) : undefined;
  }

  const edges = [];
  for (const object of model.objects) {
    for (const relation of object.relations) {
      // `tabledata * = R` names every object of a type: nothing to resolve, nothing missing.
      const wildcard = relation.wildcard
        ? { type: relation.targetType ?? "object" }
        : undefined;
      const target = wildcard
        ? undefined
        : (relation.viaField?.only ? undefined : resolve(object, relation))
          ?? (relation.viaField ? enumBehindField(object, relation.viaField) : undefined);
      // A name that may be an object or something else counts only where the object exists.
      if (!target && relation.ifKnown) continue;
      const cardinality = inferredCardinality(target, relation);
      if (!target && !wildcard) {
        diagnostics.push({
          severity: "info",
          code: "unresolved-reference",
          message: `${object.type} "${object.name}" references external or unresolved ${relation.targetType ?? "object"} "${relation.target}"`,
          file: relation.location?.file ?? object.file,
          line: relation.location?.line ?? object.location?.line
        });
      }
      edges.push({
        id: `e${edges.length}`,
        from: object.key,
        to: target?.key,
        unresolved: target || wildcard ? undefined : {
          name: relation.target,
          type: relation.targetType ?? "object"
        },
        wildcard,
        kind: relation.kind,
        access: relation.access,
        permissionKind: relation.permissionKind,
        tableDataRights: relation.tableDataRights,
        execute: relation.execute,
        indirectRights: relation.indirectRights,
        permissionSetRelation: relation.permissionSetRelation,
        targetAppId: relation.targetAppId,
        operation: relation.operation,
        operations: relation.operations,
        sourceProcedure: relation.sourceProcedure ?? relation.member,
        sourceProcedures: relation.sourceProcedures,
        relationClass: relation.relationClass,
        ...cardinality,
        sourceField: relation.sourceField,
        transactionSegment: relation.transactionSegment,
        property: relation.property,
        member: relation.member,
        event: relation.event,
        contract: relation.contract,
        bindingKind: relation.bindingKind,
        relatedField: relation.relatedField,
        condition: relation.condition,
        filters: relation.filters,
        temporary: relation.temporary,
        conditionalSymbols: relation.conditionalSymbols,
        via: relation.via,
        confidence: target || wildcard ? "resolved" : "syntactic",
        targetOrigin: targetOrigin(object, target),
        targetApp: target?.app ? {
          id: target.app.id,
          name: target.app.name,
          publisher: target.app.publisher
        } : undefined,
        location: relation.location
      });
    }
  }

  const includedBy = new Map();
  for (const edge of edges.filter(({ kind, to }) => kind === "includes" && to)) {
    const sources = includedBy.get(edge.to) ?? [];
    sources.push(edge.from);
    includedBy.set(edge.to, sources);
  }
  const objects = model.objects.map((object) => {
    if (!["permissionset", "permissionsetextension"].includes(object.type)) return object;
    return classifyPermissionSet(object, includedBy.get(object.key) ?? []);
  });

  return { ...model, objects, edges, diagnostics };
}
