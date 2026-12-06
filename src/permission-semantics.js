const TABLEDATA_RIGHTS = {
  R: "read",
  I: "insert",
  M: "modify",
  D: "delete"
};

const RIGHTS = { ...TABLEDATA_RIGHTS, X: "execute" };

export function permissionGrant(type, permission) {
  const written = String(permission);
  const access = written.toUpperCase();
  const tabledata = String(type).toLowerCase() === "tabledata";
  // A lowercase letter grants the right indirectly: only through an object
  // that has the permission itself (its Permissions property).
  const indirect = [...written].filter((right) => right !== right.toUpperCase())
    .map((right) => RIGHTS[right.toUpperCase()]).filter(Boolean);
  return {
    targetType: tabledata ? "table" : String(type).toLowerCase(),
    access,
    permissionKind: tabledata ? "tabledata" : "execute",
    tableDataRights: tabledata
      ? [...access].map((right) => TABLEDATA_RIGHTS[right]).filter(Boolean)
      : undefined,
    execute: tabledata ? false : access.includes("X"),
    ...(indirect.length ? { indirectRights: indirect } : {})
  };
}

function includedEntry(entry) {
  if (entry && typeof entry === "object") {
    const values = Object.fromEntries(
      Object.entries(entry).map(([key, value]) => [key.toLowerCase(), value])
    );
    return {
      target: values.name ?? values.permissionset ?? values.id,
      targetAppId: values.appid ?? values.applicationid
    };
  }
  const match = String(entry).trim().match(/^(?:#([^#]+)#\s*)?"?([^"\r\n]+?)"?$/u);
  return { target: match?.[2], targetAppId: match?.[1] };
}

export function includedPermissionSets(value) {
  let entries;
  if (Array.isArray(value)) entries = value.map(includedEntry);
  else {
    // Preprocessor lines inside the list are not names, and their # is not the one around an app ID.
    const names = String(value ?? "").replace(/^[ \t]*#(?:if|elif|else|endif|pragma|region|endregion)\b.*$/gimu, "");
    entries = [...names.matchAll(
      /(?:#([^#]+)#\s*)?(?:"((?:""|[^"])*)"|([A-Za-z_][\w.]*))/gu
    )].map((match) => ({
      target: (match[2] ?? match[3]).replaceAll('""', '"'),
      targetAppId: match[1]
    }));
  }
  return entries.filter(({ target }) => target).map(({ target, targetAppId }) => ({
    target,
    targetType: "permissionset",
    targetAppId,
    kind: "includes",
    permissionSetRelation: "included"
  }));
}

export function classifyPermissionSet(object, includedBy = []) {
  const permissionSetRoles = [object.assignable ? "assignable" : "internal"];
  if (includedBy.length) permissionSetRoles.push("included");
  return {
    ...object,
    included: includedBy.length > 0,
    includedBy,
    permissionSetRoles
  };
}
