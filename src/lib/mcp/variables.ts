export interface PromptVariable {
  name: string;
  defaultValue?: string;
}

const VARIABLE_PATTERN = /\$\{([a-zA-Z_][a-zA-Z0-9_\s]*?)(?::([^}]*))?\}/g;

/** Template variables written as ${name} or ${name:default}, in order of first use */
export function extractVariables(content: string): PromptVariable[] {
  const variables: PromptVariable[] = [];
  const seen = new Set<string>();
  for (const match of content.matchAll(VARIABLE_PATTERN)) {
    const name = match[1].trim();
    if (seen.has(name)) continue;
    seen.add(name);
    variables.push({ name, defaultValue: match[2]?.trim() });
  }
  return variables;
}

/**
 * Replaces each variable with its value, else its default. Variables with neither stay as
 * written; keys that are not valid variable names are ignored.
 */
export function fillVariables(content: string, values: Record<string, unknown>): string {
  const replacements = new Map<string, string>();
  for (const variable of extractVariables(content)) {
    const value = values[variable.name] ?? variable.defaultValue;
    if (value !== undefined) replacements.set(variable.name, String(value));
  }

  let filled = "";
  let cursor = 0;
  // Match only the name first. An unknown padded reference like
  // ${ wrapper:${snippet}} can still contain a variable we need to fill.
  for (const match of content.matchAll(/\$\{\s*([a-zA-Z_][\w\s]*)[:}]/g)) {
    if (match.index < cursor) continue;
    const value = replacements.get(match[1].trim());
    if (value === undefined) continue;

    const end = content.indexOf("}", match.index);
    if (end === -1) break;
    filled += content.slice(cursor, match.index) + value;
    cursor = end + 1;
  }
  return filled + content.slice(cursor);
}

/** Variables that have no default and were not given a value */
export function missingVariables(content: string, values: Record<string, unknown>): string[] {
  return extractVariables(content)
    .filter((variable) => values[variable.name] === undefined && variable.defaultValue === undefined)
    .map((variable) => variable.name);
}
