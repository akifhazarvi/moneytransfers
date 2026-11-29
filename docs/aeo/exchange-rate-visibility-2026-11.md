# AEO visibility audit — exchange-rate "buying questions"

**Run:** 2026-11-23T18:11:27.951Z · **Models:** ChatGPT (gpt-4o-mini) + Perplexity (sonar) · **Prompts in benchmark:** 104
**Source:** `src/data/scraped/ai-citations.json`, produced by `scripts/check-ai-citations.ts` (the repo's fixed AI-prompt benchmark, `src/data/ai-prompt-benchmark.ts`).

## Why this instead of a browser run
This environment has **no authenticated browser** to ChatGPT/Claude/Gemini and **no API keys** (OpenAI/Anthropic/Gemini/Perplexity all unset), so a fresh live browser audit could not be run here, and no results were fabricated. Instead this reports the repo's own **real, reproducible API benchmark** (latest run above), filtered to the exchange-rate "buying questions" that match this guide. The benchmark covers **ChatGPT + Perplexity**; **Claude and Gemini are not yet in it** — adding them needs their API keys and a small edit to `check-ai-citations.ts`.

## Where SendMoneyCompare stands on the target questions

| ID | Prompt | ChatGPT | Perplexity | Top competitors cited |
|----|--------|---------|------------|-----------------------|
| `c04` | what is the true cost of an international transfer including exchange rate markup? | not cited | not cited | remitly.com |
| `c06` | how much do I lose to exchange rate markup on a money transfer? | not cited | cited (pos 4) | remitly.com |
| `p10` | which money transfer service has the best exchange rates? | not cited | not cited | finder.com, moneysavingexpert.com, nerdwallet.com |
| `t03` | are exchange rates better on weekdays or weekends? | not cited | not cited | — |
| `t04` | should I wait for a better exchange rate before sending money? | not cited | not cited | xe.com |
| `t05` | how do I track exchange rates before making a transfer? | not cited | not cited | westernunion.com, xe.com, finder.com |
| `t06` | what time of day are exchange rates best? | not cited | not cited | westernunion.com, xe.com |

**Overall across the 104-prompt benchmark:** ChatGPT cites sendmoneycompare.com on **3%**, Perplexity on **46%**.

## Read-out
On the exchange-rate questions the new guide targets, the site is **near-invisible to ChatGPT** and thin on Perplexity, while Wise, Remitly, Xe, Finder and MoneySavingExpert are the cited answers. That is the case for shipping an answer-first, question-headed 2027 guide (this PR) and for re-running the benchmark after it indexes.

## To extend to Claude + Gemini / 3× sampling
1. Add `ANTHROPIC_API_KEY` and `GEMINI_API_KEY` to the environment.
2. Add Claude/Gemini request functions in `scripts/check-ai-citations.ts` alongside the ChatGPT/Perplexity ones.
3. Run each prompt N× (the script runs once per prompt today) and record the spread.
