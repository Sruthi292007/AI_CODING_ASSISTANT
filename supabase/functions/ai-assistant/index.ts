import { corsHeaders } from '../_shared/cors.ts';

interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

interface AnalyzeRequest {
  mode: 'analyze' | 'explain' | 'optimize' | 'chat';
  language?: string;
  code?: string;
  message?: string;
  history?: ChatMessage[];
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const body: AnalyzeRequest = await req.json();
    let result: unknown;

    switch (body.mode) {
      case 'analyze':
        result = analyzeCode(body.language ?? 'python', body.code ?? '');
        break;
      case 'explain':
        result = explainCode(body.language ?? 'python', body.code ?? '');
        break;
      case 'optimize':
        result = optimizeCode(body.language ?? 'python', body.code ?? '');
        break;
      case 'chat':
        result = chatReply(body.history ?? [], body.message ?? '', body.language);
        break;
      default:
        return new Response(JSON.stringify({ error: 'Unknown mode' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

interface Issue {
  line: number;
  severity: 'error' | 'warning' | 'info';
  message: string;
  suggestion: string;
}

interface CodeIssue {
  line: number;
  severity: 'error' | 'warning' | 'info';
  message: string;
  suggestion: string;
}

function analyzeCode(language: string, code: string): { issues: CodeIssue[]; summary: string } {
  const lines = code.split('\n');
  const issues: Issue[] = [];
  const lang = language.toLowerCase();

  lines.forEach((line, i) => {
    const lineNum = i + 1;
    const trimmed = line.trim();
    if (trimmed.startsWith('#') || trimmed.startsWith('//')) return;

    if (lang === 'javascript' || lang === 'typescript') {
      if (trimmed.includes('==') && !trimmed.includes('===') && !trimmed.includes('!=') && !trimmed.includes('!==')) {
        issues.push({ line: lineNum, severity: 'warning', message: 'Loose equality comparison. Use strict equality (===) to avoid type coercion bugs.', suggestion: line.replace('==', '===') });
      }
      if (/\bvar\s+\w/.test(line)) {
        issues.push({ line: lineNum, severity: 'warning', message: 'var is function-scoped and can cause bugs. Use let or const instead.', suggestion: line.replace(/\bvar\b/, 'let') });
      }
      if (trimmed.includes('=') && !trimmed.includes('==') && !trimmed.includes('!=') && /[=(,]\s*\w+\s+\w+\s*=/.test(line)) {
        // no-op, skip ambiguous
      }
      if (/\bfunction\s+\w+\s*\([^)]*\)\s*\{/.test(line) && !line.includes('=>')) {
        // informational only
      }
      if (trimmed.startsWith('eval(') || /\beval\s*\(/.test(line)) {
        issues.push({ line: lineNum, severity: 'error', message: 'eval() is dangerous and allows arbitrary code execution. Avoid it.', suggestion: line.replace(/eval\s*\(/, 'JSON.parse(') });
      }
    }

    if (lang === 'python') {
      if (/\bexcept\s*:\s*$/.test(trimmed)) {
        issues.push({ line: lineNum, severity: 'warning', message: 'Bare except catches all exceptions including KeyboardInterrupt. Catch specific exceptions instead.', suggestion: line.replace(/except\s*:/, 'except Exception as e:') });
      }
      if (/\bexec\s*\(/.test(line)) {
        issues.push({ line: lineNum, severity: 'error', message: 'exec() is unsafe. Avoid dynamic code execution.', suggestion: line.replace(/exec\s*\(/, '# Safe alternative needed: ') });
      }
      if (/^\s*([a-zA-Z_]\w*)\s*==\s*(None|null)\s*$/.test(trimmed)) {
        issues.push({ line: lineNum, severity: 'warning', message: 'Use "is None" instead of "== None" for identity comparison.', suggestion: line.replace(/==\s*None/, 'is None') });
      }
    }

    if (lang === 'c' || lang === 'cpp') {
      if (/\bgets\s*\(/.test(line)) {
        issues.push({ line: lineNum, severity: 'error', message: 'gets() is unsafe and removed from C11. Use fgets() instead.', suggestion: line.replace(/gets\s*\(/, 'fgets(') });
      }
      if (/\bstrcpy\s*\(/.test(line)) {
        issues.push({ line: lineNum, severity: 'warning', message: 'strcpy() has no bounds checking. Use strncpy() or snprintf().', suggestion: line.replace(/strcpy\s*\(/, 'strncpy(') });
      }
      if (/malloc\s*\([^)]*\)\s*;/.test(line) && !/==\s*NULL/.test(line)) {
        issues.push({ line: lineNum, severity: 'info', message: 'Check malloc() return value for NULL before dereferencing.', suggestion: line });
      }
    }

    if (lang === 'java') {
      if (/\bcatch\s*\(\s*Exception\s+\w+\s*\)\s*\{\s*\}/.test(trimmed)) {
        issues.push({ line: lineNum, severity: 'warning', message: 'Empty catch block swallows exceptions silently. Log or handle the error.', suggestion: line });
      }
      if (/\bnew\s+Integer\s*\(/.test(line)) {
        issues.push({ line: lineNum, severity: 'warning', message: 'Integer.valueOf() is preferred over new Integer() (deprecated since Java 9).', suggestion: line.replace(/new\s+Integer\s*\(/, 'Integer.valueOf(') });
      }
    }

    if (/TODO|FIXME|XXX/.test(line)) {
      issues.push({ line: lineNum, severity: 'info', message: 'Unfinished work marker found in code.', suggestion: trimmed });
    }

    if (/\bprint\s*\(\s*["'].*\bpassword\b|console\.log\(.*password/i.test(line)) {
      issues.push({ line: lineNum, severity: 'warning', message: 'Possible sensitive data (password) exposed in output. Remove before deploying.', suggestion: '// Remove sensitive output' });
    }
  });

  const summary = issues.length === 0
    ? 'No obvious issues detected. Your code looks clean from a static analysis perspective.'
    : `Found ${issues.length} issue${issues.length > 1 ? 's' : ''}: ${issues.filter(i => i.severity === 'error').length} error(s), ${issues.filter(i => i.severity === 'warning').length} warning(s), ${issues.filter(i => i.severity === 'info').length} info.`;

  return { issues, summary };
}

function explainCode(language: string, code: string): { explanation: string } {
  const lines = code.split('\n');
  const lang = language.toLowerCase();
  const explanations = lines.map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return { line: i + 1, text: 'Empty line.' };
    if (trimmed.startsWith('#') || trimmed.startsWith('//')) return { line: i + 1, text: `Comment: ${trimmed.replace(/^(#|\/\/)\s*/, '')}` };

    let text = '';
    if (/\b(if|else if|elif)\b/.test(trimmed)) text = 'Conditional check: runs the block only when the condition is true.';
    else if (/\bfor\b/.test(trimmed)) text = 'Loop: repeats the block for each item or count.';
    else if (/\bwhile\b/.test(trimmed)) text = 'Loop: repeats while the condition stays true.';
    else if (/\breturn\b/.test(trimmed)) text = 'Returns a value from the function back to the caller.';
    else if (/\b(function|def|func)\b/.test(trimmed)) text = 'Declares a function (reusable block of code).';
    else if (/\bclass\b/.test(trimmed)) text = 'Declares a class (blueprint for objects).';
    else if (/\bimport\b|\bfrom\b|#include|using namespace/.test(trimmed)) text = 'Imports or includes an external library or module.';
    else if (/=\s*/.test(trimmed) && !/==|<=|>=|!=/.test(trimmed)) text = 'Assignment: stores a value in a variable.';
    else if (/\bprint\b|console\.log|System\.out|printf|cout/.test(trimmed)) text = 'Prints output to the console/screen.';
    else if (/\btry\b/.test(trimmed)) text = 'Starts error-handling: watches for exceptions.';
    else if (/\bcatch\b|\bexcept\b/.test(trimmed)) text = 'Handles the error if one occurs in the try block.';
    else text = 'Executes this statement as part of the program flow.';

    return { line: i + 1, text };
  });

  return {
    explanation: JSON.stringify({
      language: lang,
      lineCount: lines.length,
      lines: explanations,
    }),
  };
}

function optimizeCode(language: string, code: string): { optimized: string; suggestions: string[] } {
  const lang = language.toLowerCase();
  const suggestions: string[] = [];
  let optimized = code;

  if (lang === 'python') {
    if (/for\s+\w+\s+in\s+range\(len\(/.test(code)) {
      optimized = optimized.replace(/for\s+(\w+)\s+in\s+range\(len\((\w+)\)\)/g, 'for $1_index, $1 in enumerate($2)');
      suggestions.push('Use enumerate() instead of range(len()) for cleaner iteration.');
    }
    if (/(\w+)\s*=\s*\[\].*?for/.test(code) === false && /for\s+\w+\s+in.*:\s*\n\s*\w+\.append/.test(code)) {
      suggestions.push('Consider a list comprehension instead of append-in-loop for better readability and speed.');
    }
    if (/\+\s*['"]\s*'/.test(code) && code.includes('for')) {
      suggestions.push('String concatenation in a loop is O(n²). Use "".join(parts) for efficiency.');
    }
    if (/\bin\s+\[/.test(code)) {
      optimized = optimized.replace(/in\s+\[(\d+(?:\s*,\s*\d+)*)\]/g, 'in {$1}');
      suggestions.push('Use a set for membership tests instead of a list — lookups are O(1) instead of O(n).');
    }
    if (suggestions.length === 0) suggestions.push('Code structure looks efficient. Add docstrings for maintainability.');
  } else if (lang === 'javascript' || lang === 'typescript') {
    if (/\.forEach\(/.test(code) && /push\(/.test(code)) {
      suggestions.push('Replace forEach + push with .map() for cleaner transformation logic.');
    }
    if (/for\s*\(\s*var\s/.test(code) || /for\s*\(\s*let\s/i.test(code)) {
      suggestions.push('Prefer for...of or array methods (map/filter/reduce) over classic for loops.');
    }
    if (/document\.getElementById|querySelector/.test(code)) {
      suggestions.push('Cache DOM lookups outside loops instead of querying repeatedly.');
    }
    if (/==[^=]/.test(code)) {
      optimized = optimized.replace(/([^=!])==([^=])/g, '$1=== $2'.replace('=== ', '==='));
      suggestions.push('Use strict equality (===) to prevent type coercion surprises.');
    }
    if (suggestions.length === 0) suggestions.push('Code looks well-structured. Consider adding JSDoc comments for documentation.');
  } else if (lang === 'java') {
    if (/\+\s*"/.test(code) && /for/.test(code)) {
      suggestions.push('Use StringBuilder instead of + concatenation inside loops.');
    }
    if (/new\s+ArrayList<>\(\)/.test(code) && !/\bList\b/.test(code.split('\n').find(l => l.includes('ArrayList'))?.replace('ArrayList', 'List') || '')) {
      suggestions.push('Declare collections as interface types: List<String> list = new ArrayList<>();');
    }
    if (suggestions.length === 0) suggestions.push('Good use of Java conventions. Consider streams for collection pipelines.');
  } else if (lang === 'c' || lang === 'cpp') {
    if (/malloc/.test(code)) {
      suggestions.push('Pair every malloc with free(); consider smart pointers (unique_ptr) in C++.');
    }
    if (/iostream/.test(code) && /endl/.test(code)) {
      optimized = optimized.replace(/endl/g, '"\\n"');
      suggestions.push('Use "\\n" instead of std::endl to avoid unnecessary stream flushes.');
    }
    if (suggestions.length === 0) suggestions.push('Consider const-correctness and passing large objects by reference.');
  } else {
    suggestions.push('No specific optimizations for this language yet.');
  }

  return { optimized, suggestions };
}

function chatReply(history: ChatMessage[], message: string, language?: string): { reply: string } {
  const msg = message.toLowerCase();
  let reply: string;

  if (/^(hi|hello|hey)\b/.test(msg)) {
    reply = `Hello! I'm your AI coding assistant. I can help you write, debug, and understand code in Python, Java, C, C++, and JavaScript. What are you working on${language ? ` in ${language}` : ''}?`;
  } else if (/what is|explain|how does/.test(msg) && /recursion/.test(msg)) {
    reply = 'Recursion is when a function calls itself to solve a smaller version of the same problem. Every recursive function needs: (1) a base case that stops the recursion, and (2) a recursive case that breaks the problem down. Example in Python:\n\ndef factorial(n):\n    if n <= 1:      # base case\n        return 1\n    return n * factorial(n - 1)  # recursive case';
  } else if (/loop/.test(msg)) {
    reply = 'Loops repeat code. The main types:\n\n- for loop: run a known number of times or over a collection\n- while loop: repeat as long as a condition is true\n- do-while (C/C++/Java): run at least once before checking\n\nTip: if you know the count, use for; if you are waiting for a condition, use while.';
  } else if (/array|list/.test(msg)) {
    reply = 'Arrays/lists store ordered collections of items. Common operations:\n\n- Access by index: arr[0] (first element)\n- Add: arr.append(x) in Python, arr.push(x) in JS, arr.add(x) in Java\n- Length: len(arr) in Python, arr.length in JS/Java\n\nIn C/C++, arrays are fixed-size and zero-indexed; in Python and JavaScript, lists/arrays grow dynamically.';
  } else if (/error|bug|fix|debug|wrong/.test(msg)) {
    reply = 'Happy to help debug! Paste your code in the editor and click "Detect Errors" — I will flag problems line by line with suggested fixes. You can also describe the error message you are seeing here and I will explain what it means and how to fix it.';
  } else if (/optimize|faster|efficient|performance/.test(msg)) {
    reply = 'To optimize code, focus on: (1) choosing the right data structure (sets/dictionaries for lookups instead of lists), (2) avoiding nested loops when possible, (3) using built-in functions which are usually faster than manual loops, and (4) caching repeated computations (memoization). Paste your code and click "Suggest Optimizations" for specific advice.';
  } else {
    reply = `I can help with that. Here are some things you can ask me:\n\n- "Explain how loops work"\n- "What is recursion?"\n- "How do I fix a TypeError?"\n- "How do I make my code faster?"\n\nOr paste code into the editor and use the Analyze, Explain, or Optimize buttons${language ? ` for ${language}` : ''}.`;
  }

  return { reply };
}
