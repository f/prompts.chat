/**
 * Variable Detection Utility
 * Detects common variable-like patterns in text that could be converted
 * to our supported format: ${variableName} or ${variableName:default}
 */

export interface DetectedVariable {
  original: string;
  name: string;
  defaultValue?: string;
  pattern: VariablePattern;
  startIndex: number;
  endIndex: number;
}

export type VariablePattern = 
  | "double_bracket"      // [[name]] or [[ name ]]
  | "double_curly"        // {{name}} or {{ name }}
  | "single_bracket"      // [NAME] or [name]
  | "single_curly"        // {NAME} or {name}
  | "angle_bracket"       // <NAME> or <name>
  | "percent"             // %NAME% or %name%
  | "dollar_curly";       // ${name} (already our format)

interface PatternConfig {
  pattern: VariablePattern;
  regex: RegExp;
  extractName: (match: RegExpExecArray) => string;
  extractDefault?: (match: RegExpExecArray) => string | undefined;
}

// Patterns to detect, ordered by specificity (more specific first)
const PATTERNS: PatternConfig[] = [
  // Double bracket: [[name]] or [[ name ]] or [[name: default]]
  {
    pattern: "double_bracket",
    regex: /\[\[\s*([a-zA-Z_][a-zA-Z0-9_\s]*?)(?:\s*:\s*([^\]]*?))?\s*\]\]/g,
    extractName: (m) => m[1].trim(),
    extractDefault: (m) => m[2]?.trim(),
  },
  // Double curly: {{name}} or {{ name }} or {{name: default}}
  {
    pattern: "double_curly",
    regex: /\{\{\s*([a-zA-Z_][a-zA-Z0-9_\s]*?)(?:\s*:\s*([^}]*?))?\s*\}\}/g,
    extractName: (m) => m[1].trim(),
    extractDefault: (m) => m[2]?.trim(),
  },
  // Our supported format (to exclude from warnings)
  {
    pattern: "dollar_curly",
    regex: /\$\{([a-zA-Z_][a-zA-Z0-9_\s]*?)(?::([^}]*))?\}/g,
    extractName: (m) => m[1].trim(),
  },
  // Single bracket with uppercase or placeholder-like: [NAME] or [Your Name]
  {
    pattern: "single_bracket",
    regex: /\[([A-Z][A-Z0-9_\s]*|[A-Za-z][a-zA-Z0-9_]*(?:\s+[A-Za-z][a-zA-Z0-9_]*)*)\]/g,
    extractName: (m) => m[1].trim(),
  },
  // Single curly with uppercase: {NAME} or {Your Name}
  {
    pattern: "single_curly",
    regex: /\{([A-Z][A-Z0-9_\s]*|[A-Za-z][a-zA-Z0-9_]*(?:\s+[A-Za-z][a-zA-Z0-9_]*)*)\}/g,
    extractName: (m) => m[1].trim(),
  },
  // Angle brackets: <NAME> or <name>
  {
    pattern: "angle_bracket",
    regex: /<([A-Z][A-Z0-9_\s]*|[a-zA-Z_][a-zA-Z0-9_\s]*)>/g,
    extractName: (m) => m[1].trim(),
  },
  // Percent signs: %NAME% or %name%
  {
    pattern: "percent",
    regex: /%([a-zA-Z_][a-zA-Z0-9_]*)%/g,
    extractName: (m) => m[1].trim(),
  },
];

// Common false positives to ignore
const FALSE_POSITIVES = new Set([
  // HTML/XML common tags
  "div", "span", "p", "a", "br", "hr", "img", "input", "button",
  "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "table",
  "tr", "td", "th", "thead", "tbody", "form", "label", "select",
  "option", "textarea", "script", "style", "link", "meta", "head",
  "body", "html", "section", "article", "nav", "header", "footer",
  "main", "aside", "figure", "figcaption", "strong", "em", "code",
  "pre", "blockquote", "cite", "abbr", "address", "b", "i", "u",
  // Common programming constructs
  "if", "else", "for", "while", "switch", "case", "break", "return",
  "function", "class", "const", "let", "var", "import", "export",
  "default", "try", "catch", "finally", "throw", "new", "this",
  "null", "undefined", "true", "false", "typeof", "instanceof",
  // JSON structure keywords (when in context)
  "type", "id", "key", "value", "data", "items", "properties",
]);

/**
 * Check if we're inside a JSON string context
 */
function isInsideJsonString(text: string, index: number): boolean {
  let inString = false;
  for (let i = 0; i < index; i++) {
    if (text[i] === '"' && (i === 0 || text[i - 1] !== '\\')) {
      inString = !inString;
    }
  }
  return inString;
}

/**
 * Normalize a Markdown reference label for matching: collapse internal
 * whitespace, trim, and case-fold (upper then lower approximates CommonMark
 * Unicode case folding, e.g. "Straße" and "STRASSE" both become "strasse")
 */
function normalizeReferenceLabel(label: string): string {
  return label.replace(/\s+/g, " ").trim().toUpperCase().toLowerCase();
}

/**
 * Check if the character at `index` is backslash-escaped (preceded by an odd
 * number of backslashes)
 */
function isEscaped(text: string, index: number): boolean {
  let backslashes = 0;
  for (let i = index - 1; i >= 0 && text[i] === "\\"; i--) backslashes++;
  return backslashes % 2 === 1;
}

/**
 * Check if a single-bracket match is part of Markdown link/image syntax:
 * inline links/images `[text](url)`, `![alt](src)`, full/collapsed reference
 * links `[text][ref]`, `[text][]`, reference definitions `[ref]: url`, and
 * shortcut references `[ref]` that have a matching definition in the text.
 */
function isMarkdownLinkSyntax(
  text: string,
  startIndex: number,
  endIndex: number,
  label: string,
  referenceLabels: Set<string>
): boolean {
  const before = startIndex > 0 ? text[startIndex - 1] : "";
  const after = text[endIndex] ?? "";

  // Image `![alt]` or second part of a reference link `[text][ref]`
  // (a `]]` before the match closes a double-bracket placeholder, not link text)
  // (an escaped `\!` is literal text, not an image opener)
  if (before === "!" && !isEscaped(text, startIndex - 1)) return true;
  if (before === "]" && text[startIndex - 2] !== "]") return true;
  // Inline link `[text](url)` or reference link `[text][ref]` / `[text][]`
  // (a following `[[` opens a double-bracket placeholder, not a reference)
  if (after === "(") return true;
  if (after === "[" && text[endIndex + 1] !== "[") return true;
  // Reference definition `[ref]: url` or shortcut reference `[ref]` with a
  // matching definition (definitions are only collected when they have a
  // destination, so a bare `[NAME]:` still converts)
  return referenceLabels.has(normalizeReferenceLabel(label));
}

/**
 * Remove fenced code blocks, where CommonMark does not recognize reference
 * definitions. A backtick fence's info string cannot contain a backtick; a
 * closing fence uses the same character, is at least as long as the opening
 * one and is followed only by spaces or tabs. An unclosed fence runs to the end
 * of the text.
 */
function stripFencedCodeBlocks(text: string): string {
  return text.replace(
    /^ {0,3}(?:(`{3,})[^`\n]*\n[\s\S]*?(?:^ {0,3}\1`*[ \t]*$|(?![\s\S]))|(~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\2~*[ \t]*$|(?![\s\S])))/gm,
    ""
  );
}

// A destination can stand alone or be followed by a title, never arbitrary text
// such as the rest of a heading on the line after "[NAME]:".
function hasReferenceDestination(text: string): boolean {
  const destination = /^(?:<(?:[^<>\\\n]|\\[^\n])*>|(?!<)[^ \t\n]+)/.exec(text)?.[0];
  if (!destination) return false;

  // Bare destinations require balanced, unescaped parentheses.
  if (!destination.startsWith("<")) {
    let depth = 0;
    for (let i = 0; i < destination.length; i++) {
      const char = destination[i];
      if (char < " " || char === "\x7f") return false;
      if (char === "(" && !isEscaped(destination, i)) depth++;
      if (char === ")" && !isEscaped(destination, i)) depth--;
      if (depth < 0) return false;
    }
    if (depth !== 0) return false;
  }

  const rest = text.slice(destination.length);
  if (/^[ \t]*(?:\n|$)/.test(rest)) return true;
  // Titles may wrap across lines but cannot contain a blank line.
  const title = /^[ \t]+(?:"(?:[^"\\]|\\[\s\S])*"|'(?:[^'\\]|\\[\s\S])*'|\((?:[^()\\]|\\[\s\S])*\))[ \t]*(?:\n|$)/.exec(rest);
  return !!title && !/\n[ \t]*\n/.test(title[0]);
}

/**
 * Collect labels of Markdown reference definitions (`[ref]: url`). Labels may
 * span lines (but not blank lines) and cannot contain an unescaped `[`; the
 * destination may be on the next line.
 */
function getMarkdownReferenceLabels(text: string): Set<string> {
  const labels = new Set<string>();
  const definitionPattern = /^ {0,3}\[((?:[^[\]\\\n]|\\[^\n]|\n(?![ \t]*\n))+)\]:[ \t]*(?:\n[ \t]*)?/gm;
  // Normalize only the Markdown scan so variable offsets still refer to the original text.
  const searchable = stripFencedCodeBlocks(text.replace(/\r\n?/g, "\n"));
  let match: RegExpExecArray | null;
  while ((match = definitionPattern.exec(searchable)) !== null) {
    if (!hasReferenceDestination(searchable.slice(definitionPattern.lastIndex))) continue;
    labels.add(normalizeReferenceLabel(match[1]));
  }
  return labels;
}

/**
 * Detect variable-like patterns in text
 * Returns detected variables that are NOT in our supported format
 */
export function detectVariables(text: string): DetectedVariable[] {
  const detected: DetectedVariable[] = [];
  const seenRanges: Array<[number, number]> = [];
  
  // Track our supported format positions to exclude them
  const supportedVars = new Set<string>();
  const dollarCurlyPattern = /\$\{([a-zA-Z_][a-zA-Z0-9_\s]*?)(?::([^}]*))?\}/g;
  let match: RegExpExecArray | null;
  const referenceLabels = getMarkdownReferenceLabels(text);
  
  while ((match = dollarCurlyPattern.exec(text)) !== null) {
    seenRanges.push([match.index, match.index + match[0].length]);
    supportedVars.add(match[0]);
  }
  
  // Check each pattern
  for (const config of PATTERNS) {
    // Skip our supported format pattern for detection
    if (config.pattern === "dollar_curly") continue;
    
    const regex = new RegExp(config.regex.source, config.regex.flags);
    
    while ((match = regex.exec(text)) !== null) {
      const startIndex = match.index;
      const endIndex = startIndex + match[0].length;
      
      // Check if this range overlaps with any already detected range
      const overlaps = seenRanges.some(
        ([start, end]) => 
          (startIndex >= start && startIndex < end) ||
          (endIndex > start && endIndex <= end)
      );
      
      if (overlaps) continue;
      
      const name = config.extractName(match);
      
      // Skip false positives
      if (FALSE_POSITIVES.has(name.toLowerCase())) continue;
      
      // Skip very short names (likely not variables)
      if (name.length < 2) continue;
      
      // Preserve Markdown links and images like [text](url) or ![alt](src)
      if (
        config.pattern === "single_bracket" &&
        isMarkdownLinkSyntax(text, startIndex, endIndex, match[1], referenceLabels)
      ) {
        continue;
      }
      
      // For angle brackets, be more strict
      if (config.pattern === "angle_bracket") {
        if (!/^[A-Z]/.test(name) && !name.includes(" ")) continue;
      }
      
      // For single curly/bracket in JSON context, be more careful
      if (
        (config.pattern === "single_curly" || config.pattern === "single_bracket") &&
        isInsideJsonString(text, startIndex)
      ) {
        if (!/^[A-Z]/.test(name) && !name.includes(" ")) continue;
      }
      
      const defaultValue = config.extractDefault?.(match);
      
      detected.push({
        original: match[0],
        name,
        defaultValue,
        pattern: config.pattern,
        startIndex,
        endIndex,
      });
      
      seenRanges.push([startIndex, endIndex]);
    }
  }
  
  // Sort by position and remove duplicates
  return detected
    .sort((a, b) => a.startIndex - b.startIndex)
    .filter((v, i, arr) => 
      i === 0 || v.original !== arr[i - 1].original || v.startIndex !== arr[i - 1].startIndex
    );
}

/**
 * Convert a detected variable to our supported format
 */
export function convertToSupportedFormat(variable: DetectedVariable): string {
  // Normalize name: lowercase, replace spaces with underscores
  const normalizedName = variable.name
    .toLowerCase()
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_]/g, "");
  
  if (variable.defaultValue) {
    return `\${${normalizedName}:${variable.defaultValue}}`;
  }
  
  return `\${${normalizedName}}`;
}

/**
 * Convert all detected variables in text to our supported format
 */
export function convertAllVariables(text: string): string {
  const detected = detectVariables(text);
  
  if (detected.length === 0) return text;
  
  // Sort by position descending to replace from end to start
  const sorted = [...detected].sort((a, b) => b.startIndex - a.startIndex);
  
  let result = text;
  for (const variable of sorted) {
    const converted = convertToSupportedFormat(variable);
    result = result.slice(0, variable.startIndex) + converted + result.slice(variable.endIndex);
  }
  
  return result;
}

/**
 * Alias for convertAllVariables - normalizes all variable formats to ${var}
 */
export const normalize = convertAllVariables;

/**
 * Alias for detectVariables
 */
export const detect = detectVariables;

/**
 * Get a human-readable pattern description
 */
export function getPatternDescription(pattern: VariablePattern): string {
  switch (pattern) {
    case "double_bracket": return "[[...]]";
    case "double_curly": return "{{...}}";
    case "single_bracket": return "[...]";
    case "single_curly": return "{...}";
    case "angle_bracket": return "<...>";
    case "percent": return "%...%";
    case "dollar_curly": return "${...}";
  }
}

/**
 * Extract variables from our supported ${var} or ${var:default} format
 */
export function extractVariables(text: string): Array<{ name: string; defaultValue?: string }> {
  const regex = /\$\{([a-zA-Z_][a-zA-Z0-9_\s]*?)(?::([^}]*))?\}/g;
  const variables: Array<{ name: string; defaultValue?: string }> = [];
  let match: RegExpExecArray | null;
  
  while ((match = regex.exec(text)) !== null) {
    variables.push({
      name: match[1].trim(),
      defaultValue: match[2]?.trim(),
    });
  }
  
  return variables;
}

/**
 * Compile a prompt template with variable values
 */
export function compile(
  template: string, 
  values: Record<string, string>,
  options: { useDefaults?: boolean } = {}
): string {
  const { useDefaults = true } = options;
  
  return template.replace(
    /\$\{([a-zA-Z_][a-zA-Z0-9_\s]*?)(?::([^}]*))?\}/g,
    (match, name, defaultValue) => {
      const trimmedName = name.trim();
      if (trimmedName in values) {
        return values[trimmedName];
      }
      if (useDefaults && defaultValue !== undefined) {
        return defaultValue.trim();
      }
      return match; // Keep original if no value and no default
    }
  );
}
