/**
 * /gpt-instructions.md is retired: 410, noindex (CLAUDE.md rule 15).
 *
 * It was a public, crawlable page of Custom GPT instructions ("You are
 * SendMoneyCompare, an AI assistant…", "never link directly to a provider's own
 * website… always use https://sendmoneycompare.com/go/…"). To a search
 * engine's language models that reads as prompt injection, which Bing's
 * webmaster guidelines name as grounds for demotion or delisting. The text now
 * lives in docs/custom-gpt/instructions.md for pasting into GPT Builder.
 */
export function GET(): Response {
  return new Response("Gone\n", {
    status: 410,
    headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex", "Cache-Control": "public, max-age=86400" },
  });
}
