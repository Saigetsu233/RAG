import React from "react";

export function renderDivisionText(text: string) {
  const linkRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  const parts: (string | React.ReactNode)[] = [];
  let lastIndex = 0;
  let match;

  while ((match = linkRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    parts.push(
      React.createElement(
        "a",
      {
        key: match[2] + match.index,
        href: match[2],
        target: "_blank",
        rel: "noopener noreferrer",
        className: "text-blue-600 underline hover:text-blue-800",
      },
        `[${match[1]}]`
    )
    );
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
} 