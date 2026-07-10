export function formatForCursor(rec: any, spec: any, tickets: any[]): string {
  const lines: string[] = [];

  lines.push(rec.feature || rec.title || 'Feature');
  lines.push('');
  lines.push('Why this matters');
  lines.push(rec.description || '');
  lines.push('');
  lines.push('Customer evidence:');
  const feedback: any[] = rec.supportingFeedback || [];
  feedback.slice(0, 2).forEach((f: any) => {
    const text = typeof f === 'string' ? f : (f.feedback || f.text || '');
    if (text) lines.push(`"${text}"`);
  });
  lines.push('');

  if (spec) {
    lines.push('What to build');
    const uiComponents: any[] = spec.ui_changes?.new_components || [];
    if (uiComponents.length > 0) {
      const c = uiComponents[0];
      lines.push(`UI: ${typeof c === 'string' ? c : `${c.component} — ${c.description}`}`);
    }
    if (spec.workflow_changes?.delta_summary) {
      lines.push(`Backend: ${spec.workflow_changes.delta_summary}`);
    }
    const tables: any[] = spec.data_model_changes?.new_tables || [];
    if (tables.length > 0) {
      const t = tables[0];
      lines.push(`Data: ${t.table || t.table_name} — ${t.reason}`);
    }
    lines.push('');
  }

  if (tickets.length > 0) {
    lines.push('Tasks');
    tickets.forEach((t: any, i: number) => {
      lines.push(`T-${String(i + 1).padStart(2, '0')}: ${t.title}`);
      if (t.filePath || t.file_path) lines.push(`File: ${t.filePath || t.file_path}`);
      if (t.description) lines.push(t.description);
      const acs: string[] = t.acceptance_criteria || [];
      if (acs[0]) lines.push(`AC: ${acs[0]}`);
    });
    lines.push('');
  }

  if (spec?.acceptance_criteria?.length > 0) {
    lines.push('Definition of done');
    (spec.acceptance_criteria as any[]).forEach((ac: any) => {
      lines.push(`☐ ${ac.criterion || ac}`);
    });
  }

  return lines.join('\n');
}
