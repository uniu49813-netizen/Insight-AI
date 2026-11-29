import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { motion } from 'framer-motion';
import { colorizeChildren } from '../lib/emoji';
import { CodeBlock } from './CodeBlock';

interface SmoothMessageTextProps {
  text: string;
  isTyping?: boolean;
}

const extractRawText = (children: React.ReactNode): string => {
  if (typeof children === 'string') return children;
  if (typeof children === 'number') return String(children);
  if (Array.isArray(children)) return children.map(extractRawText).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(children) && children.props?.children) {
    return extractRawText(children.props.children);
  }
  return '';
};

/**
 * Normalizes mathematical formulas, powers, exponents, square/cube notations,
 * and LaTeX delimiters so they render cleanly in standard human handwriting / textbook format.
 */
const normalizeMathExpressions = (rawText: string): string => {
  if (!rawText) return '';

  // 1. Separate code blocks to avoid altering programming code
  const codeBlocks: string[] = [];
  let processed = rawText.replace(/(```[\s\S]*?```|`[^`\n]+`)/g, (match) => {
    codeBlocks.push(match);
    return `__PRESERVED_CODE_${codeBlocks.length - 1}__`;
  });

  // 2. Convert standard LaTeX bracket delimiters \[ ... \] and \( ... \) to markdown math $$ ... $$ and $ ... $
  processed = processed.replace(/\\\[([\s\S]*?)\\\]/g, '\n\n$$$$$1$$$$\n\n');
  processed = processed.replace(/\\\(([\s\S]*?)\\\)/g, '$$$1$$');

  // 3. Handle explicit power expressions like square(2), square(x), cube(3), cube(y)
  processed = processed.replace(/\bsquare\((\d+|[a-zA-Z]+)\)/gi, '$$$1^2$$');
  processed = processed.replace(/\bcube\((\d+|[a-zA-Z]+)\)/gi, '$$$1^3$$');

  // 4. Convert standalone plain-text powers with carets (e.g., 2^2, 3^3, x^2, y^3, (a+b)^2) that aren't already in $...$
  const mathBlocks: string[] = [];
  processed = processed.replace(/(\$\$[\s\S]*?\$\$|\$(?:[^\s\$][^\$]*?[^\s\$]|[^\s\$])\$)/g, (match) => {
    mathBlocks.push(match);
    return `__PRESERVED_MATH_${mathBlocks.length - 1}__`;
  });

  // In plain text, convert single power terms like 2^2, 3^3, x^2, y^3 into $term^power$
  processed = processed.replace(/(\b[a-zA-Z0-9]+|\([a-zA-Z0-9\+\-\*\/]+\))\^([0-9a-zA-Z]+)/g, (match) => {
    return `$${match}$`;
  });

  // Restore math blocks
  processed = processed.replace(/__PRESERVED_MATH_(\d+)__/g, (_, idx) => mathBlocks[Number(idx)] || '');

  // Restore code blocks
  processed = processed.replace(/__PRESERVED_CODE_(\d+)__/g, (_, idx) => codeBlocks[Number(idx)] || '');

  return processed;
};

export const SmoothMessageText: React.FC<SmoothMessageTextProps> = ({ text, isTyping }) => {
  const cleanedText = text
    .replace(/<!--TASK:[\s\S]*?-->/g, '')
    .replace(/\[System Note:[\s\S]*?\]/g, '')
    .replace(/\(Note for assistant:[\s\S]*?\)/g, '')
    .replace(/\(Reminder\/Task Note:[\s\S]*?\)/g, '')
    .replace(/\(Context:[\s\S]*?\)/g, '')
    .replace(/FLOW_SLOW/g, '')
    .replace(/FLOW_NORMAL/g, '')
    .replace(/FLOW_FAST/g, '')
    .trim();

  const formattedText = normalizeMathExpressions(cleanedText);

  return (
    <div className={`relative ${isTyping ? 'streaming-active' : ''}`}>
      <div className="markdown-body max-w-none text-zinc-200 leading-relaxed text-[15px] relative z-10">
        <ReactMarkdown
          remarkPlugins={[remarkMath]}
          rehypePlugins={[[rehypeKatex, { strict: false }]]}
          components={{
            p: ({ node, children, ...props }) => <p {...props} className="my-2.5 text-zinc-200">{colorizeChildren(children)}</p>,
            li: ({ node, children, ...props }) => <li {...props} className="text-zinc-200 my-1">{colorizeChildren(children)}</li>,
            h1: ({ node, children, ...props }) => <h1 {...props} className="text-xl font-bold text-white mt-4 mb-2 tracking-tight">{colorizeChildren(children)}</h1>,
            h2: ({ node, children, ...props }) => <h2 {...props} className="text-lg font-semibold text-white mt-3.5 mb-1.5 tracking-tight">{colorizeChildren(children)}</h2>,
            h3: ({ node, children, ...props }) => <h3 {...props} className="text-base font-semibold text-zinc-100 mt-3 mb-1">{colorizeChildren(children)}</h3>,
            h4: ({ node, children, ...props }) => <h4 {...props} className="text-sm font-semibold text-zinc-200 mt-2 mb-1">{colorizeChildren(children)}</h4>,
            blockquote: ({ node, children, ...props }) => (
              <blockquote {...props} className="border-l-2 border-amber-400/80 pl-3.5 my-3 text-zinc-400 italic">
                {colorizeChildren(children)}
              </blockquote>
            ),
            span: ({ node, children, ...props }) => <span {...props}>{colorizeChildren(children)}</span>,
            pre: ({ children }) => <>{children}</>,
            a: ({ node, children, ...props }) => (
              <a
                {...props}
                className="text-amber-400 hover:text-amber-300 font-medium underline underline-offset-4 decoration-amber-400/40 hover:decoration-amber-300 transition-colors break-all cursor-pointer"
                target="_blank"
                rel="noopener noreferrer"
              >
                {colorizeChildren(children)}
              </a>
            ),
            strong: ({ node, children, ...props }) => (
              <strong {...props} className="font-semibold text-white">
                {colorizeChildren(children)}
              </strong>
            ),
            mark: ({ node, children, ...props }) => (
              <mark {...props} className="bg-amber-500/20 text-amber-200 px-1 py-0.5 rounded font-medium">
                {colorizeChildren(children)}
              </mark>
            ),
            img: ({ node, src, alt, ...props }) => (
              <div className="my-4 overflow-hidden rounded-xl border border-zinc-800 shadow-xl bg-zinc-950 max-w-xl">
                <img
                  {...props}
                  src={src}
                  alt={alt || "Generated Image"}
                  referrerPolicy="no-referrer"
                  className="w-full h-auto object-cover max-h-[512px] block rounded-xl transition-transform duration-200 hover:scale-[1.005]"
                  loading="lazy"
                />
                {alt && alt !== "Generated Image" && (
                  <p className="px-3 py-2 text-xs text-zinc-400 bg-zinc-900 border-t border-zinc-800 font-medium tracking-wide">
                    {alt}
                  </p>
                )}
              </div>
            ),
            code: ({ node, className, children, ...props }) => {
              const codeString = extractRawText(children);
              const hasLanguage = className && className.includes('language-');
              const isMultiLine = codeString.includes('\n');
              const isInline = !hasLanguage && !isMultiLine;

              if (isInline) {
                return (
                  <code
                    {...props}
                    className="font-mono text-[13px] px-1.5 py-0.5 rounded-md bg-zinc-800 border border-zinc-700/60 text-amber-200/90 font-medium inline-block"
                  >
                    {colorizeChildren(children)}
                  </code>
                );
              }

              return (
                <CodeBlock 
                  language={className} 
                  code={codeString} 
                />
              );
            }
          }}
        >
          {formattedText}
        </ReactMarkdown>
      </div>
      {isTyping && (
        <motion.span
          initial={{ opacity: 0.2 }}
          animate={{ opacity: [0.2, 1, 0.2] }}
          transition={{ duration: 0.8, repeat: Infinity }}
          className="inline-block w-1.5 h-4 bg-amber-400 ml-1 rounded-xs align-middle"
        />
      )}
    </div>
  );
};
