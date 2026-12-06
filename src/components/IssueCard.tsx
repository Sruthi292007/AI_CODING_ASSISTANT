import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import type { CodeIssue } from '@/lib/supabase';

const SEVERITY_META: Record<CodeIssue['severity'], { icon: typeof XCircle; label: string; cls: string }> = {
  error: { icon: XCircle, label: 'Error', cls: 'text-rose-400 bg-rose-500/10 border-rose-500/25' },
  warning: { icon: AlertTriangle, label: 'Warning', cls: 'text-amber-400 bg-amber-500/10 border-amber-500/25' },
  info: { icon: Info, label: 'Info', cls: 'text-sky-400 bg-sky-500/10 border-sky-500/25' },
};

export function IssueCard({ issue }: { issue: CodeIssue }) {
  const meta = SEVERITY_META[issue.severity];
  const Icon = meta.icon;
  return (
    <div className={`rounded-xl border p-3.5 ${meta.cls}`}>
      <div className="flex items-start gap-2.5">
        <Icon className="w-4 h-4 mt-0.5 shrink-0" />
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span>Line {issue.line}</span>
            <span className="opacity-70">· {meta.label}</span>
          </div>
          <p className="text-sm text-slate-200 mt-1 leading-relaxed">{issue.message}</p>
          {issue.suggestion && issue.suggestion !== issue.message && (
            <pre className="mt-2 rounded-lg bg-slate-950/70 border border-slate-800 p-2.5 text-xs font-mono text-emerald-300 overflow-x-auto whitespace-pre-wrap">
              {issue.suggestion}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, hint }: { icon: typeof CheckCircle2; title: string; hint: string }) {
  return (
    <div className="text-center py-10 px-4">
      <div className="w-12 h-12 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center mx-auto mb-3">
        <Icon className="w-6 h-6 text-slate-400" />
      </div>
      <p className="text-sm font-medium text-slate-300">{title}</p>
      <p className="text-xs text-slate-500 mt-1">{hint}</p>
    </div>
  );
}
