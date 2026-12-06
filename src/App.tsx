import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Code2,
  Eraser,
  FileCode2,
  FolderOpen,
  Info,
  Lightbulb,
  Loader2,
  MessageSquare,
  Search,
  Sparkles,
  Trash2,
  Wand2,
  X,
  XCircle,
} from 'lucide-react';

import Editor from '@/components/Editor';
import Chatbot, { type ChatMessage } from '@/components/Chatbot';
import { EmptyState, IssueCard } from '@/components/IssueCard';
import { LANGUAGES, STARTERS, type LanguageId } from '@/lib/languages';
import {
  callAi,
  deleteSnippet,
  listSnippets,
  saveSnippet,
  updateSnippet,
  type AnalyzeResult,
  type CodeIssue,
  type OptimizeResult,
  type Snippet,
} from '@/lib/supabase';

type Panel = 'issues' | 'explain' | 'optimize' | 'snippets';
type Tab = 'editor' | 'chat';

interface ExplainLine {
  line: number;
  text: string;
}

export default function App() {
  const [language, setLanguage] = useState<LanguageId>('python');
  const [code, setCode] = useState(STARTERS.python.code);
  const [cursorLine, setCursorLine] = useState(1);

  const [issues, setIssues] = useState<CodeIssue[]>([]);
  const [summary, setSummary] = useState('');
  const [explainLines, setExplainLines] = useState<ExplainLine[]>([]);
  const [optimizeResult, setOptimizeResult] = useState<OptimizeResult | null>(null);
  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const [activeSnippetId, setActiveSnippetId] = useState<string | null>(null);

  const [panel, setPanel] = useState<Panel>('issues');
  const [tab, setTab] = useState<Tab>('editor');
  const [working, setWorking] = useState<'analyze' | 'explain' | 'optimize' | null>(null);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveTitle, setSaveTitle] = useState('');

  const toastTimer = useRef<number | undefined>(undefined);
  const showToast = useCallback((kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const languageLabel = useMemo(
    () => LANGUAGES.find((l) => l.id === language)?.label ?? language,
    [language],
  );

  const refreshSnippets = useCallback(async () => {
    try {
      setSnippets(await listSnippets());
    } catch {
      showToast('err', 'Could not load your saved snippets.');
    }
  }, [showToast]);

  useEffect(() => {
    void refreshSnippets();
  }, [refreshSnippets]);

  const changeLanguage = (id: LanguageId) => {
    setLanguage(id);
    setIssues([]);
    setExplainLines([]);
    setOptimizeResult(null);
    setActiveSnippetId(null);
    setCode(STARTERS[id].code);
  };

  const runAi = async (kind: 'analyze' | 'explain' | 'optimize') => {
    if (!code.trim()) {
      showToast('err', 'Write some code first.');
      return;
    }
    setWorking(kind);
    setPanel(kind === 'analyze' ? 'issues' : kind === 'explain' ? 'explain' : 'optimize');
    try {
      if (kind === 'analyze') {
        const res = await callAi<AnalyzeResult>('analyze', { language, code });
        setIssues(res.issues ?? []);
        setSummary(res.summary ?? '');
        if ((res.issues ?? []).length === 0) showToast('ok', 'No issues found — code looks clean.');
      } else if (kind === 'explain') {
        const res = await callAi<ExplainResultLike>('explain', { language, code });
        const parsed = JSON.parse(res.explanation) as { lines: ExplainLine[] };
        setExplainLines(parsed.lines ?? []);
      } else {
        const res = await callAi<OptimizeResult>('optimize', { language, code });
        setOptimizeResult(res);
      }
    } catch {
      showToast('err', 'The AI service could not process that. Please try again.');
      setPanel(kind === 'analyze' ? 'issues' : kind === 'explain' ? 'explain' : 'optimize');
    } finally {
      setWorking(null);
    }
  };

  const sendChat = async (text: string) => {
    const next = [...chatMessages, { role: 'user' as const, content: text }];
    setChatMessages(next);
    setChatLoading(true);
    try {
      const res = await callAi<{ reply: string }>('chat', {
        message: text,
        language,
        history: chatMessages.slice(-8),
      });
      setChatMessages([...next, { role: 'assistant', content: res.reply }]);
    } catch {
      setChatMessages([
        ...next,
        { role: 'assistant', content: 'Sorry, I had trouble responding. Please try again.' },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleSave = async () => {
    const title = saveTitle.trim() || `Untitled ${languageLabel}`;
    try {
      if (activeSnippetId) {
        await updateSnippet(activeSnippetId, title, language, code);
        showToast('ok', 'Snippet updated.');
      } else {
        const saved = await saveSnippet(title, language, code);
        setActiveSnippetId(saved.id);
        showToast('ok', 'Snippet saved.');
      }
      setSaveOpen(false);
      setSaveTitle('');
      setPanel('snippets');
      void refreshSnippets();
    } catch {
      showToast('err', 'Could not save the snippet.');
    }
  };

  const openSnippet = (s: Snippet) => {
    setCode(s.code);
    setLanguage((LANGUAGES.find((l) => l.id === s.language)?.id ?? 'python') as LanguageId);
    setActiveSnippetId(s.id);
    setIssues([]);
    setExplainLines([]);
    setOptimizeResult(null);
    setTab('editor');
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteSnippet(id);
      if (activeSnippetId === id) setActiveSnippetId(null);
      void refreshSnippets();
      showToast('ok', 'Snippet deleted.');
    } catch {
      showToast('err', 'Could not delete the snippet.');
    }
  };

  const clearEditor = () => {
    setCode('');
    setIssues([]);
    setExplainLines([]);
    setOptimizeResult(null);
    setActiveSnippetId(null);
  };

  const applyOptimized = () => {
    if (optimizeResult?.optimized) {
      setCode(optimizeResult.optimized);
      showToast('ok', 'Optimized code applied to the editor.');
    }
  };

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warnCount = issues.filter((i) => i.severity === 'warning').length;
  const infoCount = issues.filter((i) => i.severity === 'info').length;

  const panels: { id: Panel; label: string; icon: typeof Search }[] = [
    { id: 'issues', label: 'Problems', icon: XCircle },
    { id: 'explain', label: 'Explain', icon: Lightbulb },
    { id: 'optimize', label: 'Optimize', icon: Wand2 },
    { id: 'snippets', label: 'My Snippets', icon: FolderOpen },
  ];

  const panelContent = (
    <>
      {panel === 'issues' && (
        <div className="space-y-3">
          {working === 'analyze' ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" /> Analyzing your code...
            </div>
          ) : issues.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title={summary ? 'No issues detected' : 'No analysis yet'}
              hint={summary || 'Click "Detect Errors" above to scan your code.'}
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2 py-1 rounded-md bg-rose-500/10 border border-rose-500/25 text-rose-300">{errorCount} errors</span>
                <span className="px-2 py-1 rounded-md bg-amber-500/10 border border-amber-500/25 text-amber-300">{warnCount} warnings</span>
                <span className="px-2 py-1 rounded-md bg-sky-500/10 border border-sky-500/25 text-sky-300">{infoCount} info</span>
              </div>
              {issues.map((issue, i) => (
                <IssueCard key={i} issue={issue} />
              ))}
            </>
          )}
        </div>
      )}

      {panel === 'explain' && (
        <div>
          {working === 'explain' ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" /> Explaining your code...
            </div>
          ) : explainLines.length === 0 ? (
            <EmptyState icon={Lightbulb} title="Nothing explained yet" hint='Click "Explain Code" above to get a line-by-line walkthrough.' />
          ) : (
            <div className="space-y-2">
              {explainLines.map((l) => (
                <div
                  key={l.line}
                  className={`flex gap-3 rounded-lg px-3 py-2 text-sm ${
                    cursorLine === l.line ? 'bg-emerald-500/10 border border-emerald-500/25' : 'bg-slate-800/50 border border-transparent'
                  }`}
                >
                  <span className="font-mono text-xs text-slate-500 mt-0.5 w-8 shrink-0 text-right">{l.line}</span>
                  <span className="text-slate-300 leading-relaxed">{l.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {panel === 'optimize' && (
        <div className="space-y-3">
          {working === 'optimize' ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" /> Looking for improvements...
            </div>
          ) : !optimizeResult ? (
            <EmptyState icon={Wand2} title="No suggestions yet" hint='Click "Optimize" above to get performance and readability tips.' />
          ) : (
            <>
              <div className="space-y-2">
                {optimizeResult.suggestions.map((s, i) => (
                  <div key={i} className="flex gap-2.5 rounded-xl border border-slate-700 bg-slate-800/50 p-3.5">
                    <Lightbulb className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
                    <p className="text-sm text-slate-200 leading-relaxed">{s}</p>
                  </div>
                ))}
              </div>
              <button
                onClick={applyOptimized}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-medium text-sm py-2.5 transition-colors"
              >
                <Sparkles className="w-4 h-4" /> Apply optimized code
              </button>
            </>
          )}
        </div>
      )}

      {panel === 'snippets' && (
        <div className="space-y-2.5">
          {snippets.length === 0 ? (
            <EmptyState icon={FolderOpen} title="No saved snippets" hint="Save your code with the Save button to build your library." />
          ) : (
            snippets.map((s) => (
              <div
                key={s.id}
                className={`group rounded-xl border p-3.5 transition-colors ${
                  activeSnippetId === s.id
                    ? 'border-emerald-500/30 bg-emerald-500/5'
                    : 'border-slate-700 bg-slate-800/50 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center gap-2">
                  <button onClick={() => openSnippet(s)} className="min-w-0 flex-1 text-left">
                    <p className="text-sm font-medium text-slate-100 truncate">{s.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {LANGUAGES.find((l) => l.id === s.language)?.label ?? s.language} · {new Date(s.updated_at).toLocaleDateString()}
                    </p>
                  </button>
                  <button
                    onClick={() => handleDelete(s.id)}
                    title="Delete snippet"
                    className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-rose-400 transition-opacity"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
          {snippets.length > 0 && (
            <p className="text-[11px] text-slate-500 pt-1 flex items-center gap-1.5">
              <Info className="w-3 h-3" /> Click a snippet to open it in the editor.
            </p>
          )}
        </div>
      )}
    </>
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-950/90 backdrop-blur sticky top-0 z-20">
        <div className="max-w-[1600px] mx-auto px-4 lg:px-6 h-16 flex items-center gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center">
              <Code2 className="w-5 h-5 text-slate-950" />
            </div>
            <div className="leading-tight">
              <h1 className="font-semibold text-base">CodeMentor AI</h1>
              <p className="text-[11px] text-slate-500">Write. Debug. Learn.</p>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <select
              value={language}
              onChange={(e) => changeLanguage(e.target.value as LanguageId)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 cursor-pointer"
              aria-label="Programming language"
            >
              {LANGUAGES.map((l) => (
                <option key={l.id} value={l.id}>{l.label}</option>
              ))}
            </select>

            <button
              onClick={() => { setSaveOpen(true); if (!activeSnippetId) setSaveTitle(''); }}
              className="hidden sm:flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg px-3 py-2 text-sm transition-colors"
            >
              <FileCode2 className="w-4 h-4 text-emerald-400" />
              {activeSnippetId ? 'Update' : 'Save'}
            </button>

            <button
              onClick={clearEditor}
              title="Clear editor"
              className="hidden sm:flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg px-3 py-2 text-sm transition-colors"
            >
              <Eraser className="w-4 h-4 text-slate-400" />
              Clear
            </button>
          </div>
        </div>
      </header>

      {/* Toolbar */}
      <div className="border-b border-slate-800 bg-slate-900/40">
        <div className="max-w-[1600px] mx-auto px-4 lg:px-6 py-3 flex flex-wrap items-center gap-2">
          <span className="text-xs uppercase tracking-wider text-slate-500 font-medium mr-1">AI Tools</span>
          {([
            { key: 'analyze' as const, label: 'Detect Errors', icon: Search },
            { key: 'explain' as const, label: 'Explain Code', icon: Lightbulb },
            { key: 'optimize' as const, label: 'Optimize', icon: Wand2 },
          ]).map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => runAi(key)}
              disabled={working !== null}
              className="flex items-center gap-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-wait"
            >
              {working === key ? <Loader2 className="w-4 h-4 animate-spin" /> : <Icon className="w-4 h-4" />}
              {label}
            </button>
          ))}
          <div className="ml-auto hidden md:flex items-center gap-3 text-xs text-slate-500">
            <span>{code.split('\n').length} lines</span>
            <span>{languageLabel}</span>
          </div>
        </div>
      </div>

      {/* Main */}
      <main className="max-w-[1600px] mx-auto px-4 lg:px-6 py-5">
        {/* Mobile tab switch */}
        <div className="lg:hidden flex gap-2 mb-4">
          {([
            { key: 'editor' as const, label: 'Editor', icon: Code2 },
            { key: 'chat' as const, label: 'AI Chat', icon: MessageSquare },
          ]).map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex-1 flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors ${
                tab === key
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                  : 'bg-slate-900 border-slate-800 text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>

        <div className="grid lg:grid-cols-[1fr_400px] gap-5">
          {/* Editor column */}
          <section className={`${tab === 'editor' ? '' : 'hidden lg:block'} flex flex-col`}>
            <div className="rounded-2xl border border-slate-800 overflow-hidden bg-slate-900/50 shadow-xl shadow-black/20">
              <div className="flex items-center gap-2 px-4 h-11 border-b border-slate-800 bg-slate-900/80">
                <span className="flex gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-rose-500/70" />
                  <span className="w-3 h-3 rounded-full bg-amber-500/70" />
                  <span className="w-3 h-3 rounded-full bg-emerald-500/70" />
                </span>
                <span className="ml-3 text-xs text-slate-400 font-mono">
                  {STARTERS[language].title}
                </span>
                {activeSnippetId && (
                  <span className="ml-auto text-[11px] text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> linked to saved snippet
                  </span>
                )}
              </div>
              <div className="h-[calc(100vh-320px)] min-h-[420px]">
                <Editor
                  code={code}
                  onChange={setCode}
                  language={languageLabel}
                  issues={issues}
                  onCursorLineChange={setCursorLine}
                />
              </div>
            </div>

            {/* Mobile panels below editor */}
            <div className="lg:hidden mt-4">{panelContent}</div>
          </section>

          {/* Right column: panels + chat */}
          <aside className={`${tab === 'chat' ? 'hidden lg:flex' : 'hidden lg:flex'} lg:flex-col gap-5`}>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 overflow-hidden flex flex-col shadow-xl shadow-black/20">
              <div className="flex border-b border-slate-800 bg-slate-900/80">
                {panels.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    onClick={() => setPanel(id)}
                    className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-3 text-xs font-medium transition-colors ${
                      panel === id
                        ? 'text-emerald-300 border-b-2 border-emerald-400 bg-emerald-500/5'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="hidden xl:inline">{label}</span>
                  </button>
                ))}
              </div>
              <div className="p-4 overflow-y-auto max-h-[calc(100vh-260px)] min-h-[300px]">{panelContent}</div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 overflow-hidden flex flex-col h-[480px] shadow-xl shadow-black/20">
              <div className="flex items-center gap-2 px-4 h-11 border-b border-slate-800 bg-slate-900/80 shrink-0">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <span className="text-sm font-medium">AI Chatbot</span>
                <span className="ml-auto flex items-center gap-1 text-[11px] text-emerald-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> online
                </span>
              </div>
              <div className="flex-1 min-h-0">
                <Chatbot messages={chatMessages} loading={chatLoading} onSend={sendChat} />
              </div>
            </div>
          </aside>

          {/* Mobile chat */}
          <section className={`${tab === 'chat' ? 'lg:hidden' : 'hidden'}`}>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 overflow-hidden flex flex-col h-[calc(100vh-220px)]">
              <Chatbot messages={chatMessages} loading={chatLoading} onSend={sendChat} />
            </div>
          </section>
        </div>
      </main>

      {/* Save modal */}
      {saveOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSaveOpen(false)}
        >
          <div
            className="bg-slate-900 border border-slate-700 rounded-2xl p-5 w-full max-w-sm shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold">{activeSnippetId ? 'Update snippet' : 'Save snippet'}</h3>
              <button onClick={() => setSaveOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="block text-sm text-slate-400 mb-1.5">Name</label>
            <input
              value={saveTitle}
              onChange={(e) => setSaveTitle(e.target.value)}
              placeholder={`e.g. Fibonacci ${languageLabel}`}
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && handleSave()}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
            <div className="flex justify-end gap-2 mt-5">
              <button
                onClick={() => setSaveOpen(false)}
                className="px-4 py-2 rounded-lg text-sm bg-slate-800 hover:bg-slate-700 border border-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-emerald-500 hover:bg-emerald-400 text-slate-950"
              >
                {activeSnippetId ? 'Update' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm shadow-2xl backdrop-blur ${
            toast.kind === 'ok'
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-200'
              : 'bg-rose-500/15 border-rose-500/30 text-rose-200'
          }`}
        >
          {toast.kind === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          {toast.text}
        </div>
      )}
    </div>
  );
}

type ExplainResultLike = { explanation: string };
