interface CodeIssue {
  line: number;
  severity: 'error' | 'warning' | 'info';
  message: string;
  suggestion: string;
}

interface EditorProps {
  code: string;
  onChange: (code: string) => void;
  language: string;
  issues: CodeIssue[];
  onCursorLineChange?: (line: number) => void;
}

const SEVERITY_STYLES: Record<CodeIssue['severity'], { bg: string; dot: string }> = {
  error: { bg: 'bg-rose-500/10', dot: 'bg-rose-400' },
  warning: { bg: 'bg-amber-500/10', dot: 'bg-amber-400' },
  info: { bg: 'bg-sky-500/10', dot: 'bg-sky-400' },
};

export default function Editor({ code, onChange, language, issues, onCursorLineChange }: EditorProps) {
  const lines = code.split('\n');
  const issueLines = new Map<number, CodeIssue>();
  for (const issue of issues) {
    if (!issueLines.has(issue.line)) issueLines.set(issue.line, issue);
  }

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onChange(e.target.value);
    const lineNum = e.target.value.slice(0, e.target.selectionStart).split('\n').length;
    onCursorLineChange?.(lineNum);
  };

  const handleCaret = (e: React.SyntheticEvent<HTMLTextAreaElement>) => {
    const lineNum = e.currentTarget.value.slice(0, e.currentTarget.selectionStart).split('\n').length;
    onCursorLineChange?.(lineNum);
  };

  return (
    <div className="relative flex h-full overflow-hidden bg-slate-950/60">
      <div className="select-none py-4 pl-4 pr-2 text-right font-mono text-sm leading-6 text-slate-600 min-w-[3.5rem]">
        {lines.map((_, i) => {
          const issue = issueLines.get(i + 1);
          return (
            <div key={i} className="flex items-center justify-end gap-1.5">
              {issue && <span className={`w-1.5 h-1.5 rounded-full ${SEVERITY_STYLES[issue.severity].dot}`} />}
              <span className={issue ? 'text-slate-300 font-medium' : ''}>{i + 1}</span>
            </div>
          );
        })}
      </div>

      <div className="relative flex-1">
        <textarea
          value={code}
          onChange={handleChange}
          onKeyUp={handleCaret}
          onClick={handleCaret}
          spellCheck={false}
          aria-label={`Code editor (${language})`}
          className="absolute inset-0 w-full h-full resize-none bg-transparent py-4 pr-4 pl-3 font-mono text-sm leading-6 text-slate-100 placeholder-slate-600 focus:outline-none whitespace-pre overflow-auto"
          placeholder={`Write your ${language} code here...`}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 py-4 pr-4 pl-3 font-mono text-sm leading-6 whitespace-pre"
        >
          {lines.map((_, i) => {
            const issue = issueLines.get(i + 1);
            return (
              <div key={i} className={`-mx-3 px-3 min-h-6 ${issue ? SEVERITY_STYLES[issue.severity].bg : ''}`}>
                {lines[i].length === 0 ? ' ' : ''}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
