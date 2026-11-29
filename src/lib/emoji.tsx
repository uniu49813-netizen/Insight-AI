import React from 'react';

// Comprehensive regex for matching all emojis (including flags, skin tones, ZWJ sequences)
export const EMOJI_REGEX = /(\p{Regional_Indicator}{2}|\p{Emoji_Modifier_Base}\p{Emoji_Modifier}|\p{Emoji_Presentation}|\p{Extended_Pictographic})(\uFE0F|\uFE0E)?(\u200D(\p{Regional_Indicator}{2}|\p{Emoji_Modifier_Base}\p{Emoji_Modifier}|\p{Emoji_Presentation}|\p{Extended_Pictographic})(\uFE0F|\uFE0E)?)*/gu;

/**
 * Parses a string and wraps any emoji characters in a span with `.emoji-colored` class
 * so they retain full native color while surrounding text keeps gradient styling.
 */
export function renderTextWithEmojis(text: string): React.ReactNode {
  if (typeof text !== 'string' || !text) return text;

  EMOJI_REGEX.lastIndex = 0;
  if (!EMOJI_REGEX.test(text)) return text;

  EMOJI_REGEX.lastIndex = 0;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let partIndex = 0;

  while ((match = EMOJI_REGEX.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(
        <React.Fragment key={`txt-${partIndex++}-${lastIndex}`}>
          {text.slice(lastIndex, match.index)}
        </React.Fragment>
      );
    }
    const emojiChar = match[0];
    parts.push(
      <span
        key={`emoji-${partIndex++}-${match.index}`}
        className="emoji-colored"
      >
        {emojiChar}
      </span>
    );
    lastIndex = EMOJI_REGEX.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(
      <React.Fragment key={`txt-${partIndex++}-${lastIndex}`}>
        {text.slice(lastIndex)}
      </React.Fragment>
    );
  }

  return <React.Fragment>{parts}</React.Fragment>;
}

/**
 * Recursively inspects React children and wraps any raw string emoji occurrences in `.emoji-colored` spans.
 */
export function colorizeChildren(children: React.ReactNode): React.ReactNode {
  if (typeof children === 'string') {
    return renderTextWithEmojis(children);
  }
  if (Array.isArray(children)) {
    return React.Children.map(children, (child) => colorizeChildren(child));
  }
  if (React.isValidElement(children)) {
    const props = children.props as { className?: string; children?: React.ReactNode };
    if (props?.className?.includes('emoji-colored') || props?.className?.includes('katex')) {
      return children;
    }
    if (props && props.children) {
      return React.cloneElement(children, {
        ...props,
        children: colorizeChildren(props.children),
      } as React.HTMLAttributes<HTMLElement>);
    }
  }
  return children;
}
