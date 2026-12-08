import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize from 'rehype-sanitize';
import { safeHref } from '../../utils/security.js';

export function MarkdownRenderer({ content = '' }) {
  return (
    <div className="prose prose-sm dark:prose-invert max-w-none text-ink leading-relaxed break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSanitize]}
        components={{
          a: ({ href, children }) => {
            const safe = safeHref(href);
            if (!safe) return <span className="text-ink-muted">{children}</span>;
            return (
              <a
                href={safe}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent underline underline-offset-2 hover:text-accent-hover"
              >
                {children}
              </a>
            );
          },
          pre: ({ children }) => (
            <pre className="my-2 overflow-x-auto rounded-lg border border-border bg-surface-elevated p-3 text-xs font-mono">
              {children}
            </pre>
          ),
          code: ({ inline, children }) =>
            inline ? (
              <code className="rounded bg-surface-elevated px-1 py-0.5 text-xs font-mono">
                {children}
              </code>
            ) : (
              <code>{children}</code>
            ),
          table: ({ children }) => (
            <div className="my-2 overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-left text-xs">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border-b border-border bg-surface-elevated px-3 py-2 font-medium text-ink">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-border-subtle px-3 py-2 text-ink-secondary">{children}</td>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
