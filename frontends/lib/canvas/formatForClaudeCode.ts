export function formatForClaudeCode(rec: any, spec: any, tickets: any[]): string {
  const lines: string[] = [];

  lines.push(`TASK: ${rec.feature || rec.title || 'Feature'}`);
  lines.push('');
  lines.push('CONTEXT:');
  lines.push(rec.description || '');
  lines.push('');
  lines.push('Customer validation:');
  const feedback: any[] = rec.supportingFeedback || [];
  feedback.slice(0, 3).forEach((f: any) => {
    const text = typeof f === 'string' ? f : (f.feedback || f.text || '');
    if (text) lines.push(`- ${text}`);
  });
  lines.push('');

  if (spec) {
    lines.push('WHAT TO BUILD:');
    const uiComponents: any[] = spec.ui_changes?.new_components || [];
    if (uiComponents.length > 0) {
      const c = uiComponents[0];
      lines.push(typeof c === 'string' ? c : `${c.component} — ${c.description}`);
    }
    if (spec.workflow_changes?.delta_summary) {
      lines.push(spec.workflow_changes.delta_summary);
    }
    const tables: any[] = spec.data_model_changes?.new_tables || [];
    if (tables.length > 0) {
      const t = tables[0];
      lines.push(`${t.table || t.table_name}: ${t.reason}`);
    }
    lines.push('');
  }

  const filePaths = tickets
    .map((t: any) => t.filePath || t.file_path)
    .filter(Boolean) as string[];
  if (filePaths.length > 0) {
    lines.push('FILES LIKELY INVOLVED:');
    filePaths.forEach(p => lines.push(`- ${p}`));
    lines.push('');
  }

  if (spec?.acceptance_criteria?.length > 0) {
    lines.push('ACCEPTANCE CRITERIA:');
    (spec.acceptance_criteria as any[]).forEach((ac: any) => {
      lines.push(ac.criterion || ac);
    });
    lines.push('');
  }

  lines.push('DO NOT change anything not listed above.');

  return lines.join('\n');
}
