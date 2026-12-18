import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseRichText } from "./RichText";

const html = (text: string) => renderToStaticMarkup(createElement(Fragment, null, ...parseRichText(text)));

describe("parseRichText", () => {
  it("turns WhatsApp's marks into elements", () => {
    expect(html("*bold* _italic_ ~struck~ `code`")).toBe(
      "<strong>bold</strong> <em>italic</em> <s>struck</s> <code>code</code>",
    );
    expect(html("```a *b*```")).toBe("<code>a *b*</code>");
  });

  it("only marks whole words", () => {
    expect(html("2*3*4 and snake_case_names")).toBe("2*3*4 and snake_case_names");
  });

  it("nests marks", () => {
    expect(html("*bold _and italic_*")).toBe("<strong>bold <em>and italic</em></strong>");
  });

  it("links addresses, leaving out what closes the sentence", () => {
    expect(html("see https://mensaju.com/docs.")).toBe(
      'see <a href="https://mensaju.com/docs" target="_blank" rel="noopener noreferrer">https://mensaju.com/docs</a>.',
    );
    expect(html("www.example.com")).toContain('href="https://www.example.com"');
  });

  it("never turns text into HTML", () => {
    expect(html("<img src=x onerror=alert(1)>")).toBe("&lt;img src=x onerror=alert(1)&gt;");
    expect(html("javascript:alert(1)")).not.toContain("<a");
  });
});
