import { NextRequest, NextResponse } from 'next/server';

interface NormalizedFeedback {
  text: string;
  source: string;
  timestamp: string;
  userId?: string;
}

function parseCsv(raw: string): NormalizedFeedback[] {
  const lines  = raw.trim().split('\n');
  if (lines.length < 2) return [];

  const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/["']/g, ''));
  return lines.slice(1).flatMap(line => {
    const cols = line.split(',').map(c => c.trim().replace(/^["']|["']$/g, ''));
    const row: Record<string, string> = {};
    headers.forEach((h, i) => { row[h] = cols[i] ?? ''; });

    const text = row['text'] || row['feedback'] || row['message'] || row['content'];
    if (!text) return [];

    return [{
      text,
      source:    row['source'] || row['channel'] || row['platform'] || 'CSV Upload',
      timestamp: row['timestamp'] || row['date'] || row['created_at'] || new Date().toISOString(),
      userId:    row['user_id'] || row['userid'] || row['customer'] || undefined,
    }];
  });
}

function parseJsonFeedback(data: unknown): NormalizedFeedback[] {
  const items = Array.isArray(data) ? data : (typeof data === 'object' && data !== null && 'feedback' in data ? (data as any).feedback : null);
  if (!Array.isArray(items)) return [];

  return items.flatMap(item => {
    if (typeof item === 'string') {
      return [{ text: item, source: 'API', timestamp: new Date().toISOString() }];
    }
    if (typeof item === 'object' && item !== null) {
      const text = item.text || item.feedback || item.message || item.content;
      if (!text) return [];
      return [{
        text:      String(text),
        source:    item.source || item.channel || item.platform || 'API',
        timestamp: item.timestamp || item.date || item.created_at || new Date().toISOString(),
        userId:    item.user_id || item.userId || item.customer || undefined,
      }];
    }
    return [];
  });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const contentType = req.headers.get('content-type') ?? '';
    let normalized: NormalizedFeedback[] = [];

    if (contentType.includes('multipart/form-data')) {
      const form = await req.formData();
      const file = form.get('file');

      if (file instanceof Blob) {
        const text = await file.text();
        const filename = file instanceof File ? file.name : '';

        if (filename.endsWith('.csv') || contentType.includes('csv')) {
          normalized = parseCsv(text);
        } else {
          try {
            normalized = parseJsonFeedback(JSON.parse(text));
          } catch {
            normalized = parseCsv(text);
          }
        }
      }
    } else if (contentType.includes('text/csv')) {
      const text = await req.text();
      normalized = parseCsv(text);
    } else {
      const body = await req.json();
      normalized = parseJsonFeedback(body);
    }

    if (!normalized.length) {
      return NextResponse.json({ error: 'No valid feedback items found. Expected CSV or JSON with "text" field.' }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      count:   normalized.length,
      items:   normalized,
    });
  } catch (err) {
    console.error('[Feedback Upload] error:', err);
    return NextResponse.json({ error: 'Failed to parse feedback' }, { status: 500 });
  }
}
