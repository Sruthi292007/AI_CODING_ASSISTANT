import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface Snippet {
  id: string;
  title: string;
  language: string;
  code: string;
  created_at: string;
  updated_at: string;
}

export interface CodeIssue {
  line: number;
  severity: 'error' | 'warning' | 'info';
  message: string;
  suggestion: string;
}

export interface AnalyzeResult {
  issues: CodeIssue[];
  summary: string;
}

export interface ExplainResult {
  explanation: string;
}

export interface OptimizeResult {
  optimized: string;
  suggestions: string[];
}

export interface ChatResult {
  reply: string;
}

export type AiMode = 'analyze' | 'explain' | 'optimize' | 'chat';

export async function callAi<T>(mode: AiMode, payload: Record<string, unknown> = {}): Promise<T> {
  const apiUrl = `${supabaseUrl}/functions/v1/ai-assistant`;
  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${supabaseAnonKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ mode, ...payload }),
  });

  if (!response.ok) {
    throw new Error(`AI request failed (${response.status})`);
  }

  const data = await response.json();
  if (!data || typeof data !== 'object') {
    throw new Error('Unexpected response from AI service');
  }
  if ('error' in data && typeof data.error === 'string') {
    throw new Error(data.error);
  }
  return data as T;
}

export async function saveSnippet(title: string, language: string, code: string): Promise<Snippet> {
  const { data, error } = await supabase
    .from('snippets')
    .insert({ title, language, code })
    .select()
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Save failed');
  return data as Snippet;
}

export async function listSnippets(): Promise<Snippet[]> {
  const { data, error } = await supabase
    .from('snippets')
    .select('*')
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Snippet[];
}

export async function updateSnippet(id: string, title: string, language: string, code: string): Promise<void> {
  const { error } = await supabase
    .from('snippets')
    .update({ title, language, code, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteSnippet(id: string): Promise<void> {
  const { error } = await supabase.from('snippets').delete().eq('id', id);
  if (error) throw error;
}
