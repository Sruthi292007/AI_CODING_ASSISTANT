# Project memory

## Product intent & audience

- **CodeMentor AI** — an AI-powered coding assistant for students and developers.
- Core features: code editor (Python, Java, C, C++, JavaScript), AI error detection with suggested fixes, line-by-line code explanation, optimization suggestions with one-click apply, AI chatbot for learning/debugging.
- Audience is learners and developers; AI responses should be educational (e.g., explain *why*, suggest idiomatic patterns like `enumerate` or `StringBuilder`).

## Brand personality & voice

- Mentor-like: helpful, encouraging, educational — aimed at teaching, not just fixing.
- Feature names are friendly and product-branded ("CodeMentor AI", "Detect Errors", "Explain Code", "Optimize", "My Snippets").

## Visual design & UX direction

- Clean, production-quality editor UI with line numbers; starter code per language.
- Severity color coding in the issues panel: red = errors, amber = warnings, blue = info; matching lines highlighted in the editor.
- Active/cursor line highlighted in both editor and explanation panel (contextual sync between code and AI output).
- Desktop layout: editor and chat side by side (chat in sidebar); mobile: tabs to switch views. Avoid duplicated chat sections across breakpoints.

## Decisions, constraints & rationale

- Stack: Vite + React, Tailwind, lucide-react icons, `@/` path alias (per `.bolt/prompt`).
- AI features powered by a Supabase edge function (real AI analysis, not mocked); snippets persisted via Supabase database table (survive reloads) with save/reopen/update/delete.
- Optimization results can be applied back to the editor in one click.

## Open questions & assumptions

- Language support is switchable via top bar with starter code — run/execute code in-browser is not implemented; unclear if execution is desired.
- Chatbot and AI tools share the same edge function; user authentication for snippets is not present (single-user/local scope assumed).