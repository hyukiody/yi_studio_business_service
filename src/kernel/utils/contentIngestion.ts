/**
 * Content Ingestion Engine — O(MlogM) Complexity
 *
 * Time Complexity: O(MlogM) where M = total markdown files
 * - Filesystem traversal: O(M)
 * - Parse frontmatter: O(M)
 * - Sort by date (chronological): O(MlogM)
 *
 * Space Complexity: O(M) for metadata in V8 heap
 *
 * Server-side execution: No JavaScript shipped to client
 */

import fs from 'fs';
import path from 'path';

/**
 * News entry from parsed markdown file
 * ISP Interface: Only required fields for feed rendering
 */
export interface IFeedEntry {
  id: string;
  title: string;
  subtitle: string;
  isoDateString: string;
  content: string;
  tags?: string[];
  author?: string;
}

/**
 * Paginated response DTO
 */
export interface IPaginationResponse<T> {
  data: T[];
  pagination: {
    limit: number;
    offset: number;
    total: number;
    hasMore: boolean;
  };
}

/**
 * Parse YAML-like frontmatter from markdown file (supports both LF and CRLF)
 * Time Complexity: O(L) where L = file length
 */
export function parseFrontmatter(content: string): Record<string, unknown> {
  const normalized = content.replace(/\r\n/g, '\n');
  const frontmatterRegex = /^---\n([\s\S]*?)\n---(?:\n|$)/;
  const match = normalized.match(frontmatterRegex);

  if (!match) return {};

  const fm = match[1];
  const result: Record<string, unknown> = {};

  fm.split('\n').forEach((line) => {
    const [key, ...valueParts] = line.split(':');
    const trimmedKey = key?.trim();
    if (!trimmedKey) return;

    const rawValue = valueParts.join(':').trim();
    if (rawValue.startsWith('[') && rawValue.endsWith(']')) {
      const inner = rawValue.slice(1, -1).trim();
      result[trimmedKey] = inner
        ? inner
            .split(',')
            .map((item) => item.trim().replace(/^["']|["']$/g, ''))
            .filter(Boolean)
        : [];
    } else {
      result[trimmedKey] = rawValue.replace(/^["']|["']$/g, '');
    }
  });

  return result;
}

/**
 * Extract clean plain-text excerpt from markdown body (after frontmatter)
 */
export function extractContent(content: string): string {
  const normalized = content.replace(/\r\n/g, '\n');
  const withoutFrontmatter = normalized.replace(/^---\n[\s\S]*?\n---(?:\n|$)/, '');
  const plainBody = withoutFrontmatter
    .split('\n')
    .filter((line) => !line.trim().startsWith('#'))
    .join(' ')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  if (plainBody.length <= 200) {
    return plainBody;
  }
  return `${plainBody.substring(0, 200).trimEnd()}...`;
}

/**
 * Ingest markdown files from content/news directory
 * Time Complexity: O(MlogM) due to chronological sort
 *
 * @returns Array of feed entries sorted by date (newest first)
 */
export async function ingestNewsFeed(): Promise<IFeedEntry[]> {
  const newsDir = path.join(process.cwd(), 'content', 'news');

  try {
    const files = fs
      .readdirSync(newsDir)
      .filter((file) => file.endsWith('.md') || file.endsWith('.mdx'))
      .filter((file) => file !== 'README.md');

    const entries: IFeedEntry[] = files.map((file) => {
      const filePath = path.join(newsDir, file);
      const content = fs.readFileSync(filePath, 'utf-8');
      const frontmatter = parseFrontmatter(content);
      const bodyContent = extractContent(content);

      let isoDate = '2026-03-21';
      if (/^\d{4}-\d{2}-\d{2}/.test(file)) {
        isoDate = file.substring(0, 10);
      } else if (frontmatter.date) {
        isoDate = String(frontmatter.date);
      }

      return {
        id: file.replace(/\.(md|mdx)$/, ''),
        title: String(frontmatter.title || file),
        subtitle: String(frontmatter.description || ''),
        isoDateString: `${isoDate}T00:00:00Z`,
        content: bodyContent,
        tags: Array.isArray(frontmatter.tags) ? (frontmatter.tags as string[]) : [],
        author: String(frontmatter.author || ''),
      };
    });

    entries.sort(
      (a, b) =>
        new Date(b.isoDateString).getTime() - new Date(a.isoDateString).getTime()
    );

    return entries;
  } catch (error) {
    console.error('Content ingestion failed:', error);
    return [];
  }
}

/**
 * Get paginated feed entries using offset pagination
 */
export async function getPaginatedFeed(
  limit: number = 10,
  offset: number = 0
): Promise<IPaginationResponse<IFeedEntry>> {
  const allEntries = await ingestNewsFeed();
  const total = allEntries.length;
  const paginatedEntries = allEntries.slice(offset, offset + limit);

  return {
    data: paginatedEntries,
    pagination: {
      limit,
      offset,
      total,
      hasMore: offset + limit < total,
    },
  };
}

/**
 * Get single feed entry by ID
 */
export async function getFeedEntryById(id: string): Promise<IFeedEntry | null> {
  const allEntries = await ingestNewsFeed();
  return allEntries.find((entry) => entry.id === id) || null;
}
