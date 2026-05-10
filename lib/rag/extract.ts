import { parse } from 'csv-parse/sync';

export async function extractText(buffer: Buffer, filename: string): Promise<string> {
  const ext = filename.toLowerCase().split('.').pop();

  if (ext === 'pdf') {
    // pdf-parse v2 uses a class-based API; dynamic import keeps it server-side only
    const { PDFParse } = await import('pdf-parse');
    const parser = new PDFParse({ data: new Uint8Array(buffer) });
    const result = await parser.getText();
    return result.text;
  }

  if (ext === 'txt') {
    return buffer.toString('utf-8');
  }

  if (ext === 'csv') {
    const records = parse(buffer.toString('utf-8'), {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    }) as Record<string, string>[];

    return records
      .map((row) => Object.entries(row).map(([k, v]) => `${k}: ${v}`).join(', '))
      .join('\n');
  }

  throw new Error(`Unsupported file type: .${ext}. Use PDF, TXT, or CSV.`);
}
