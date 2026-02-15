/**
 * Parses a document for [limit=N] tags and identifies lines that exceed the limit.
 */

const HEADING_WITH_LIMIT = /^(#{1,6})\s+.*\[limit=(\d+)\]/;
const STANDALONE_LIMIT = /^\[limit=(\d+)\]/;
// Unchecked task: - [ ] or * [ ] with optional whitespace.
const UNCHECKED_TASK = /^\s*[-*]\s*\[\s*\]/;
// Checked task: - [x] or * [x] (case insensitive).
const CHECKED_TASK = /^\s*[-*]\s*\[\s*[xX]\s*\]/;

export interface SectionLimit {
  limit: number;
  startLine: number;
  endLine: number;
}

export interface ParseResult {
  /** 0-based line numbers that exceed their section's limit */
  overLimitLines: Set<number>;
}

export interface ParseOptions {
  /** When true, count both unchecked [ ] and checked [x] tasks. When false, count only unchecked. */
  countCompleted: boolean;
}

/**
 * Parse document text and return line numbers that exceed their section limit.
 */
export function parseLimitSections(text: string, options: ParseOptions): ParseResult {
  const overLimitLines = new Set<number>();
  const lines = text.split("\n");

  let currentLimit: number | null = null;
  let currentSectionStart = 0;
  let currentHeadingLevel = 0;
  let taskCount = 0;
  let lastWasHeader = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Check for heading with inline [limit=N]
    const headingMatch = line.match(HEADING_WITH_LIMIT);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const limit = parseInt(headingMatch[2], 10);
      currentHeadingLevel = level;
      currentLimit = limit;
      currentSectionStart = i;
      taskCount = 0;
      lastWasHeader = true;
      continue;
    }

    // Check for standalone [limit=N] (at doc start or right after a header)
    const standaloneMatch = trimmed.match(STANDALONE_LIMIT);
    if (standaloneMatch && (lastWasHeader || i === 0)) {
      currentLimit = parseInt(standaloneMatch[1], 10);
      taskCount = 0;
      lastWasHeader = false;
      continue;
    }

    // Check for header without [limit=N] - ends section if same or higher level
    const headerMatch = line.match(/^(#{1,6})\s/);
    if (headerMatch) {
      const level = headerMatch[1].length;
      if (currentHeadingLevel === 0 || level <= currentHeadingLevel) {
        // New section (no limit) - reset
        currentHeadingLevel = level;
        currentLimit = null;
        taskCount = 0;
      }
      lastWasHeader = true;
      continue;
    }

    lastWasHeader = false;

    // Count tasks (unchecked only, or both if countCompleted)
    const isTask =
      UNCHECKED_TASK.test(line) ||
      (options.countCompleted && CHECKED_TASK.test(line));
    if (isTask && currentLimit !== null) {
      taskCount++;
      if (taskCount > currentLimit) {
        overLimitLines.add(i);
      }
    }
  }

  return { overLimitLines };
}
