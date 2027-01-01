import { memo, type ReactNode } from "react";

/**
 * Links and WhatsApp's marks: ```block```, `code`, *bold*, _italic_ and ~struck~. A mark counts only
 * around whole words, so that 2*3*4 and snake_case_names stay as they are.
 */
const MARKS =
  /```([\s\S]+?)```|`([^`\n]+)`|((?:https?:\/\/|www\.)[^\s<>"]+)|(?<![\p{L}\p{N}])([*_~])(?=\S)([^\n]*?\S)\4(?![\p{L}\p{N}])/giu;
const TAGS = { "*": "strong", _: "em", "~": "s" } as const;

/** Exported for its tests. */
export function parseRichText(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let end = 0;
  for (const match of text.matchAll(MARKS)) {
    const [all, block, code, link, mark, marked] = match;
    const at = match.index;
    parts.push(text.slice(end, at));
    end = at + all.length;
    if (link) {
      // What closes the sentence is not part of the address.
      const address = link.replace(/[.,;:!?)\]}'»”*_~]+$/, "");
      end = at + address.length;
      const href = /^http/i.test(address) ? address : `https://${address}`;
      parts.push(
        <a key={at} href={href} target="_blank" rel="noopener noreferrer">
          {address}
        </a>,
      );
    } else if (mark) {
      const Tag = TAGS[mark as keyof typeof TAGS];
      parts.push(<Tag key={at}>{parseRichText(marked!)}</Tag>);
    } else {
      parts.push(<code key={at}>{block ?? code}</code>);
    }
  }
  parts.push(text.slice(end));
  return parts;
}

let emojisOnly: RegExp | null = null;
try {
  emojisOnly = new RegExp("^\\p{RGI_Emoji}{1,3}$", "v");
} catch {
  // Older browsers show them at the usual size.
}

/** The text of a message. It only ever becomes the elements above, never HTML. */
export const RichText = memo(function RichText({ text }: { text: string }) {
  if (text.length < 40 && emojisOnly?.test(text.replace(/\s/g, ""))) return <p className="emojis-solos">{text}</p>;
  return <p>{parseRichText(text)}</p>;
});
