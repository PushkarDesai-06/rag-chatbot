import type { Chunk } from '@/lib/types';

const CHUNK_SIZE = 500;
const OVERLAP = 50;

/**
 * Fixed-size chunking with overlap and sentence-boundary preference.
 *
 * Strategy: split text into ~500-char segments with 50-char overlap between
 * consecutive chunks. When possible the split point is walked back to the
 * nearest sentence-ending punctuation so embeddings cover complete thoughts.
 */
export function chunkText(text: string): Chunk[] {
  const chunks: Chunk[] = [];
  let start = 0;

  while (start < text.length) {
    let end = Math.min(start + CHUNK_SIZE, text.length);

    // Try to break at a sentence boundary within the last 80 chars of the window
    if (end < text.length) {
      const searchFrom = Math.max(start, end - 80);
      const window = text.slice(searchFrom, end);
      // Find the last sentence terminator followed by whitespace
      const match = window.match(/[.!?][\s]/g);
      if (match) {
        const lastTerminator = window.lastIndexOf(match[match.length - 1]);
        if (lastTerminator > 0) {
          end = searchFrom + lastTerminator + 2; // include the terminator + space
        }
      }
    }

    const chunkText = text.slice(start, end).trim();
    if (chunkText.length > 0) {
      chunks.push({
        text: chunkText,
        chunkIndex: chunks.length,
        startChar: start,
        endChar: end,
      });
    }

    // If we consumed to the end of the text, we're done
    if (end >= text.length) break;

    // Next chunk starts with OVERLAP chars of context from this chunk
    start = end - OVERLAP;
    if (start <= 0) break;
  }

  return chunks;
}
