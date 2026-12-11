/**
 * CV text extraction.
 *
 * Reads a PDF, DOCX or TXT buffer and returns the plain text inside.
 * No skill extraction here — that lives in `utils/skills.ts`.
 *
 * Libs used:
 *   - `pdf-parse`  → PDF (allocates a parser, must be destroyed)
 *   - `mammoth`    → DOCX
 *   - native UTF-8 → TXT
 *
 * The 5 MB upload cap is enforced upstream by multer in routes/cv.ts.
 * Unsupported MIME types throw; the caller (routes/cv.ts) returns 400.
 */
import { PDFParse } from 'pdf-parse';
import mammoth from 'mammoth';

export type SupportedMime =
  | 'application/pdf'
  | 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  | 'text/plain';

export const SUPPORTED_MIMES: readonly SupportedMime[] = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
];

export async function extractTextFromBuffer(buffer: Buffer, mime: string): Promise<string> {
  switch (mime) {
    case 'application/pdf': {
      const parser = new PDFParse({ data: buffer });
      try {
        const out = await parser.getText();
        return out.text ?? '';
      } finally {
        await parser.destroy();
      }
    }
    case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {
      const out = await mammoth.extractRawText({ buffer });
      return out.value ?? '';
    }
    case 'text/plain': {
      return buffer.toString('utf8');
    }
    default:
      throw new Error(`Unsupported mime type: ${mime}`);
  }
}
