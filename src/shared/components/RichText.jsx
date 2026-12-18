const TOKEN = /(\[[^\]\n]+\]\(https:\/\/[^\s)]+\)|\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`)/g

/** Renders bold, italic, code, and https links. The text is never inserted as HTML. */
export function RichText({ text }) {
  return String(text ?? '')
    .split(TOKEN)
    .map((part, index) => {
      const link = part.match(/^\[([^\]\n]+)\]\((https:\/\/[^\s)]+)\)$/)
      if (link) {
        return (
          <a
            key={index}
            href={link[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-navy underline"
          >
            {link[1]}
          </a>
        )
      }
      if (part.startsWith('**') && part.endsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>
      if (part.startsWith('*') && part.endsWith('*')) return <em key={index}>{part.slice(1, -1)}</em>
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code key={index} className="rounded bg-soft px-1.5 py-0.5 text-[0.88em] text-navy">
            {part.slice(1, -1)}
          </code>
        )
      }
      return <span key={index}>{part}</span>
    })
}
