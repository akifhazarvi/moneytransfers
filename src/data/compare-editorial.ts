/**
 * Hand-written editorial for the head-to-head comparison pages.
 *
 * WHY THIS FILE EXISTS
 * The Sep 2026 content brief (§4) names 10 /compare/* pages measuring 31-79%
 * duplicate and asks for "unique blocks (real fees/timelines/providers for that
 * corridor, local specifics, worked examples)" on each, explicitly without
 * merging them — each targets a different query.
 *
 * The first attempt at that was to make the generated blurbs cite each pair's
 * own measured numbers. It did not work: /compare/wise-vs-remitly went from
 * 87.5% to 88.9% duplicate, because the sentence FRAMES collide even when every
 * figure inside them differs. Generated prose cannot de-duplicate generated
 * pages. So this file is written by hand, one entry per pair, and the template
 * renders it INSTEAD of the canned "when to choose" and pros/cons blocks rather
 * than in addition to them — the brief asks to remove verbatim boilerplate, not
 * to bury it under more text.
 *
 * WHY THE FIGURES ARE TOKENS
 * CLAUDE.md: never hand-type a figure a dataset already knows. Every number
 * below is a {{TOKEN}} resolved at render by ratings-tokens.ts against the same
 * quote data the comparison table uses, so the prose cannot drift from the table
 * beneath it. Hand-typed figures in editorial copy go stale silently, which is
 * the failure the token renderer was built for.
 *
 * WHAT THE PROSE MAY CLAIM
 * Only what we measure or what the provider publishes. The per-provider records
 * quoted here come from the consistency index (corridors led out of corridors
 * quoted, over the tracked window) and are stated with their denominator,
 * because a win rate without its sample size is how OFX's 12.83% — measured on
 * five corridors — would read as though it beat Wise's 32.35% on 128.
 */

export interface CompareEditorialSection {
  heading: string;
  /** May contain {{TOKEN}}s and inline <a>/<strong>/<em>. */
  body: string;
}

export interface CompareEditorial {
  /** The decision the reader is actually making. Leads the page. */
  theDecision: string;
  /** What our own record shows for this pair, with denominators. */
  measuredRecord: string;
  /** Brief §10-A step 3: "a worked calculation example". */
  workedExample: CompareEditorialSection;
  /**
   * A second worked example on a different corridor. Optional — only where
   * both providers actually quote a second corridor we price; several pairs
   * (e.g. ofx-vs-xoom) only overlap on one. Genuinely new information, not
   * padding: whether the same provider wins across corridors is itself a
   * finding, not a restatement of the first example.
   */
  secondExample?: CompareEditorialSection;
  /** A third case, only where it tests something the first two do not (a different payout market). */
  thirdExample?: CompareEditorialSection;
  /**
   * Something only this pair raises, verified from the providers' and
   * regulators' own pages (e.g. bank deposit vs safeguarded e-money).
   * Renders as its own section before "When to choose".
   */
  pairNote?: CompareEditorialSection;
  /** Where each genuinely wins, written for this pair only. */
  pickA: CompareEditorialSection;
  pickB: CompareEditorialSection;
  /** What this comparison does not settle. */
  limits: string;
  /**
   * Replaces the generated cost/speed/coverage verdict boxes and "Bottom
   * line" summary. Added 2026-09-16: the first pass of this file only swapped
   * the pros/cons and "when to choose" blocks, but generateComparisonContent's
   * verdict object and FAQs (below) render unconditionally regardless of
   * whether an editorial entry exists — the Sep 16 Premium SiteLiner re-scan
   * showed these 10 pages still 30-59% duplicate because the verdict/FAQ mad
   * lib ("Overall, X edges ahead for most users thanks to its ___") was still
   * the majority of what was left. See src/app/[locale]/compare/[slug]/page.tsx.
   */
  verdict: {
    costExplanation: string;
    speedExplanation: string;
    coverageExplanation: string;
    /** The "Bottom line" box. */
    bottomLine: string;
  };
  /**
   * Replaces generateFAQs' fixed 5-6 question set (same six questions, same
   * answer skeleton, for every pair on the site). Written per pair — fewer
   * questions, chosen for what's actually distinctive about this pair rather
   * than a fixed checklist, per the brief's "condense repeated blocks" ask.
   */
  faqs: { q: string; a: string }[];
  /**
   * Replaces generateKeyDifferences' fixed "**Label**: A does X, while B does
   * Y" bullets — a second generator-template source, smaller than verdict/FAQ
   * but the same pattern. (Its markdown bold never actually rendered: the
   * page passes the string through sanitizeHtml, which strips dangerous tags
   * but doesn't parse markdown, so "**Fee model**" showed as literal
   * asterisks. Written as plain prose here instead of re-introducing that.)
   */
  keyDifferences: string[];
}

export const compareEditorial: Record<string, CompareEditorial> = {
  "wise-vs-remitly": {
    theDecision: `This is not a price comparison, even though it is usually framed as one. Wise and Remitly are built around different assumptions about who collects the money. Wise moves funds between bank accounts at the mid-market rate and charges for it openly; it has no cash payout at all. Remitly assumes the recipient may have no usable bank account, and sells reach — cash pickup, mobile money and home delivery across 100 countries — with the cost folded into the rate. So the question that decides this page is not "which is cheaper" but "can the person receiving it use a bank deposit?" If they can, the comparison is about cost and Wise usually wins it. If they cannot, Wise is not an option at any price.`,
    measuredRecord: `Across the corridors we price continuously, Wise led on {{LED:wise}} and Remitly on {{LED:remitly}}. That gap is the clearest in this set of comparisons, and it is structural rather than promotional: Wise says it adds no markup to the mid-market rate and puts its cost in the visible fee (we measure a {{AVG_MARKUP_PCT:wise}} median markup), while Remitly's median markup in our data, {{AVG_MARKUP_PCT:remitly}}, sits inside the rate where it is harder to see. When Remitly is not the best-priced option it trails the leader by {{SHORTFALL:remitly}} on average, against {{SHORTFALL:wise}} for Wise. Remitly's <a href="https://www.trustpilot.com/review/remitly.com" target="_blank" rel="noopener noreferrer nofollow">Trustpilot score</a> is nonetheless the higher of the two, with <a href="https://www.trustpilot.com/review/wise.com" target="_blank" rel="noopener noreferrer nofollow">Wise's own record</a> close behind. That is worth taking seriously: it measures whether the transfer felt reliable, not whether it was cheap.`,
    workedExample: {
      heading: "A worked example: $1,000 to India",
      body: `On a $1,000 USD→INR transfer, the gap between these two is {{RECEIVE_DIFF:wise:remitly:USD:INR:1000}}, with {{CHEAPER:wise:remitly:USD:INR:1000}} delivering more. Wise's fee on that transfer is {{FEE:wise:USD:INR:1000}} and its all-in cost {{COST_PCT:wise:USD:INR:1000}} of the amount sent; Remitly's fee is {{FEE:remitly:USD:INR:1000}} at an all-in cost of {{COST_PCT:remitly:USD:INR:1000}}. Note what the fee column does and does not tell you: the lower fee is not automatically the lower total, because the rate carries the rest. Run the same check on your own amount — the ranking can invert between $200 and $5,000, and a first-transfer promotion applies once while the ongoing price applies every month after.`,
    },
    secondExample: {
      heading: "A second corridor: $1,000 to Mexico",
      body: `India is a bank-deposit corridor, which favours Wise's model — Mexico is one of Remitly's core remittance routes, so it's the fairer test of Remitly's actual strength. On $1,000 USD→MXN the gap is {{RECEIVE_DIFF:wise:remitly:USD:MXN:1000}}, with {{CHEAPER:wise:remitly:USD:MXN:1000}} delivering more, at {{COST_PCT:wise:USD:MXN:1000}} all-in for Wise against {{COST_PCT:remitly:USD:MXN:1000}} for Remitly. Even on Remitly's own strongest ground, check both figures against your own amount rather than assuming the India result generalises.`,
    },
    thirdExample: {
      heading: "A Remitly-strength route: $1,000 to the Philippines",
      body: `The Philippines is a cash-pickup and e-wallet market, the kind of route Remitly is built for, so this is where its reach should count. On price, $1,000 USD→PHP today puts {{CHEAPER:wise:remitly:USD:PHP:1000}} ahead by {{RECEIVE_DIFF:wise:remitly:USD:PHP:1000}}: Wise charges a {{FEE:wise:USD:PHP:1000}} fee at a {{MARKUP:wise:USD:PHP:1000}} rate margin, Remitly {{FEE:remitly:USD:PHP:1000}} with {{MARKUP:remitly:USD:PHP:1000}} inside its rate. The route's most frequent leader in our quotes over the last 91 days is {{CORRIDOR_LEADER_SHORT:USD:PHP}}, so compare the whole table rather than this pair alone.`,
    },
    pickA: {
      heading: "Pick Wise when the recipient has a bank account",
      body: `Wise is the better instrument when the money is going account-to-account and you want to be able to audit what you paid. The mid-market rate with a stated fee means the cost is a number you can read rather than infer, which matters most on larger amounts where a rate markup outgrows any fee. It also supports transfers up to $1,000,000 against Remitly's $300,000 from the US (Remitly's published ceiling varies by sending country), holds balances in 50 currencies, and is regulated by the <a href="https://register.fca.org.uk/s/firm?id=001b000001EjC6SAAV" target="_blank" rel="noopener noreferrer">FCA</a>, <a href="https://www.fincen.gov/msb-registrant-search" target="_blank" rel="noopener noreferrer">FinCEN</a> and ASIC — though on Remitly the $300,000 is a published ceiling rather than a typical limit; an individual account's limit may be lower, depending on verification level, payment method and destination. If you are paying tuition, a mortgage, a contractor or yourself, this is the one to start with.`,
    },
    pickB: {
      heading: "Pick Remitly when the payout method is the constraint",
      body: `Remitly is the better instrument when the recipient's collection method is fixed and non-bank. Cash pickup, mobile money and home delivery are not features Wise offers at any price, so for a family member collecting cash in a town without a branch, or a recipient using a mobile wallet, the comparison ends there. Its express tier settles in minutes where Wise quotes instant to two days, and it reaches 100 countries against Wise's 80. You are paying for that reach through the rate; on these corridors that premium is real, and for many senders it buys the only option that actually works.`,
    },
    limits: `Both figures above are estimates built from collected pricing against a mid-market reference, not guaranteed quotes, and our quotes are gathered by currency pair rather than by sending country — so we cannot confirm either provider serves your specific country, funding method or transfer purpose. Confirm eligibility, payout method and limits with the provider before you commit.`,
    verdict: {
      costExplanation: `Wise wins the cost comparison on {{LED:wise}} of the corridors we price, trailing the leader by {{SHORTFALL:wise}} on the corridors it doesn't win; Remitly trails by {{SHORTFALL:remitly}}. The gap tracks Remitly's rate markup rather than its fee — a visible $0-$3.99 charge next to a spread — {{AVG_MARKUP_PCT:remitly}} at the median — that moves with the amount sent.`,
      speedExplanation: `Both quote overlapping windows — Wise instant to two days, Remitly's express tier minutes to five days — so speed alone rarely decides this pair. Remitly's express settlement matters when the money is needed same-day; Wise's window holds regardless of how urgently you need it delivered.`,
      coverageExplanation: `Remitly reaches 100 countries against Wise's 80 and adds cash pickup, mobile money and home delivery that Wise does not offer at any price. Wise counters with a $1,000,000 ceiling against Remitly's $300,000 US cap and an extra regulator (FCA, FinCEN and ASIC against Remitly's FinCEN and FCA).`,
      bottomLine: `This page is decided by the recipient's bank access, not by either provider's marketing. A banked recipient makes it a cost question, and Wise wins that one on the numbers above. An unbanked recipient makes coverage the only question that matters, and Remitly is the only one of the two that can answer it.`,
    },
    faqs: [
      {
        q: "Does Wise ever beat Remitly on price for cash pickup?",
        a: "No — Wise has no cash payout option at any price, on any corridor, so this isn't a pricing question when the recipient needs cash. Remitly is the only one of the two that can deliver it at all.",
      },
      {
        q: "Is Remitly's $300,000 limit the same for every sender?",
        a: "No. It's Remitly's published US ceiling; the actual limit on your account depends on verification level, payment method and destination country, and can sit well below it. Wise's $1,000,000 ceiling has similar account-level caveats — confirm your own limit before relying on either figure.",
      },
      {
        q: "Why does Remitly have a higher Trustpilot score if Wise is cheaper?",
        a: "Trustpilot measures whether the transfer felt reliable and arrived as promised, not whether it was the cheapest option available. Remitly's cash-pickup and mobile-money network gives it more chances to satisfy a recipient who has no other way to collect money — a different thing from winning on rate.",
      },
      {
        q: "Which is better for a first large transfer, like a house deposit?",
        a: "Wise, on the numbers we track: no cash-network markup to absorb, a rate you can check against the published mid-market quote independently, and a $1,000,000 ceiling with no promotional pricing that expires after the first transfer. Remitly's model is built around recurring remittances, not a one-off payment.",
      },
    ],
    keyDifferences: [
      "Wise's fee is a visible charge that varies by currency, and Wise says it uses the mid-market rate; Remitly's fee looks smaller ($0-$3.99) but its markup — {{AVG_MARKUP_PCT:remitly}} at the median in our data — is where the real cost sits, which is why the total more often favours Wise despite the sticker fee looking similar.",
      "Remitly settles in minutes on its express tier; Wise's window is instant to two days but applies uniformly, without an express upcharge.",
      "Wise caps out at $1,000,000 against Remitly's $300,000 US ceiling — real headroom for a large one-off transfer that Remitly's remittance-sized limit doesn't match.",
      "Cash pickup, mobile money and home delivery exist only on Remitly's side; Wise's only payout is a bank deposit.",
    ],
  },

  "wise-vs-paypal": {
    theDecision: `These two are not competitors so much as different categories that happen to overlap. PayPal is a payments account that can send money abroad; Wise is a cross-border transfer service. The distinction shows up in the pricing model: PayPal charges a percentage fee of 5% (minimum $0.99, capped at $4.99) and then adds 3–4% inside the exchange rate, while Wise charges a visible sending fee that varies by currency and says it uses the mid-market rate. Two separate charges, one of them hidden, against one visible charge. The decision is usually settled by whether the recipient already uses PayPal and whether convenience is worth the spread.`,
    measuredRecord: `This is the widest cost gap of any pair on the site. PayPal led on {{LED:paypal}} of the corridors we price and, when it is not the leader, trails by {{SHORTFALL:paypal}} on average — the largest average shortfall we record for any provider. Wise led {{LED:wise}} with an average shortfall of {{SHORTFALL:wise}}. PayPal's <a href="https://www.trustpilot.com/review/paypal.com" target="_blank" rel="noopener noreferrer nofollow">Trustpilot rating</a> is also the lowest in our provider set by a wide margin. None of that makes PayPal unusable; it makes it an expensive way to move money internationally, which is a different claim.`,
    workedExample: {
      heading: "A worked example: £1,000 to euros",
      body: `On £1,000 GBP→EUR, the difference between these two is {{RECEIVE_DIFF:wise:paypal:GBP:EUR:1000}}, with {{CHEAPER:wise:paypal:GBP:EUR:1000}} delivering more. Wise's all-in cost on that transfer is {{COST_PCT:wise:GBP:EUR:1000}} against {{COST_PCT:paypal:GBP:EUR:1000}} for PayPal. The instructive part is where the money goes: PayPal's fee is capped at $4.99, so on a larger transfer the fee looks trivial while the 3–4% rate markup scales with the amount. A fee cap is not a cost cap when the markup is uncapped.`,
    },
    secondExample: {
      heading: "A second corridor: $1,000 to Mexico",
      body: `On $1,000 USD→MXN the gap is {{RECEIVE_DIFF:wise:paypal:USD:MXN:1000}}, with {{CHEAPER:wise:paypal:USD:MXN:1000}} ahead — {{COST_PCT:wise:USD:MXN:1000}} all-in against {{COST_PCT:paypal:USD:MXN:1000}} for PayPal. The margin here is proportionally similar to the GBP→EUR example above: PayPal's combined fee-plus-markup model doesn't have a corridor where it becomes the cheaper option in our data.`,
    },
    pickA: {
      heading: "Pick Wise for essentially any deliberate transfer",
      body: `If you have decided in advance to send money abroad, Wise is the cheaper instrument on the corridors we measure, and the gap is not marginal. It supports transfers to $1,000,000, holds 50 currencies, and gives you a rate you can verify against any published mid-market quote. For recurring transfers — rent, family support, salary — the difference compounds every month and is the single largest lever available on this page.`,
    },
    pickB: {
      heading: "Pick PayPal when the payment is already inside PayPal",
      body: `PayPal earns its place in one situation: the counterparty already transacts with you through PayPal, and moving the payment outside it would cost you buyer protection, an invoice trail or the relationship itself. Paying a freelancer who invoices via PayPal, or refunding a customer, is a payments problem rather than an FX problem, and the spread is the price of staying inside a system both sides already trust. It reaches 200 countries and settles instantly to another PayPal balance. Choosing it as a general-purpose remittance route is the expensive mistake; choosing it because the payment already lives there is reasonable.`,
    },
    limits: `Figures are estimates from collected pricing against a mid-market reference, not guaranteed quotes. PayPal's consumer and business pricing differ, card funding adds a further charge on both services, and quotes are collected by currency pair — confirm the rate, the funding method and the fee schedule that applies to your account before sending.`,
    verdict: {
      costExplanation: `PayPal's combined fee-and-markup model costs {{COST_PCT:paypal:USD:MXN:100}} all-in on a $100 USD → MXN transfer and {{COST_PCT:paypal:USD:MXN:1000}} on $1,000, against {{COST_PCT:wise:USD:MXN:1000}} for Wise. It led {{LED:paypal}} of the corridors we price; Wise led {{LED:wise}}, trailing by {{SHORTFALL:wise}} on average where it doesn't win outright.`,
      speedExplanation: `PayPal settles instantly between two PayPal balances, which nothing here beats on raw speed. Wise's instant-to-two-day window is close behind for a bank deposit — and unlike a PayPal balance transfer, the money lands somewhere the recipient can spend or withdraw without opening a PayPal account.`,
      coverageExplanation: `PayPal's 200 countries and email-only setup beat Wise's 80 countries and bank-account requirement on pure reach. Wise answers with a $1,000,000 ceiling against a service that is a payments account with an FX feature attached, not a transfer specialist.`,
      bottomLine: `PayPal is the expensive option for a genuine remittance and the right one only when the money is already moving through a PayPal balance — an invoice, a refund, a marketplace payout. For a transfer you're choosing to make from scratch, Wise's visible fee and {{AVG_MARKUP_PCT:wise}} median markup make it the cheaper instrument on the routes where we price both.`,
    },
    faqs: [
      {
        q: "Why is PayPal so much more expensive than Wise for the same transfer?",
        a: "PayPal charges twice: a percentage fee up front (5%, capped at $4.99) and then a 3-4% markup hidden inside the exchange rate. Wise charges once — a visible sending fee that varies by currency — and says it uses the mid-market rate. Neither charge is disclosed as clearly as the other.",
      },
      {
        q: "Does PayPal's $4.99 fee cap make it cheap on large transfers?",
        a: "The fee cap is real, but the rate markup isn't capped — it scales with the amount, so a larger transfer can still cost more in absolute terms even once the fee stops growing. A capped fee next to an uncapped markup is not the same as a capped total cost.",
      },
      {
        q: "Can I avoid the PayPal markup by sending as “friends and family”?",
        a: "That changes the fee PayPal applies to domestic transfers, not the cross-border exchange rate markup, which is built into the conversion regardless of transfer type. It doesn't close the gap with Wise's mid-market rate.",
      },
      {
        q: "Is Wise available if the recipient only has a PayPal account?",
        a: "No — Wise pays out to bank accounts only, so if the recipient can't or won't provide bank details, Wise isn't an option regardless of price. That's the one scenario on this page where PayPal's reach settles the question before cost does.",
      },
    ],
    keyDifferences: [
      "PayPal's cost is two separate charges stacked — a percentage fee capped at $4.99, then a 3-4% markup with no cap at all. Wise charges once, with no markup layered on top.",
      "PayPal settles instantly between two PayPal balances; Wise's instant-to-two-day window is for an actual bank deposit, a different kind of speed.",
      "Wise's $1,000,000 ceiling dwarfs anything PayPal publishes for a standard consumer transfer, and its rate holds regardless of amount.",
      "PayPal reaches 200 countries against Wise's 80 and needs only an email address; Wise requires the recipient to hold a bank account that can receive the deposit.",
    ],
  },

  "paypal-vs-revolut": {
    theDecision: `Both of these are accounts first and transfer services second, which makes this a comparison between two conveniences rather than two remittance products. Revolut converts at its own rate and, on the Standard plan, adds no exchange fee on weekdays for the first £1,000 a month, then a 1% fair usage fee; the catch is the weekend, when Standard adds 1% and Plus 0.5%. PayPal charges 5% (min $0.99, max $4.99) and adds 3–4% to the rate every day of the week. The practical decision is whether both parties can hold a Revolut account, and whether you can wait until Monday.`,
    measuredRecord: `Neither provider leads often: Revolut was the usual leader on {{LED:revolut}} of the corridors we price, PayPal on {{LED:paypal}}. What separates them is how far back they sit when they lose. Revolut's average shortfall is {{SHORTFALL:revolut}} — close to the front, and among the tightest we record — while PayPal's is {{SHORTFALL:paypal}}, the widest of any provider we track. Read that together: Revolut rarely wins because specialist services undercut it at the margin, but it is never far off. PayPal is consistently far off. Revolut also carries the higher <a href="https://www.trustpilot.com/review/revolut.com" target="_blank" rel="noopener noreferrer nofollow">Trustpilot rating</a> of the two by a wide margin.`,
    workedExample: {
      heading: "A worked example: £1,000 to euros",
      body: `On £1,000 GBP→EUR the gap is {{RECEIVE_DIFF:paypal:revolut:GBP:EUR:1000}}, with {{CHEAPER:paypal:revolut:GBP:EUR:1000}} delivering more. Revolut's all-in cost is {{COST_PCT:revolut:GBP:EUR:1000}} against {{COST_PCT:paypal:GBP:EUR:1000}} for PayPal. One timing note this example cannot show: our pricing is observed at a point in time, and Revolut's weekend markup means the same transfer sent on a Saturday costs more than the figure above. If the transfer is not urgent, the day you send is a real lever here — the only page on this site where that is true of one provider and not the other.`,
    },
    secondExample: {
      heading: "A second corridor: $1,000 to Mexico",
      body: `Outside Europe the gap widens rather than narrows: on $1,000 USD→MXN, {{CHEAPER:paypal:revolut:USD:MXN:1000}} delivers {{RECEIVE_DIFF:paypal:revolut:USD:MXN:1000}} more, at {{COST_PCT:revolut:USD:MXN:1000}} all-in against {{COST_PCT:paypal:USD:MXN:1000}} for PayPal. Revolut's weekday rate holds up well outside the euro corridors it's most associated with; PayPal's 3–4% markup applies the same way everywhere, which is the more consistent (and more expensive) of the two patterns.`,
    },
    pickA: {
      heading: "Pick PayPal only where the transaction already lives there",
      body: `PayPal's case is the same here as anywhere: an invoice, a refund, a marketplace payment or a counterparty who will accept nothing else. It reaches 200 countries against Revolut's 150 and needs nothing of the recipient beyond an email address, where Revolut is at its best when both sides hold the app. If the recipient cannot or will not open a new financial account, PayPal's reach is the argument, and you are paying roughly 8–9% all-in for it.`,
    },
    pickB: {
      heading: "Pick Revolut when both sides hold the app and it is a weekday",
      body: `Revolut is the better instrument for anyone moving money regularly between countries they live and work in, rather than sending remittances to a third party. No exchange fee on weekdays within the Standard plan's £1,000 monthly allowance, balances in 36 currencies, no upper transfer limit, and regulation by the <a href="https://register.fca.org.uk" target="_blank" rel="noopener noreferrer">FCA</a> and ECB. Revolut-to-Revolut transfers land instantly and cost nothing. The constraint is that this only works when the recipient is willing to hold an account too — which is precisely the constraint PayPal does not have.`,
    },
    limits: `Revolut's free allowance and weekend markup depend on your plan tier, PayPal's pricing differs between personal and business accounts, and card funding adds a further charge on both. Quotes are collected by currency pair, so confirm your own eligibility and the applicable schedule before sending.`,
    verdict: {
      costExplanation: `On a weekday within the Standard plan's £1,000 monthly allowance, Revolut adds no exchange fee to its own rate; above the allowance a 1% fair usage fee applies. PayPal charges 5% plus a 3-4% markup regardless of day or amount, which is why its average shortfall is {{SHORTFALL:paypal}}.`,
      speedExplanation: `Revolut-to-Revolut transfers land instantly, matching PayPal's balance-to-balance speed, but only when both sides hold the app. Where the recipient doesn't have Revolut, delivery depends on the destination bank's own processing time; PayPal's instant settlement has no such condition attached.`,
      coverageExplanation: `PayPal reaches 200 countries against Revolut's 150 and needs only an email address, where Revolut needs the recipient to open an account. That's the entire coverage argument for PayPal here — everything else favours Revolut once both sides are willing to install the app.`,
      bottomLine: `The day of the week is a genuine lever here in a way it isn't on almost any other comparison on this site: on Revolut's Standard or Plus plan, a transfer converted on a weekday is a different transfer, price-wise, than the same amount converted on a Saturday. Time it right and Revolut wins comfortably; PayPal's price doesn't move regardless of when you send.`,
    },
    faqs: [
      {
        q: "Why does Revolut cost more on weekends?",
        a: "Between Friday evening and Sunday evening, US Eastern Time, Revolut's fee pages add 1% to a conversion on the Standard plan and 0.5% on Plus; Premium, Metal and Ultra pay no weekend fee.",
      },
      {
        q: "What happens after I use Revolut's free £1,000 monthly allowance?",
        a: "On Standard, conversions above £1,000 in a month carry a 1% fair usage fee, and Plus raises the allowance to £3,000 with 0.5% above it. The allowance resets monthly, so it suits smaller, recurring transfers more than one large payment.",
      },
      {
        q: "Is PayPal ever the cheaper option in your data?",
        a: "Not on the corridors we price — PayPal didn't lead a single one against Revolut, and its average shortfall when it loses is the widest of any provider we track. Its case is convenience and reach, not price.",
      },
      {
        q: "Do I need a Revolut account to receive a Revolut transfer?",
        a: "Yes, for the free and fastest route — Revolut-to-Revolut transfers are instant and cost nothing. Revolut can also send to an external bank account, but that removes the main price advantage over a specialist transfer service.",
      },
    ],
    keyDifferences: [
      "Revolut adds no exchange fee on weekdays within the Standard plan's £1,000 monthly allowance, then 1% — PayPal's 3-4% markup applies every day regardless of amount or plan.",
      "Revolut-to-Revolut transfers are instant and free; sending to an external bank adds the destination bank's own processing time, which PayPal's balance transfer doesn't depend on.",
      "PayPal reaches 200 countries against Revolut's 150, and needs nothing from the recipient beyond an email address — Revolut needs an account.",
      "Revolut has no published upper transfer limit; PayPal's practical ceiling is set by its own risk and compliance policies rather than one published figure.",
    ],
  },

  "western-union-vs-moneygram": {
    theDecision: `This is the comparison between the two incumbent cash networks, and price is close to the least useful way to decide it. Western Union has been moving money since 1851 and MoneyGram since 1940; both reach around 200 countries, both pay out in cash at agent locations, and neither is priced to beat a digital specialist. What actually separates them is which network has a staffed agent near the person collecting the money, and what that specific agent charges — a figure that varies by country, by payout method and by whether the sender pays with cash or card, and which no comparison table can resolve for you.`,
    measuredRecord: `Western Union led on {{LED:western-union}} of the corridors we price and MoneyGram on {{LED:moneygram}} — MoneyGram won {{WINRATE:moneygram}} of the contested days it quoted, effectively never. Average shortfalls are {{SHORTFALL:western-union}} and {{SHORTFALL:moneygram}} respectively, so MoneyGram is typically the closer of the two when both lose, while Western Union wins outright more often. Both sit well behind the digital leaders on cost. Treat these as a measure of the cash-network premium rather than a reason to pick one over the other.`,
    workedExample: {
      heading: "A worked example: $1,000 to India",
      body: `On $1,000 USD→INR the gap between them is {{RECEIVE_DIFF:western-union:moneygram:USD:INR:1000}}, with {{CHEAPER:western-union:moneygram:USD:INR:1000}} ahead. Western Union's all-in cost is {{COST_PCT:western-union:USD:INR:1000}} against {{COST_PCT:moneygram:USD:INR:1000}} for MoneyGram. This example understates how much your own quote can differ: both providers price cash pickup differently from bank deposit, and both charge more when the transfer is funded with a card than from a bank account. Get a quote for your exact payout method before treating either figure as yours.`,
    },
    pickA: {
      heading: "Pick Western Union for the larger network and higher ceiling",
      body: `Western Union supports transfers up to $50,000 against MoneyGram's $10,000, quotes 130 currencies against 50, and wins more of the corridors we price outright. If the amount is substantial, or the destination is somewhere thinly served, the larger agent footprint and higher limit are the practical arguments. It also offers bank deposit and mobile wallet alongside cash, so a single account covers more payout methods. It's regulated by <a href="https://www.fincen.gov/msb-registrant-search" target="_blank" rel="noopener noreferrer">FinCEN</a> in the US and the <a href="https://register.fca.org.uk/s/firm?id=001b000000MfgqRAAR" target="_blank" rel="noopener noreferrer">FCA</a> in the UK, among other national authorities.`,
    },
    pickB: {
      heading: "Pick MoneyGram when its agent is the one nearby",
      body: `MoneyGram's argument is locational rather than financial. Its fees start lower at $1.99, it reaches roughly the same 200 countries, and on our measurements it trails the leader by less on average than Western Union does. If the recipient's nearest reliable agent — a specific supermarket, bank branch or post office — is a MoneyGram agent, that settles it, because a marginally better rate at a counter two hours away is worth nothing. Check the agent locator for the collection town first and let the price question follow. It's regulated by <a href="https://www.fincen.gov/msb-registrant-search" target="_blank" rel="noopener noreferrer">FinCEN</a> in the US and the <a href="https://register.fca.org.uk/s/firm?id=001b000000MgGNGAA3" target="_blank" rel="noopener noreferrer">FCA</a> in the UK.`,
    },
    secondExample: {
      heading: "A second corridor: $1,000 to Mexico",
      body: `Mexico is the corridor both networks built their US agent presence around, long before either one priced a digital-first route like India, so it's a fairer test of the core cash-network model than an unfamiliar destination. On $1,000 USD→MXN the gap is {{RECEIVE_DIFF:western-union:moneygram:USD:MXN:1000}}, with {{CHEAPER:western-union:moneygram:USD:MXN:1000}} ahead at {{COST_PCT:western-union:USD:MXN:1000}} all-in for Western Union against {{COST_PCT:moneygram:USD:MXN:1000}} for MoneyGram. As with the India example, get a quote for your specific payout method — agent pricing isn't something either network publishes as a flat rate.`,
    },
    limits: `Agent-level pricing is not something we observe. Both networks vary fees by corridor, payout method and funding method, and cash pickup availability depends on the specific agent. Confirm the quote, the collection location and the identification the recipient will need before sending.`,
    verdict: {
      costExplanation: `Western Union led {{LED:western-union}} of the corridors we price ({{LEADRATE:western-union}}) and MoneyGram {{LED:moneygram}} ({{LEADRATE:moneygram}}); MoneyGram won {{WINRATE:moneygram}} of the contested days it quoted. When not first, MoneyGram averaged {{SHORTFALL:moneygram}} behind the best payout and Western Union {{SHORTFALL:western-union}}.`,
      speedExplanation: `Both are cash networks built for same-day collection, and neither is meaningfully faster than the other on the corridors we track — the real speed variable is which network's nearest agent is actually staffed and open, not a published delivery window.`,
      coverageExplanation: `Western Union quotes 130 currencies against MoneyGram's roughly 50 and caps transfers at $50,000 against MoneyGram's $10,000 — a real ceiling difference for anyone sending a larger amount through a cash network rather than a bank transfer.`,
      bottomLine: `Price is close to the least useful way to choose between these two. Both have spent the better part of a century building physical agent networks, and the question that actually decides a transfer is which network has a staffed counter near the person collecting it — something no comparison table, including this one, can answer for your specific town.`,
    },
    faqs: [
      {
        q: "Which agent network is bigger, Western Union or MoneyGram?",
        a: "Western Union's is larger by most published counts and has a longer operating history (1851 against 1940), which shows up in its wider currency list — 130 against MoneyGram's roughly 50. Neither company publishes a directly comparable agent-location count, so check the agent locator for the specific collection town rather than assuming reach from brand size.",
      },
      {
        q: "Why does Western Union win more often if MoneyGram's average shortfall is smaller?",
        a: "The two measurements answer different questions. Win rate counts how often a provider is outright cheapest; average shortfall measures how far behind it falls on the corridors it doesn't win. MoneyGram loses more often but by less each time, while Western Union wins more often outright — both can be true at once.",
      },
      {
        q: "Can I send more than $10,000 through MoneyGram?",
        a: "Not on a single transfer under its published $10,000 ceiling — Western Union's $50,000 limit is the higher of the two for a large cash-network transfer. For anything close to either limit, confirm the current figure and any reporting requirements directly with the provider before sending.",
      },
      {
        q: "Is one of these networks cheaper for a first-time sender?",
        a: "Both frequently run first-transfer promotions that undercut their standing price, so a first transfer through either is a poor guide to what you'll pay on the second one. Compare the returning-customer rate, not the welcome offer, if this is a corridor you'll use more than once.",
      },
    ],
    keyDifferences: [
      "MoneyGram's opening fee is lower, from $1.99; Western Union's wider agent network and 130-currency list come with a correspondingly higher typical fee.",
      "Western Union's $50,000 ceiling is five times MoneyGram's $10,000 — the gap that matters for anyone sending a genuinely large amount through a cash network.",
      "Both settle same-day at a staffed counter; neither publishes a meaningfully faster standard window than the other.",
      "Western Union has been building its agent network since 1851, nearly a century before MoneyGram (1940) — the age gap shows up in Western Union's wider currency and country reach.",
    ],
  },

  "remitly-vs-western-union": {
    theDecision: `Both of these will put cash in someone's hand, which is why the comparison gets made. The difference is what each was designed around. Western Union is an agent network that added an app; Remitly is an app that contracts with payout networks. That shapes everything downstream: Western Union covers roughly 200 countries and 130 currencies because it spent a century building counters, while Remitly covers 100 countries and 40 currencies but prices its core remittance corridors harder and settles its express tier in minutes. If your corridor is one Remitly serves, it is usually the better-priced route; if it is not, Western Union probably still reaches it.`,
    measuredRecord: `Western Union led on {{LED:western-union}} of the corridors we price against {{LED:remitly}} for Remitly — Western Union wins outright more often across the whole tracked set. But average shortfall reverses the picture: Remitly trails the leader by {{SHORTFALL:remitly}} when it loses, against {{SHORTFALL:western-union}} for Western Union. So Remitly is more consistently near the front while Western Union more often takes the front outright, which is the signature of a broad network that is sharp on some routes and expensive on others.`,
    workedExample: {
      heading: "A worked example: $1,000 to India",
      body: `On $1,000 USD→INR the gap is {{RECEIVE_DIFF:remitly:western-union:USD:INR:1000}}, with {{CHEAPER:remitly:western-union:USD:INR:1000}} delivering more. Remitly's fee is {{FEE:remitly:USD:INR:1000}} at an all-in cost of {{COST_PCT:remitly:USD:INR:1000}}; Western Union's is {{FEE:western-union:USD:INR:1000}} at {{COST_PCT:western-union:USD:INR:1000}}. Remitly's headline promotions apply to a first transfer only, so for regular sending compare the returning-customer price: the useful figure is the first transfer plus eleven repeats, not the welcome offer.`,
    },
    pickA: {
      heading: "Pick Remitly for a corridor it actually serves",
      body: `Remitly is the sharper instrument on established remittance routes — the US, UK, Canada and Australia into South Asia, the Philippines, Mexico and East Africa. Express delivery arrives in minutes, economy costs less if the money can wait, and cash pickup, mobile money and home delivery are all available. Its <a href="https://www.trustpilot.com/review/remitly.com" target="_blank" rel="noopener noreferrer nofollow">Trustpilot rating</a> is the higher of the two. The constraint is the narrower country list — and depending on your account's verification level and sending country, your actual per-transfer limit may sit well below Remitly's published $300,000 US ceiling, which is itself six times Western Union's $50,000 cap.`,
    },
    pickB: {
      heading: "Pick Western Union for reach, size and unusual destinations",
      body: `Western Union's argument is coverage: around 200 countries, 130 currencies, transfers to $50,000, and a physical counter in places where app-based payout partners do not operate. For a destination Remitly does not serve, an amount above Remitly's limit, or a recipient who needs to walk into a known location and collect cash with a passport, this is the one that works. You pay for that through the rate, and on our measurements the premium is real.`,
    },
    secondExample: {
      heading: "A second corridor: $1,000 to Mexico",
      body: `Mexico is where both companies compete most directly — a well-established remittance corridor for Western Union's agent network and one of Remitly's core priced routes, unlike India where the two start from more different footing. On $1,000 USD→MXN the gap is {{RECEIVE_DIFF:remitly:western-union:USD:MXN:1000}}, with {{CHEAPER:remitly:western-union:USD:MXN:1000}} delivering more, at {{COST_PCT:remitly:USD:MXN:1000}} all-in for Remitly against {{COST_PCT:western-union:USD:MXN:1000}} for Western Union. Confirm your own payout method before relying on either figure — cash pickup and bank deposit are not priced the same by either provider.`,
    },
    limits: `Promotional first-transfer rates are excluded from the comparison but may change what you actually pay once. Quotes are collected by currency pair, so confirm that your corridor, payout method and amount are supported before relying on either figure.`,
    verdict: {
      costExplanation: `Western Union takes the front more often across the corridors we price — {{LED:western-union}} against {{LED:remitly}} for Remitly — but Remitly trails the leader by less when it isn't first, {{SHORTFALL:remitly}} against {{SHORTFALL:western-union}}. Read together: Remitly is consistently near the front on its supported routes, Western Union more often takes the front outright across a much wider set.`,
      speedExplanation: `Remitly's express tier settles in minutes on the corridors it serves, ahead of anything Western Union publishes as a standard window. That speed is specific to Remitly's narrower, digitally-optimised route list — it doesn't extend to destinations only Western Union's older agent network reaches.`,
      coverageExplanation: `Western Union's century-old agent network reaches roughly 200 countries and 130 currencies against Remitly's 100 countries and 40 currencies, built around established remittance corridors rather than global reach. Remitly's $300,000 US ceiling is six times Western Union's $50,000 cap on the corridors where both operate.`,
      bottomLine: `If your corridor is one of the established routes Remitly prices sharply — the US, UK, Canada or Australia into South Asia, the Philippines, Mexico or East Africa — it's usually the better-priced choice. Outside that list, Western Union's older, wider network is more likely to actually serve the destination at all, which makes coverage the deciding factor rather than price.`,
    },
    faqs: [
      {
        q: "Does Remitly serve every country Western Union does?",
        a: "No — Remitly covers around 100 countries against Western Union's roughly 200, concentrated on established remittance corridors rather than global reach. If your destination is a less common one, check Remitly's coverage list before assuming it's an option at all.",
      },
      {
        q: "Is Remitly's $300,000 limit reliable for a large one-off transfer?",
        a: "It's Remitly's published US ceiling, not a guarantee for your specific account — verification level, payment method and sending country can all lower the practical limit well below it. For a transfer near either provider's stated ceiling, confirm your actual limit before relying on the headline figure.",
      },
      {
        q: "Why would Western Union ever be cheaper than a digital-first competitor like Remitly?",
        a: "It isn't, consistently — Remitly is cheaper more often on the corridors it prices sharply. Western Union's advantage is reaching routes and payout situations Remitly doesn't serve at all, not beating it on price where both compete.",
      },
      {
        q: "Which is better for sending cash to a recipient with no bank account?",
        a: "Both support cash pickup, so the deciding factor is which network has a working agent location near the recipient — not the two providers' published country counts. Check the specific collection town in each provider's agent locator rather than assuming from national coverage.",
      },
    ],
    keyDifferences: [
      "Remitly's narrower, digitally-optimised route list prices established corridors (US/UK/Canada/Australia into South Asia, the Philippines, Mexico, East Africa) sharper than Western Union's century-old agent network typically does.",
      "Western Union's $50,000 ceiling and 200-country, 130-currency reach cover destinations and amounts Remitly's $300,000 US-only ceiling and 100-country list don't.",
      "Remitly's express tier settles in minutes; Western Union's standard cash-counter window is same-day but not minutes-fast.",
      "Remitly is a digital-first app with contracted payout partners; Western Union is a physical agent network that added an app on top — the two started from opposite ends of the same problem.",
    ],
  },

  "wise-vs-western-union": {
    theDecision: `This is the clearest statement of the trade-off the whole category runs on: transparent pricing against physical reach. Wise publishes the mid-market rate, adds no markup, and charges a fee you can read — but it pays out to bank accounts only, in 80 countries. Western Union pays cash across roughly 200 countries through an agent network it has been building since 1851, and recovers its cost through a 1–4% rate markup. Neither is a better product in the abstract. The decision is made by the recipient: if they bank, Wise is cheaper by a clear margin; if they collect cash, Wise is not in the running.`,
    measuredRecord: `Wise led on {{LED:wise}} of the corridors we price against {{LED:western-union}} for Western Union, with average shortfalls of {{SHORTFALL:wise}} and {{SHORTFALL:western-union}}. Wise is the most consistent leader in our data and Western Union the strongest of the legacy cash networks — which makes this pair the cleanest measure available of what the cash option costs. The gap is the price of the counter, not evidence that Western Union is mispriced.`,
    workedExample: {
      heading: "India at $1,000: what the counter costs",
      body: `Sending $1,000 from the US to India, the payouts differ by {{RECEIVE_DIFF:wise:western-union:USD:INR:1000}}, with {{CHEAPER:wise:western-union:USD:INR:1000}} ahead. Wise's all-in cost is {{COST_PCT:wise:USD:INR:1000}} against {{COST_PCT:western-union:USD:INR:1000}} for Western Union. Worth isolating: Wise's cost is entirely its fee, because its markup is 0% — so on a larger transfer Wise's cost grows slowly while a percentage markup grows in step with the amount. On recurring transfers that difference compounds monthly.`,
    },
    secondExample: {
      heading: "Mexico, where the margin tightens",
      body: `For $1,000 into pesos the gap narrows to {{RECEIVE_DIFF:wise:western-union:USD:MXN:1000}}, with {{CHEAPER:wise:western-union:USD:MXN:1000}} ahead at {{COST_PCT:wise:USD:MXN:1000}} against {{COST_PCT:western-union:USD:MXN:1000}} for Western Union. That's a noticeably tighter margin than the India example — Western Union's markup isn't flat across corridors, and Mexico is one of the routes where its agent network keeps it closer to competitive.`,
    },
    pickA: {
      heading: "Choose Wise when the money is going into a bank account",
      body: `When the recipient can take a bank deposit, Wise leaves them with more than Western Union on every route we measure, and the ceiling is high: transfers to $1,000,000, balances in 50 currencies, regulation by the <a href="https://register.fca.org.uk/s/firm?id=001b000001EjC6SAAV" target="_blank" rel="noopener noreferrer">FCA</a>, <a href="https://www.fincen.gov/msb-registrant-search" target="_blank" rel="noopener noreferrer">FinCEN</a> and ASIC. For tuition, property, payroll, contractors or your own accounts abroad, the audit trail matters as much as the price — you can check the rate you were given against any published mid-market quote, a check a marked-up rate never passes.`,
    },
    pickB: {
      heading: "Pick Western Union when cash or coverage decides it",
      body: `Western Union reaches destinations and recipients Wise structurally cannot: someone without a bank account, a country outside Wise's 80, a recipient who needs money within minutes at a counter, or a payout in one of the 130 currencies it quotes. Add mobile wallet delivery and a $50,000 ceiling. When any of those apply, the comparison is not close, because the alternative is not a worse price — it is no transfer at all.`,
    },
    limits: `Western Union's pricing varies by payout method, funding method and agent; Wise's fee varies by currency and funding method. Quotes are collected by currency pair, so we cannot confirm either serves your specific sending country — check before you commit.`,
    verdict: {
      costExplanation: `Wise led {{LED:wise}} of the corridors we price against {{LED:western-union}} for Western Union — a gap that follows from the two pricing models, because Wise's cost is entirely a stated fee with no markup, while Western Union recovers its network cost through a 1-4% spread that scales with the amount sent.`,
      speedExplanation: `Wise's instant-to-two-day window covers bank deposits only; Western Union can have cash waiting at an agent counter within minutes — a payout Wise does not offer at all. Neither is faster in an absolute sense — they're fast at different things.`,
      coverageExplanation: `Western Union's 200-country, 130-currency agent network reaches destinations and payout situations Wise structurally cannot serve — no bank account, no address to deposit into, nothing but a name and an ID at a counter. Wise counters with a $1,000,000 ceiling and a third regulator (FCA, FinCEN and ASIC) for the bank-to-bank transfers it does handle.`,
      bottomLine: `This pair is close to the cleanest read on this site of what a physical cash network actually costs: Wise's zero-markup rate against Western Union's agent-funded spread, on a recipient who could use either. If the recipient banks, that gap is the whole decision. If they don't, price stops being the question: Western Union is the one of the two that can reach them.`,
    },
    faqs: [
      {
        q: "Is Western Union ever cheaper than Wise in your data?",
        a: "Not on the corridors we price — Wise's zero-markup, fee-only model keeps it ahead everywhere we measure. Western Union's case isn't price; it's reaching a recipient who has no bank account or lives somewhere Wise doesn't operate.",
      },
      {
        q: "Does Wise's fee ever get more expensive than Western Union's markup?",
        a: "Wise's fee is a small percentage with no markup layered on top, so its total cost grows slowly with the transfer size. Western Union's markup is a percentage of the whole amount, so it grows in step — the gap between them tends to widen, not narrow, as the transfer gets larger.",
      },
      {
        q: "Can Western Union deposit directly to a bank account like Wise does?",
        a: "Yes. Western Union pays into bank accounts as well as to cash counters and wallets, but its rate margin applies whichever payout you pick, so on that specific payout method Wise remains the cheaper route for a recipient who could use either.",
      },
      {
        q: "Why does this comparison matter if Wise doesn't offer cash pickup at all?",
        a: "Because it isolates the price of physical reach for a recipient who could receive either way. For someone who genuinely has no other option but cash, the comparison is moot — Western Union is the only route on this page, not the cheaper one.",
      },
    ],
    keyDifferences: [
      "Wise's cost is a stated fee with 0% markup; Western Union recovers its network cost through a 1-4% markup that scales with the amount sent.",
      "Western Union pays cash at a staffed counter; Wise pays out to a bank account only — neither can substitute for the other's payout method.",
      "Wise's $1,000,000 ceiling and three regulators (FCA, FinCEN, ASIC) fit a large, audit-trail-conscious transfer; Western Union's $50,000 cap and agent network fit reach into places Wise doesn't operate.",
      "Western Union quotes 130 currencies and roughly 200 countries against Wise's 50 currencies and 80 countries — the reach gap is the price of the counter.",
    ],
  },

  "wise-vs-worldremit": {
    theDecision: `Both are digital-first and neither runs its own counters, so this is a narrower comparison than it looks: it turns almost entirely on payout method. Wise is bank deposit only, at the mid-market rate with a visible fee. WorldRemit is built for the last mile in emerging markets — mobile money, cash pickup and airtime top-up alongside bank deposit, across 130 countries and 70 currencies, with 0.5–3% inside the rate. If the money is going to a bank account, this is a cost comparison. If it is going to an M-Pesa wallet or a phone balance, only one of them can do it.`,
    measuredRecord: `Wise led on {{LED:wise}} of the corridors we price against {{LED:worldremit}} for WorldRemit. WorldRemit's average shortfall is {{SHORTFALL:worldremit}} against {{SHORTFALL:wise}} for Wise — closer than the lead counts suggest, and tighter than most of the cash-capable providers we track. WorldRemit is competitive without often being first, which is a reasonable position for a service selling payout reach rather than price.`,
    workedExample: {
      heading: "A worked example: $1,000 to India",
      body: `On $1,000 USD→INR the gap is {{RECEIVE_DIFF:wise:worldremit:USD:INR:1000}}, with {{CHEAPER:wise:worldremit:USD:INR:1000}} delivering more. Wise's all-in cost is {{COST_PCT:wise:USD:INR:1000}} against {{COST_PCT:worldremit:USD:INR:1000}} for WorldRemit. India is a bank-deposit corridor, which is Wise's strongest ground; the comparison narrows considerably on corridors where mobile money is the normal way to receive money, because there the alternative is not a cheaper bank transfer but no transfer.`,
    },
    secondExample: {
      heading: "A second corridor: $1,000 to Mexico",
      body: `The pattern holds outside India: on $1,000 USD→MXN, {{CHEAPER:wise:worldremit:USD:MXN:1000}} delivers {{RECEIVE_DIFF:wise:worldremit:USD:MXN:1000}} more, at an all-in cost of {{COST_PCT:wise:USD:MXN:1000}} against {{COST_PCT:worldremit:USD:MXN:1000}} for WorldRemit. WorldRemit's markup runs wider on a bank-deposit corridor like this one than on the mobile-money routes it's built for — the gap you saw on India isn't a one-off.`,
    },
    pickA: {
      heading: "Choose Wise when the money lands in a bank account",
      body: `Against WorldRemit, Wise wins where the recipient banks and you want a rate you can check against mid-market. The 0% markup means cost does not scale with the amount the way a percentage markup does, which matters above a few thousand: transfers run to $1,000,000 against WorldRemit's $10,000 ceiling. Balances in 50 currencies and <a href="https://register.fca.org.uk/s/firm?id=001b000001EjC6SAAV" target="_blank" rel="noopener noreferrer">FCA</a>, <a href="https://www.fincen.gov/msb-registrant-search" target="_blank" rel="noopener noreferrer">FinCEN</a> and ASIC regulation round it out.`,
    },
    pickB: {
      heading: "Pick WorldRemit for mobile money, cash and airtime",
      body: `WorldRemit's case is the last mile. Mobile money into wallets like M-Pesa and MTN, cash pickup, and airtime top-up direct to a recipient's phone are payout methods Wise does not offer at all, and in much of sub-Saharan Africa and parts of South and Southeast Asia they are how money is actually received. It quotes 70 currencies against Wise's 50 and reaches 130 countries against 80. Fees start at $0.99, and delivery is typically minutes to three days.`,
    },
    limits: `Mobile money and airtime availability vary by country and network, and WorldRemit's pricing differs by payout method. Quotes are collected by currency pair, so confirm that your corridor and chosen payout method are supported before sending.`,
    verdict: {
      costExplanation: `Wise led {{LED:wise}} of the corridors we price against {{LED:worldremit}} for WorldRemit, but WorldRemit's average shortfall of {{SHORTFALL:worldremit}} is tighter than most cash-and-mobile-money providers we track against Wise's {{SHORTFALL:wise}} — competitive without often finishing first, consistent with a service selling payout reach rather than the lowest possible rate.`,
      speedExplanation: `Both quote similar delivery windows on bank deposit corridors — Wise instant to two days, WorldRemit minutes to three days — so speed rarely separates them on a route both can serve. The real speed question is how fast the recipient can use the money once it lands, which depends on the payout method more than the provider.`,
      coverageExplanation: `WorldRemit's 130 countries and 70 currencies include mobile money and airtime top-up, payout methods built for markets where a bank account isn't the default — Wise offers neither. Wise answers with a $1,000,000 ceiling against WorldRemit's $10,000, a real constraint for anyone sending a larger amount.`,
      bottomLine: `For a bank-deposit corridor, this is mostly a cost comparison and Wise usually wins it. For mobile money, cash pickup or airtime — the payout methods WorldRemit is actually built around — Wise has nothing to offer at any price, which makes this less a price comparison than a question of what the recipient can receive at all.`,
    },
    faqs: [
      {
        q: "Can Wise send money to a mobile money wallet like M-Pesa?",
        a: "No — Wise pays out to bank accounts only. WorldRemit is the option on this page for mobile money, cash pickup or airtime top-up; if the recipient uses any of those, the comparison is decided before cost enters it.",
      },
      {
        q: "Is WorldRemit's markup the same on every corridor?",
        a: "No, it varies by payout method and destination — our data shows it runs wider on bank-deposit corridors like the ones priced here than it likely does on the mobile-money routes WorldRemit is built for, where it competes more on reach than on a broker-style bank transfer.",
      },
      {
        q: "Why would I choose WorldRemit over Wise if Wise is cheaper on bank transfers?",
        a: "Only if the recipient can't or won't receive a bank deposit. WorldRemit's mobile money and airtime options serve recipients Wise structurally can't reach, and in much of the markets WorldRemit targets, a mobile wallet is the normal way money is actually received, not a fallback.",
      },
      {
        q: "Does WorldRemit's $10,000 limit apply to every transfer?",
        a: "It's WorldRemit's published ceiling; the practical limit on your account can be lower depending on verification level and payout method. For a transfer approaching either provider's limit, confirm the current figure directly rather than relying on the published number.",
      },
    ],
    keyDifferences: [
      "WorldRemit's 0.5-3% markup buys mobile money, cash pickup and airtime top-up — payout methods Wise doesn't offer at any price; Wise's 0% markup only buys a bank deposit.",
      "Wise's $1,000,000 ceiling is a hundred times WorldRemit's $10,000 — the gap that matters for a transfer well above remittance size.",
      "Both quote similar delivery windows on a bank-deposit corridor (Wise instant to two days, WorldRemit minutes to three days); the real speed difference shows up on WorldRemit's mobile-money routes, which Wise can't serve at all.",
      "WorldRemit's 130 countries and 70 currencies edge out Wise's 80 countries and 50 currencies, concentrated in markets where mobile money is the normal way to receive money.",
    ],
  },

  "ofx-vs-xe": {
    theDecision: `These two are the closest match on the site, and that is the finding rather than a failure of the comparison. Both are long-established FX brokers — OFX since 1998, XE since 1993 — both charge no transfer fee, both recover cost through a 0.5–1.5% rate markup, both pay out to bank accounts only, and both quote in one to four business days. Neither offers cash pickup, mobile money or a spending account. The decision comes down to two things a price table does not show: the size of the transfer, and whether you want a dealer on the phone.`,
    measuredRecord: `A caution before the numbers, because this pair is where a win rate misleads. OFX led {{LED:ofx}} of the corridors we price and XE led {{LED:xe}}. OFX won {{WINRATE:ofx}} of the contested days it quoted, measured on a handful of corridors, while XE won {{WINRATE:xe}} of its contested days across a much larger set — the denominators are not comparable, and the higher percentage is the less reliable figure. Average shortfall is the fairer read at these sample sizes: {{SHORTFALL:ofx}} for OFX and {{SHORTFALL:xe}} for XE. Both sit behind the digital leaders on the corridors we price; the broker model competes on service and size, not on small-transfer pricing.`,
    workedExample: {
      heading: "A worked example: $1,000 to India",
      body: `On $1,000 USD→INR the gap is {{RECEIVE_DIFF:ofx:xe:USD:INR:1000}}, with {{CHEAPER:ofx:xe:USD:INR:1000}} ahead — all-in costs of {{COST_PCT:ofx:USD:INR:1000}} and {{COST_PCT:xe:USD:INR:1000}} respectively. Read this one with care: $1,000 is well below the amount at which either broker is competitive. Both quote better rates as the amount rises, and neither charges a fee, so their cost curve flattens where a per-transfer fee would not. The meaningful comparison for these two happens at $20,000 and above, which our sample corridors do not reach.`,
    },
    secondExample: {
      heading: "A second corridor: $1,000 to Mexico",
      body: `The same ordering holds on $1,000 USD→MXN: {{CHEAPER:ofx:xe:USD:MXN:1000}} delivers {{RECEIVE_DIFF:ofx:xe:USD:MXN:1000}} more, at {{COST_PCT:xe:USD:MXN:1000}} against {{COST_PCT:ofx:USD:MXN:1000}} for OFX. Two data points from two different currency pairs pointing the same way is weak evidence on its own, but it's enough to say the India result wasn't a one-off — get a live quote for your own corridor rather than assuming either pattern generalises further than that.`,
    },
    pickA: {
      heading: "Pick OFX for large transfers and a named dealer",
      body: `OFX has no upper transfer limit and no transfer fee, and its proposition above roughly $10,000 is a dealer you can call — useful when a transfer is time-sensitive, needs to be split, or is part of something larger like a property purchase or an emigration. It reaches 190 countries, the widest in this pair, and is regulated by ASIC, the <a href="https://register.fca.org.uk/s/firm?id=001b000000Mg5hRAAR" target="_blank" rel="noopener noreferrer">FCA</a> and <a href="https://www.fincen.gov/msb-registrant-search" target="_blank" rel="noopener noreferrer">FinCEN</a>. For a one-off five- or six-figure transfer where a fractional rate improvement outweighs any fee, this is the model that fits.`,
    },
    pickB: {
      heading: "Pick XE for breadth of currency and a self-serve transfer",
      body: `XE quotes 130 currencies against OFX's 55, which is the widest currency list in this comparison and the practical argument for anyone sending to a less common destination. It carries the higher <a href="https://www.trustpilot.com/review/xe.com" target="_blank" rel="noopener noreferrer nofollow">Trustpilot rating</a> of the two, adds FINTRAC to the regulatory set, and caps transfers at $500,000 — above almost any personal transfer. If you want to run the transfer yourself without a dealer relationship, and your currency is an unusual one, XE is the better fit.`,
    },
    limits: `Both brokers quote rates that improve with transfer size in a way a fixed-amount comparison cannot capture. Neither offers cash payout. Quotes are collected by currency pair, so confirm your corridor, amount band and account eligibility directly. OFX's "no transfer fee" is confirmed fee-free regardless of amount for US-dollar transfers specifically; outside the US it charges a flat fee (e.g. AU$/CA$15) below a country-specific threshold, so check the policy for your own country before sending.`,
    verdict: {
      costExplanation: `Both charge no transfer fee and recover cost through a similar 0.5-1.5% rate markup, so the gap in contested days won ({{WINRATE:ofx}} for OFX against {{WINRATE:xe}} for XE) is measured on very different sample sizes and shouldn't be read as a real cost verdict — average shortfall, {{SHORTFALL:ofx}} against {{SHORTFALL:xe}}, is the fairer comparison at this scale.`,
      speedExplanation: `Neither is faster than the other in any meaningful sense — both quote one to four business days and neither offers same-day or cash delivery. Speed simply isn't the variable this pair is decided on.`,
      coverageExplanation: `XE quotes 130 currencies against OFX's 55, the widest currency list in this comparison; OFX counters with no upper transfer limit against XE's $500,000 cap and reaches 190 countries, the broadest of the two on country count.`,
      bottomLine: `This is the closest match on the site, and that's the actual finding rather than a gap in the comparison — two long-established brokers with near-identical pricing models. The decision comes down to two things no price table shows: the size of the transfer, where OFX's uncapped limit and dealer service start to matter, and whether you want to run the transfer yourself, where XE's wider currency list and self-serve model fit better.`,
    },
    faqs: [
      {
        q: "Is OFX's win rate more reliable than XE's given they're both brokers?",
        a: "No — OFX's win rate is measured on a much smaller set of corridors than XE's, so the higher-looking percentage is actually the less reliable figure. Average shortfall, which controls for sample size, is the fairer number to compare between these two.",
      },
      {
        q: "At what transfer size do OFX and XE actually become competitive?",
        a: "Both brokers' rates improve as the transfer size grows, in a way our $1,000 sample corridors don't capture — their real competitive range is generally well above $10,000-$20,000, where a fractional rate improvement outweighs the absence of a fee on either side.",
      },
      {
        q: "Does OFX really charge no fee on every transfer?",
        a: "OFX's no-fee claim is confirmed for US-dollar transfers regardless of amount. Outside the US, it charges a flat fee (for example AU$/CA$15) below a country-specific threshold, so check the policy that applies to your sending country before assuming the fee-free claim covers your transfer.",
      },
      {
        q: "Which broker is better for an emigration or property transfer?",
        a: "OFX's dealer service and lack of an upper limit suit a large, one-off transfer like a property purchase, where a named contact can help split or time the payment. XE's wider currency list is the better fit if the destination currency itself is the constraint rather than the transfer size.",
      },
    ],
    keyDifferences: [
      "Both charge no transfer fee and recover cost through a similar 0.5-1.5% markup — the closest pricing match tracked on this site.",
      "OFX has no upper transfer limit; XE caps at $500,000, still well above almost any personal transfer.",
      "XE's 130 currencies is the widest list in this comparison, against OFX's 55 — the practical argument for an unusual destination currency.",
      "XE adds FINTRAC to its regulator set alongside ASIC, FCA and FinCEN; OFX carries the same three without FINTRAC.",
    ],
  },

  "ofx-vs-xoom": {
    theDecision: `There is very little overlap between these two, and the page is most useful for showing that. OFX is a no-fee FX broker for bank-to-bank transfers, with no upper limit, one to three business days, and a dealer for larger amounts. Xoom is PayPal's remittance arm: cash pickup, mobile reload and bank deposit across 130 countries, settling in minutes, priced with a 1–3% rate markup and a fee up to $4.99. One is built for a large planned transfer; the other for a small urgent one. Anyone genuinely choosing between them has not yet decided what kind of transfer this is.`,
    measuredRecord: `OFX led {{LED:ofx}} of the corridors we price and Xoom {{LED:xoom}}. OFX's win rate is measured on a very small corridor sample and should not be read against Xoom's larger one; average shortfall is the more comparable figure, at {{SHORTFALL:ofx}} for OFX and {{SHORTFALL:xoom}} for Xoom. Xoom quotes far more of the remittance corridors we track, which is consistent with what it is for. Neither leads often.`,
    workedExample: {
      heading: "A worked example: $1,000 to Pakistan",
      body: `On $1,000 USD→PKR the gap is {{RECEIVE_DIFF:ofx:xoom:USD:PKR:1000}}, with {{CHEAPER:ofx:xoom:USD:PKR:1000}} delivering more — {{COST_PCT:ofx:USD:PKR:1000}} all-in for OFX against {{COST_PCT:xoom:USD:PKR:1000}} for Xoom. The number that does not appear here is time. OFX quotes one to three business days; Xoom quotes minutes. If the money has to arrive today, only Xoom's figure is on the table — OFX cannot deliver today at any price — and the comparison is decided before price enters it.`,
    },
    secondExample: {
      heading: "Why the example isn't India",
      body: `USD→INR is the route most readers of this page are pricing, and it used to be the example here. We took it out because the only bank-deposit rate Xoom shows a visitor without an account on that route is a first-transfer promotion — a rate for a new or lapsed customer's first send, not for anyone sending regularly. This site compares standard rates, so Xoom has no India figure here until its standard rate is visible to us. Beyond that, the two overlap on only a handful of pairs: Xoom quotes {{COSTCORRIDORS:xoom}} of the corridors we price against {{COSTCORRIDORS:ofx}} for OFX. If your corridor isn't USD→PKR, get a live quote from both rather than extrapolating from this one.`
    },
    pickA: {
      heading: "Pick OFX for planned transfers, especially large ones",
      body: `OFX suits a transfer you can schedule: no fee at all, no upper limit, 190 countries, and dealer support once the amount is substantial. Property deposits, tuition instalments, emigration transfers and business payments are its natural cases. The trade-off is that it settles in business days and pays out only to bank accounts, so it is the wrong instrument for anything urgent or anything a recipient needs to collect in cash. It's regulated by <a href="https://register.fca.org.uk/s/firm?id=001b000000Mg5hRAAR" target="_blank" rel="noopener noreferrer">FCA</a>, <a href="https://www.fincen.gov/msb-registrant-search" target="_blank" rel="noopener noreferrer">FinCEN</a> and ASIC.`,
    },
    pickB: {
      heading: "Pick Xoom for speed and non-bank payout",
      body: `Xoom is built for the transfer that has to land now. Cash pickup, mobile reload and bank deposit across 130 countries, settlement in minutes, and a familiar PayPal login and balance behind it. Transfers run to $50,000. You pay for the speed and the payout options through a 1–3% markup plus a fee, which on our measurements leaves it behind the cheapest digital routes — but "behind on price" and "the only option that arrives in time" are not competing claims.`,
    },
    limits: `OFX's rates improve with transfer size in a way a $1,000 comparison cannot show, and Xoom prices cash pickup differently from bank deposit. Quotes are collected by currency pair — confirm corridor, payout method and speed with the provider before sending. OFX's "no fee" claim holds at any amount for US-dollar sends; senders elsewhere pay a flat fee under a local threshold that differs by country, so look up your own before setting it against Xoom's fee.`,
    verdict: {
      costExplanation: `OFX charges no fee at all and recovers cost through its markup alone; Xoom adds a fee up to $4.99 on top of a similar 1-3% markup. OFX's win rate is measured on a small corridor sample and shouldn't be compared directly against Xoom's much larger one — {{SHORTFALL:ofx}} against {{SHORTFALL:xoom}} average shortfall is the more comparable figure.`,
      speedExplanation: `This is the widest speed gap tracked on the site: OFX settles in one to three business days, Xoom in minutes. That difference alone decides the comparison for anyone who needs the money to arrive today, regardless of which one is nominally cheaper.`,
      coverageExplanation: `Xoom pays out via cash pickup, mobile reload and bank deposit across 130 countries; OFX pays to bank accounts only but has no upper transfer limit against Xoom's $50,000 cap, and adds dealer support once the amount is substantial.`,
      bottomLine: `OFX and Xoom solve different problems. OFX is built for a transfer you can schedule — large, planned, bank-to-bank. Xoom is built for the transfer that has to land today, in cash or a mobile wallet if needed. Anyone genuinely torn between them likely hasn't decided yet what kind of transfer this is.`,
    },
    faqs: [
      {
        q: "Why do OFX and Xoom overlap on so few corridors?",
        a: "Xoom prices far more of the remittance corridors we track than OFX, whose route list is built around large planned transfers rather than everyday remittance pairs — so the two rarely quote the same currency pair at the same amount. USD to PKR is one where they do, which is why it carries the like-for-like example above.",
      },
      {
        q: "Can OFX deliver cash the way Xoom does?",
        a: "No — OFX pays out to bank accounts only, on a one-to-three business day timeline. If the recipient needs cash pickup or a mobile wallet today, Xoom is the only one of the two that can do it, regardless of price.",
      },
      {
        q: "Is OFX cheaper than Xoom once you account for the fee?",
        a: "On $1,000 USD to PKR the gap is {{RECEIVE_DIFF:ofx:xoom:USD:PKR:1000}}, with {{CHEAPER:ofx:xoom:USD:PKR:1000}} delivering more — but one corridor shouldn't be extrapolated to your own transfer. OFX's rates also improve with transfer size in a way our $1,000 sample doesn't capture; get a live quote from both for your actual amount and corridor.",
      },
      {
        q: "Does OFX's no-fee claim apply everywhere?",
        a: "It's confirmed fee-free regardless of amount for US-dollar transfers specifically. Outside the US, OFX charges a flat fee below a country-specific threshold — check the policy for your sending country before assuming it applies to your transfer.",
      },
    ],
    keyDifferences: [
      "OFX charges no fee and settles in one to three business days; Xoom charges a fee up to $4.99 and settles in minutes — the two are optimised for opposite priorities.",
      "Xoom pays out via cash pickup, mobile reload and bank deposit across 130 countries; OFX pays to a bank account only, with no upper limit against Xoom's $50,000 cap.",
      "OFX adds dealer support once a transfer is substantial; Xoom's PayPal-linked balance makes funding instant for an existing PayPal user.",
      "Xoom prices far more remittance-sized corridors than OFX, whose route list is built around larger, planned transfers rather than everyday sending pairs.",
    ],
  },

  "moneygram-vs-xoom": {
    theDecision: `Both put cash in a recipient's hand within minutes, so this is a genuine like-for-like comparison — rarer on this site than you would think. MoneyGram is an agent network dating to 1940, reaching roughly 200 countries with fees from $1.99 and a 1–3% rate markup. Xoom is PayPal's remittance service, reaching 130 countries with cash pickup, mobile reload and bank deposit, a fee up to $4.99 and a similar 1–3% markup. The decision is usually made by two things: whether a convenient agent is a MoneyGram or a Xoom partner, and whether you already have a PayPal account.`,
    measuredRecord: `Xoom led {{LED:xoom}} of the corridors we price against {{LED:moneygram}} for MoneyGram, which won {{WINRATE:moneygram}} of the contested days it quoted — it effectively never takes the front. The averages invert that, though: MoneyGram's average shortfall is {{SHORTFALL:moneygram}} while Xoom's is {{SHORTFALL:xoom}}. So Xoom takes the lead more often but is further behind when it does not, and MoneyGram is steadier without ever winning. For a regular sender the average matters more than the count, and it favours MoneyGram slightly.`,
    workedExample: {
      heading: "A worked example: $1,000 to Pakistan",
      body: `On $1,000 USD→PKR the gap is {{RECEIVE_DIFF:moneygram:xoom:USD:PKR:1000}}, with {{CHEAPER:moneygram:xoom:USD:PKR:1000}} ahead — {{COST_PCT:moneygram:USD:PKR:1000}} all-in against {{COST_PCT:xoom:USD:PKR:1000}}. Both price cash pickup differently from bank deposit and both charge more for card funding than bank funding, so quote your actual combination rather than assuming this ordering holds. On a corridor where both are within a percent of each other, the collection location is worth more than the rate.`,
    },
    pickA: {
      heading: "Pick MoneyGram for agent coverage and steadier pricing",
      body: `MoneyGram reaches roughly 200 countries against Xoom's 130 and trails the leader by less on average, so for regular sending to a destination both serve it is the marginally better-priced of the two. Fees start at $1.99. Its real argument is the same as any cash network's: if the recipient's nearest reliable counter is a MoneyGram agent, that decides it, because a better rate at an inconvenient location is worth nothing to the person collecting.`,
    },
    pickB: {
      heading: "Pick Xoom if you already use PayPal, or need mobile reload",
      body: `Where MoneyGram's case rests on counters, Xoom's rests on the PayPal account behind it: a sender who already has one can fund straight from the balance with most identity checks on file, so the first transfer is the quick one. It led more of our priced corridors than MoneyGram, carries the higher <a href="https://www.trustpilot.com/review/xoom.com" target="_blank" rel="noopener noreferrer nofollow">Trustpilot rating</a>, supports transfers to $50,000 against MoneyGram's $10,000, and offers mobile reload — topping up a recipient's phone directly — which MoneyGram does not.`,
    },
    secondExample: {
      heading: "A second corridor: $200 to Nigeria",
      body: `Nigeria is another corridor where both networks actually quote at the same amount — Xoom's route list is narrower than MoneyGram's agent network, so overlapping pairs are the exception rather than the rule. On $200 USD→NGN the gap is {{RECEIVE_DIFF:moneygram:xoom:USD:NGN:200}}, with {{CHEAPER:moneygram:xoom:USD:NGN:200}} delivering more. Both providers happen to be quoting above the day's mid-market reference rate for naira, which floors their computed markup at zero — the receive-amount gap above is the reliable number here, not a percentage. Confirm your own corridor is one Xoom actually serves before assuming this pattern holds.`,
    },
    limits: `Agent-level pricing is not something we observe. Both vary fees by corridor, payout method and funding method; cash pickup depends on the specific agent. Confirm the quote, the collection point and the identification required before sending.`,
    verdict: {
      costExplanation: `Xoom took the lead more often across the corridors we price — {{LED:xoom}} against {{LED:moneygram}} for MoneyGram, which won {{WINRATE:moneygram}} of the contested days it quoted and effectively never finishes first — but MoneyGram's average shortfall of {{SHORTFALL:moneygram}} is tighter than Xoom's {{SHORTFALL:xoom}}, so it loses more often but by less each time.`,
      speedExplanation: `Both settle in minutes on their express options, and neither has a meaningful speed edge over the other in the corridors we track. The variable that actually matters is whether a convenient agent or partner location belongs to one network or the other.`,
      coverageExplanation: `MoneyGram reaches roughly 200 countries against Xoom's 130, but Xoom adds mobile reload — topping up a recipient's phone directly — which MoneyGram doesn't offer, and a $50,000 ceiling against MoneyGram's $10,000.`,
      bottomLine: `For a regular sender the average shortfall favours MoneyGram slightly, even though Xoom takes the outright lead more often. In practice this comparison is usually settled by two things a price table can't show: whether the recipient's nearest reliable agent is a MoneyGram or Xoom partner, and whether you already hold a PayPal account that makes Xoom's funding instant.`,
    },
    faqs: [
      {
        q: "Does already having a PayPal account make Xoom cheaper?",
        a: "No — Xoom quotes the same rate either way. What a PayPal login saves is time on a first send: the money can come from a PayPal balance and verification is mostly already done. A first MoneyGram transfer starts without that head start.",
      },
      {
        q: "Which is more consistent, MoneyGram or Xoom?",
        a: "MoneyGram is the steadier of the two — it rarely leads outright but trails the leader by less on average when it doesn't. Xoom takes the outright lead more often but falls further behind on the corridors it loses. Steadier isn't the same as cheaper on any single transfer.",
      },
      {
        q: "Can MoneyGram top up a recipient's phone the way Xoom can?",
        a: "No. Of these two only Xoom offers mobile reload, so if airtime is what the recipient needs, the choice is made before price comes into it.",
      },
      {
        q: "Is MoneyGram's $10,000 limit fixed for every country?",
        a: "It's MoneyGram's general published ceiling; the practical limit can vary by country, verification level and payout method. For a transfer approaching either provider's limit — MoneyGram's $10,000 or Xoom's $50,000 — confirm the current figure for your specific corridor before sending.",
      },
    ],
    keyDifferences: [
      "MoneyGram's fees start lower, from $1.99; Xoom's fee runs up to $4.99 but is funded instantly from an existing PayPal balance.",
      "Xoom offers mobile reload — topping up a recipient's phone directly — which MoneyGram doesn't; MoneyGram's reach is wider at roughly 200 countries against Xoom's 130.",
      "Xoom's $50,000 ceiling is five times MoneyGram's $10,000.",
      "Both settle in minutes on their express options; the deciding factor is usually whose agent or partner is nearest the recipient, not the published speed.",
    ],
  },
  "moneygram-vs-worldremit": {
    theDecision: `Both specialise in cash and mobile-money reach rather than bank-to-bank transfers, so this comparison turns on which network actually covers your corridor and what it charges to get there. MoneyGram is the older, wider agent network — 200 countries since 1940 — while WorldRemit was built specifically for mobile money and airtime in markets MoneyGram's agent model reaches less directly. Fees favour WorldRemit at the low end ($0.99 against MoneyGram's $1.99), but MoneyGram's markup can undercut WorldRemit's on some corridors, so the total matters more than either headline number.`,
    measuredRecord: `WorldRemit led on {{LED:worldremit}} of the corridors we price against {{LED:moneygram}} for MoneyGram. When WorldRemit isn't the best-priced option it trails by {{SHORTFALL:worldremit}} on average, against {{SHORTFALL:moneygram}} for MoneyGram. Both sit behind the digital leaders on cost, consistent with two providers competing on payout reach rather than the lowest possible rate.`,
    workedExample: {
      heading: "A worked example: $1,000 to India",
      body: `On $1,000 USD→INR the gap is {{RECEIVE_DIFF:moneygram:worldremit:USD:INR:1000}}, with {{CHEAPER:moneygram:worldremit:USD:INR:1000}} delivering more — {{COST_PCT:moneygram:USD:INR:1000}} all-in for MoneyGram against {{COST_PCT:worldremit:USD:INR:1000}} for WorldRemit. Both price cash pickup differently from bank deposit and mobile money differently again, so quote your actual payout method rather than assuming this ordering holds for yours.`,
    },
    secondExample: {
      heading: "A second corridor: $1,000 to Mexico",
      body: `Mexico is MoneyGram's original agent-network market; WorldRemit built its reputation on mobile-money corridors further afield, so this is a fairer test of MoneyGram's home turf than the India example. On $1,000 USD→MXN the gap is {{RECEIVE_DIFF:moneygram:worldremit:USD:MXN:1000}}, with {{CHEAPER:moneygram:worldremit:USD:MXN:1000}} ahead at {{COST_PCT:moneygram:USD:MXN:1000}} all-in against {{COST_PCT:worldremit:USD:MXN:1000}} for WorldRemit.`,
    },
    pickA: {
      heading: "Pick MoneyGram for a physical agent counter",
      body: `MoneyGram is the better instrument for reach into a staffed counter — 200 countries against WorldRemit's 130, with cash pickup at supermarkets, bank branches and post offices in places WorldRemit's mobile-money-first model doesn't prioritise. If the recipient's nearest reliable collection point is a MoneyGram agent, that settles it regardless of the rate. It's regulated by <a href="https://www.fincen.gov/msb-registrant-search" target="_blank" rel="noopener noreferrer">FinCEN</a> in the US and the <a href="https://register.fca.org.uk/s/firm?id=001b000000MgGNGAA3" target="_blank" rel="noopener noreferrer">FCA</a> in the UK.`,
    },
    pickB: {
      heading: "Pick WorldRemit for mobile money and airtime",
      body: `WorldRemit is the better instrument when the payout is mobile money or airtime rather than cash or a bank account — M-Pesa, MTN Mobile Money and direct phone top-ups are payout methods MoneyGram doesn't offer at all. It quotes 70 currencies against MoneyGram's 50, and its lower starting fee matters most on smaller, frequent transfers. It's regulated by the <a href="https://register.fca.org.uk/s/firm?id=0010X00004D8FDGQA3" target="_blank" rel="noopener noreferrer">FCA</a> in the UK and FinCEN in the US.`,
    },
    limits: `Agent-level/mobile-money pricing is not something we observe directly. Both providers vary fees by corridor, payout method and funding method. Confirm the quote, the collection method and (for WorldRemit) network compatibility before sending.`,
    verdict: {
      costExplanation: `WorldRemit led {{LED:worldremit}} of the corridors we price against {{LED:moneygram}} for MoneyGram, with average shortfalls of {{SHORTFALL:worldremit}} and {{SHORTFALL:moneygram}} respectively. Neither dominates the way a digital specialist does — both are pricing around a reach-first model, not a lowest-cost one.`,
      speedExplanation: `Both settle in minutes on their express tiers and up to three days on standard delivery — there's no meaningful speed edge between them on the corridors we track. The real timing variable is the payout method: mobile money and cash pickup typically land faster than a bank deposit on either network.`,
      coverageExplanation: `MoneyGram's 200 countries and cash-agent network beat WorldRemit's 130 countries on raw reach; WorldRemit answers with mobile money, cash pickup and airtime top-up spanning 70 currencies against MoneyGram's 50, concentrated in markets where a bank account isn't the norm.`,
      bottomLine: `This page is decided by payout method more than price. A recipient who needs an agent counter is better served by MoneyGram's wider footprint; a recipient who collects through a mobile wallet or needs airtime is better served by WorldRemit, which is built around exactly that.`,
    },
    faqs: [
      {
        q: "Which is cheaper, MoneyGram or WorldRemit?",
        a: "It depends on the corridor — WorldRemit's starting fee is lower ($0.99 against MoneyGram's $1.99), but MoneyGram's markup can be tighter on some routes. Compare the all-in cost for your specific corridor and amount rather than the headline fee.",
      },
      {
        q: "Can WorldRemit deliver to a mobile money wallet MoneyGram doesn't reach?",
        a: "Yes — WorldRemit's mobile money and airtime top-up options cover markets, especially in Sub-Saharan Africa, where MoneyGram's agent network is thinner. If the recipient's payout method is a mobile wallet rather than cash or a bank account, WorldRemit is usually the only one of the two that can deliver it.",
      },
      {
        q: "Is MoneyGram's larger country count a real advantage?",
        a: "For cash pickup specifically, yes — MoneyGram's agent network has had since 1940 to build out physical locations. WorldRemit's narrower list is concentrated in the mobile-money and remittance corridors it was built for, so a wider network doesn't automatically mean better coverage for your specific destination.",
      },
      {
        q: "Do both charge more for card-funded transfers?",
        a: "Yes, funding with a debit or credit card typically costs more than a bank transfer on both, since card processing carries its own fee the provider passes through. Check the funding-method breakdown on your own quote rather than assuming the bank-transfer price applies.",
      },
    ],
    keyDifferences: [
      "MoneyGram's fee starts at $1.99 against WorldRemit's $0.99, but the difference narrows or reverses once the rate markup is counted — compare the all-in cost, not the headline fee.",
      "MoneyGram reaches roughly 200 countries through physical agent counters; WorldRemit reaches 130 countries but adds mobile money and airtime top-up, payout methods MoneyGram doesn't offer at all.",
      "WorldRemit's 70 currencies edge out MoneyGram's 50, concentrated in markets where mobile wallets are the normal way to receive money rather than a bank account or cash.",
      "Both cap transfers at $10,000 — this pair has no meaningful size advantage either way, unlike comparisons involving a broker or a bank.",
    ],
  },

  "hsbc-vs-paypal": {
    theDecision: `These two serve completely different purposes that happen to overlap on "sending money abroad." HSBC is a full-service bank: HSBC UK charges no fee between HSBC accounts and £5 for most other international payments, waived for Premier customers, and every transfer converts at the HSBC Exchange Rate, which includes a currency conversion charge. PayPal is a payments account with an FX feature bolted on: a 5% fee (capped at $4.99) plus a 3-4% markup, every time, regardless of account tier. If you and the recipient both bank with HSBC, the fee disappears but the margin in the rate does not. Either way, it's a question of how expensive convenience is.`,
    measuredRecord: `PayPal led on {{LED:paypal}} of the corridors we price against {{LED:hsbc}} for HSBC. PayPal's average shortfall when it isn't cheapest is {{SHORTFALL:paypal}}; HSBC's is {{SHORTFALL:hsbc}}. Our HSBC quotes reflect standard retail pricing. A Premier customer is spared HSBC's £5 fee, but HSBC applies its exchange rate, conversion charge included, to Premier transfers too.`,
    workedExample: {
      heading: "A worked example: £1,000 to euros",
      body: `On £1,000 GBP→EUR the gap is {{RECEIVE_DIFF:hsbc:paypal:GBP:EUR:1000}}, with {{CHEAPER:hsbc:paypal:GBP:EUR:1000}} delivering more — {{COST_PCT:hsbc:GBP:EUR:1000}} all-in for HSBC against {{COST_PCT:paypal:GBP:EUR:1000}} for PayPal. This is standard-tier HSBC pricing; an HSBC Premier account drops the £5 fee but not the conversion charge in HSBC's rate.`,
    },
    pickA: {
      heading: "Pick HSBC if you're a Premier customer or sending HSBC-to-HSBC",
      body: `HSBC's case depends on your account tier and the recipient's bank. HSBC UK charges no fee for HSBC-to-HSBC payments and waives its £5 international payment fee for Premier customers; every transfer still converts at the HSBC Exchange Rate, which <a href="https://www.hsbc.co.uk/international/money-transfer/" target="_blank" rel="noopener noreferrer nofollow">HSBC says includes a currency conversion charge</a>. Outside those two conditions, standard HSBC pricing is not obviously competitive with a specialist. It's regulated by the <a href="https://register.fca.org.uk" target="_blank" rel="noopener noreferrer">FCA</a>, the PRA and the HKMA, and has been operating since 1865.`,
    },
    pickB: {
      heading: "Pick PayPal only where the payment already lives there",
      body: `PayPal's case is the same as everywhere else it appears on this site: an invoice, a refund, or a counterparty who won't accept anything but a PayPal payment. It reaches 200 countries and needs only an email address, against HSBC's requirement that the recipient hold a bank account. Choosing PayPal as a deliberate remittance route, rather than because the payment already lives there, is the expensive option on this page for most standard-tier senders.`,
    },
    limits: `HSBC's fee depends on account tier and the recipient's bank in a way our quotes cannot fully capture, and PayPal's consumer and business pricing differ. Confirm the rate your own account is offered before relying on either figure.`,
    verdict: {
      costExplanation: `PayPal led {{LED:paypal}} of the corridors we price against {{LED:hsbc}} for HSBC, with average shortfalls of {{SHORTFALL:paypal}} and {{SHORTFALL:hsbc}}. HSBC's result reflects standard retail pricing; Premier customers skip the £5 fee, not the conversion charge in HSBC's rate.`,
      speedExplanation: `HSBC quotes same-day to three business days; PayPal settles instantly to another PayPal balance but takes longer once the money needs to reach a bank account. Neither is reliably faster than the other once the payout method is matched.`,
      coverageExplanation: `HSBC reaches 200 countries and 60 currencies through its own branch network; PayPal reaches 200 countries with just an email address needed from the recipient, though only 25 currencies. Neither has a transfer limit that binds a typical personal transfer.`,
      bottomLine: `Account tier decides more of this page than either company's general pricing does. An HSBC Premier customer, or anyone sending HSBC-to-HSBC, pays no HSBC fee, only the margin in HSBC's rate, and that is the figure to set against PayPal's fee and markup. Everyone else is choosing between a standard-tier bank markup and PayPal's flat combination of fee and markup, and neither is cheap next to a specialist.`,
    },
    faqs: [
      {
        q: "Is HSBC actually free to use?",
        a: "Free of HSBC's fee between two HSBC accounts, for euro payments within the EEA, and for Premier and Private Banking customers; other international payments cost £5. No tier avoids the exchange rate: HSBC says its rate includes a currency conversion charge. The figures on this page are standard retail pricing.",
      },
      {
        q: "What does HSBC Premier change about this comparison?",
        a: "It removes HSBC's £5 international payment fee. It does not change the exchange rate: HSBC applies its rate, which includes a currency conversion charge, to Premier transfers too. Our quotes reflect standard retail pricing since that's what most senders actually pay — check the rate HSBC shows you before assuming either result applies to you.",
      },
      {
        q: "Why would anyone use PayPal instead of a bank for a bank-to-bank transfer?",
        a: "Usually they wouldn't, deliberately — PayPal's case is a payment that's already inside the PayPal ecosystem, like an invoice or a refund, not a planned remittance. For a transfer chosen from scratch, a standard bank markup and PayPal's fee-plus-markup model are both expensive next to a specialist service.",
      },
      {
        q: "Does HSBC charge the same fee everywhere?",
        a: "No — HSBC UK charges nothing between HSBC accounts or for euro payments within the EEA, and £5 for other international payments unless you're a Premier or Private Banking customer. Confirm the fee and the rate for your account and destination in HSBC's own transfer tool before committing.",
      },
    ],
    keyDifferences: [
      "HSBC UK charges no fee between HSBC accounts and £5 for most other international payments, waived for Premier customers; every tier converts at the HSBC Exchange Rate, which includes a currency conversion charge.",
      "PayPal charges a flat combination of fee (5%, capped at $4.99) and markup (3-4%) regardless of account tier or destination bank.",
      "HSBC needs the recipient to hold a bank account; PayPal needs only an email address, which is the practical argument for PayPal's reach.",
      "Neither has a transfer limit that binds a typical personal remittance — this pair is decided by rate and account tier, not by size.",
    ],
  },

  "remitly-vs-xe": {
    theDecision: `These two are built for different transfer shapes. Remitly is a remittance app: cash pickup, mobile money and home delivery alongside bank deposit, priced for smaller, more frequent sends to family. XE is a currency broker: bank deposit only, no transfer fee, and a pricing model that only gets genuinely competitive on larger amounts. A $200 remittance and a $20,000 property payment are different problems, and each provider is built for one of them.`,
    measuredRecord: `Remitly led on {{LED:remitly}} of the corridors we price against {{LED:xe}} for XE. Remitly's average shortfall when it isn't cheapest is {{SHORTFALL:remitly}}, against {{SHORTFALL:xe}} for XE. XE's win rate is measured against a broker's typical use case — larger, less frequent transfers — which our $1,000 sample corridors understate.`,
    workedExample: {
      heading: "A worked example: $1,000 to India",
      body: `On $1,000 USD→INR the gap is {{RECEIVE_DIFF:remitly:xe:USD:INR:1000}}, with {{CHEAPER:remitly:xe:USD:INR:1000}} delivering more — {{COST_PCT:remitly:USD:INR:1000}} all-in for Remitly against {{COST_PCT:xe:USD:INR:1000}} for XE. $1,000 sits below the amount at which XE's no-fee broker pricing typically overtakes a remittance specialist — the meaningful comparison for XE happens at higher amounts than our sample corridors reach.`,
    },
    secondExample: {
      heading: "A second corridor: $1,000 to Mexico",
      body: `The same pattern holds on $1,000 USD→MXN: {{CHEAPER:remitly:xe:USD:MXN:1000}} delivers {{RECEIVE_DIFF:remitly:xe:USD:MXN:1000}} more, at {{COST_PCT:remitly:USD:MXN:1000}} all-in for Remitly against {{COST_PCT:xe:USD:MXN:1000}} for XE. Two data points pointing the same way at this amount is weak evidence for what happens at $20,000 — get a live quote at your actual amount rather than assuming this pattern scales.`,
    },
    pickA: {
      heading: "Pick Remitly for smaller, non-bank-account transfers",
      body: `Remitly is the sharper instrument on typical remittance amounts and for recipients without a bank account — cash pickup, mobile money and home delivery are options XE doesn't offer at all. Its express tier settles in minutes where XE quotes one to four business days. The constraint is Remitly's $300,000 US ceiling against XE's $500,000, though most senders using Remitly are well under either.`,
    },
    pickB: {
      heading: "Pick XE for larger transfers to a bank account",
      body: `XE's no-fee model and 130-currency list — the widest on this site — make it the better fit for a large, planned bank-to-bank transfer: property, tuition, or moving a meaningful sum between your own accounts abroad. It has no upper limit issue at $500,000 and carries FINTRAC alongside the FCA, FinCEN and ASIC in its regulatory set. It doesn't offer cash pickup or mobile money at any amount.`,
    },
    limits: `XE's rate improves with transfer size in a way our $1,000 sample cannot capture, and Remitly's promotional first-transfer rates are excluded. Quotes are collected by currency pair — confirm your corridor, amount and payout method before sending.`,
    verdict: {
      costExplanation: `Remitly led {{LED:remitly}} of the corridors we price against {{LED:xe}} for XE. XE's no-fee, markup-only model is built to reward larger amounts than the $1,000-$1,000 range this comparison prices — at real broker-scale amounts the gap narrows or reverses.`,
      speedExplanation: `Remitly's express tier settles in minutes; XE quotes one to four business days with no express option. For anything time-sensitive, Remitly is the only one of the two built for it.`,
      coverageExplanation: `Remitly's cash pickup, mobile money and home delivery reach recipients without a bank account; XE's bank-deposit-only model is narrower on payout method but wider on currency, quoting 130 against Remitly's 40.`,
      bottomLine: `Transfer size decides this page more than either provider's general reputation does. Remitly is built for the remittance-sized transfer this comparison actually prices; XE is built for an amount well above it, where its no-fee model starts to show its advantage.`,
    },
    faqs: [
      {
        q: "Why does XE look more expensive here if it charges no fee?",
        a: "XE's cost is entirely its rate markup, and that markup is priced to be most competitive on larger transfers than our $1,000 sample corridors test. At amounts XE is actually built for — well into five or six figures — the comparison typically looks different.",
      },
      {
        q: "Can XE do cash pickup like Remitly?",
        a: "No — XE pays out to bank accounts only, at any amount. If the recipient doesn't have a bank account, XE isn't an option regardless of price, and Remitly's cash pickup, mobile money or home delivery are the only routes on this page that work.",
      },
      {
        q: "Is Remitly cheaper for a large one-off transfer?",
        a: "Not necessarily — Remitly's model is built around frequent remittance-sized transfers, and its published $300,000 ceiling is well below what XE will quote. For a genuinely large transfer, get quotes from both rather than assuming Remitly's remittance pricing extends to broker-sized amounts.",
      },
      {
        q: "Does XE offer any express or same-day option?",
        a: "No — XE quotes one to four business days across the board, with no express tier. If the money needs to arrive within minutes, Remitly's express delivery is the only one of the two that can do it.",
      },
    ],
    keyDifferences: [
      "XE charges no transfer fee and recovers cost entirely through its markup, priced to reward larger amounts than Remitly's remittance-sized model targets.",
      "Remitly offers cash pickup, mobile money and home delivery; XE pays to a bank account only, at any transfer size.",
      "Remitly's express tier settles in minutes; XE has no express option and quotes one to four business days across the board.",
      "XE's 130 currencies is the widest on this site, against Remitly's 40 — the practical argument for an unusual destination currency on a bank-deposit transfer.",
    ],
  },

  "wise-vs-taptap-send": {
    theDecision: `Both charge close to nothing and both use close to the mid-market rate, which makes this one of the tighter comparisons on the site rather than a clear-cut winner. Wise's fee depends on the currency, on what it calls the mid-market rate; TapTap Send charges $0 on most corridors with roughly 0.7% built into the rate. The practical difference is reach and payout: Wise is bank deposit only across 80 countries, while TapTap Send adds mobile money across a smaller but more remittance-focused 80-country list, and settles in under three minutes on 95% of transfers.`,
    measuredRecord: `Wise led on {{LED:wise}} of the corridors we price against {{LED:taptap-send}} for TapTap Send. TapTap Send's average shortfall when it isn't cheapest is {{SHORTFALL:taptap-send}}, against {{SHORTFALL:wise}} for Wise — a tight gap consistent with two providers both pricing close to the mid-market rate.`,
    workedExample: {
      heading: "A worked example: $1,000 to India",
      body: `On $1,000 USD→INR the gap is {{RECEIVE_DIFF:wise:taptap-send:USD:INR:1000}}, with {{CHEAPER:wise:taptap-send:USD:INR:1000}} delivering more — {{COST_PCT:wise:USD:INR:1000}} all-in for Wise against {{COST_PCT:taptap-send:USD:INR:1000}} for TapTap Send. A different corridor or amount can invert it, so check your own before assuming this ordering holds.`,
    },
    pickA: {
      heading: "Pick Wise for bank deposits and larger amounts",
      body: `Wise is the better instrument when the destination is a bank account and the amount is large enough that a rate you can independently verify matters — transfers run to $1,000,000 against TapTap Send's $10,000 ceiling. Wise holds balances in 50 currencies and is regulated by the FCA, FinCEN and ASIC.`,
    },
    pickB: {
      heading: "Pick TapTap Send for speed and mobile money",
      body: `TapTap Send's case is speed and payout flexibility on a remittance-sized transfer: under three minutes for 95% of transfers, and mobile money delivery Wise doesn't offer at all. It's built specifically for diaspora remittances to Africa and Asia, which shows up in a narrower but more purpose-fit corridor list than Wise's broader, bank-account-first coverage.`,
    },
    limits: `TapTap Send's fee-free claim applies to most but not all corridors — some carry a small fee — and Wise's fee varies by currency and funding method. Confirm your specific corridor's terms before sending.`,
    verdict: {
      costExplanation: `Wise led {{LED:wise}} of the corridors we price ({{LEADRATE:wise}}) and TapTap Send {{LED:taptap-send}} ({{LEADRATE:taptap-send}}). When not first, Wise averaged {{SHORTFALL:wise}} behind the best payout and TapTap Send {{SHORTFALL:taptap-send}}. TapTap Send serves fewer sending countries, so on many routes only one of the two quotes at all.`,
      speedExplanation: `TapTap Send settles in under three minutes for 95% of transfers, ahead of Wise's instant-to-two-day window. For a genuinely urgent transfer, TapTap Send's speed is the more consistent of the two.`,
      coverageExplanation: `Wise's $1,000,000 ceiling and 50 currencies suit a larger, bank-account transfer; TapTap Send's $10,000 cap and mobile money delivery suit a smaller, faster remittance to a recipient who may not bank.`,
      bottomLine: `This is one of the closer cost matches on the site, so the decision usually comes down to payout method and speed rather than price. TapTap Send wins on speed and mobile money reach; Wise wins on transfer size and the ability to verify the rate against a published mid-market quote.`,
    },
    faqs: [
      {
        q: "Is TapTap Send really free?",
        a: "On most corridors, yes — no transfer fee, with roughly 0.7% built into the exchange rate instead. A small number of corridors carry a separate fee, so check the terms for your specific route rather than assuming every corridor is fee-free.",
      },
      {
        q: "Why is this comparison closer than Wise's other pages?",
        a: "Both providers price close to the mid-market rate — Wise at 0% markup, TapTap Send at roughly 0.7% — which is unusually tight for this site. Most of Wise's other comparisons involve a provider with a wider markup, and this one doesn't.",
      },
      {
        q: "Can Wise deliver to a mobile money wallet like TapTap Send can?",
        a: "No — Wise pays out to bank accounts only. TapTap Send's mobile money delivery is the option here for a recipient without a bank account, particularly on its core Africa and Asia corridors.",
      },
      {
        q: "Which is better for a large, one-off transfer?",
        a: "Wise, on the numbers we track — its $1,000,000 ceiling is a hundred times TapTap Send's $10,000 cap, and TapTap Send is built around remittance-sized amounts rather than large one-off payments.",
      },
    ],
    keyDifferences: [
      "Wise charges a visible fee and converts at the mid-market rate; TapTap Send charges no fee on most corridors and builds its margin into the rate — compare the amount received, not the fee.",
      "TapTap Send settles in under three minutes for 95% of transfers; Wise's window is instant to two days.",
      "TapTap Send offers mobile money delivery Wise doesn't have at all; Wise pays to a bank account only.",
      "Wise's $1,000,000 ceiling is a hundred times TapTap Send's $10,000 cap — this pair has a real size mismatch despite the close pricing.",
    ],
  },

  "moneygram-vs-taptap-send": {
    theDecision: `MoneyGram is a century-old cash-agent network; TapTap Send is a five-year-old app built specifically for diaspora remittances to Africa, South Asia and the Caribbean. The overlap is real — both serve corridors where the recipient may not have a bank account — but the pricing models differ sharply: MoneyGram's fee starts at $1.99 with a 1-3% markup, against TapTap Send's $0 fee on most corridors with roughly 0.7% built into the rate. TapTap Send is usually the sharper price; MoneyGram is usually the wider reach.`,
    measuredRecord: `TapTap Send led on {{LED:taptap-send}} of the corridors we price against {{LED:moneygram}} for MoneyGram, which won {{WINRATE:moneygram}} of the contested days it quoted — it rarely takes the front against a specialist this focused. MoneyGram's average shortfall is {{SHORTFALL:moneygram}}, against {{SHORTFALL:taptap-send}} for TapTap Send.`,
    workedExample: {
      heading: "A worked example: $1,000 to India",
      body: `On $1,000 USD→INR the gap is {{RECEIVE_DIFF:moneygram:taptap-send:USD:INR:1000}}, with {{CHEAPER:moneygram:taptap-send:USD:INR:1000}} delivering more — {{COST_PCT:moneygram:USD:INR:1000}} all-in for MoneyGram against {{COST_PCT:taptap-send:USD:INR:1000}} for TapTap Send. Both price cash pickup and mobile money differently from a bank deposit, so match your recipient's actual payout method to the quote.`,
    },
    pickA: {
      heading: "Pick MoneyGram when its agent is the nearby one",
      body: `MoneyGram's argument is the same as it is against any digital specialist: a physical counter in 200 countries, useful when the recipient's nearest reliable collection point is a MoneyGram location rather than a bank or mobile wallet. Its fees start higher than TapTap Send's, but the trade is a much larger cash footprint.`,
    },
    pickB: {
      heading: "Pick TapTap Send for price and speed on its core corridors",
      body: `TapTap Send is built specifically for the corridors it serves — Africa, South Asia and the Caribbean diaspora routes — and prices them sharper than a general-purpose cash network. Under three minutes for 95% of transfers, close to $0 fee on most routes, and mobile money delivery alongside bank deposit. The constraint is a narrower country list than MoneyGram's, so confirm TapTap Send actually serves your destination first.`,
    },
    limits: `Agent-level pricing is not something we observe. TapTap Send's fee-free claim doesn't apply to every corridor. Confirm the quote, payout method and TapTap Send's coverage of your destination before sending.`,
    verdict: {
      costExplanation: `TapTap Send led {{LED:taptap-send}} of the corridors we price against {{LED:moneygram}} for MoneyGram, which won {{WINRATE:moneygram}} of the contested days it quoted against a specialist priced close to the mid-market rate. Average shortfalls of {{SHORTFALL:taptap-send}} and {{SHORTFALL:moneygram}} confirm the gap isn't close.`,
      speedExplanation: `TapTap Send settles in under three minutes for 95% of transfers; MoneyGram's express option is comparable on some corridors but not guaranteed across its wider, less digitally-optimised network.`,
      coverageExplanation: `MoneyGram's 200 countries and century-old agent network beat TapTap Send's narrower, diaspora-focused corridor list on raw reach. TapTap Send answers with mobile money delivery and pricing built specifically for the routes it does serve.`,
      bottomLine: `TapTap Send is the sharper price on the corridors it actually covers; MoneyGram is the fallback when the destination is somewhere TapTap Send's narrower network doesn't reach. Check TapTap Send's coverage for your specific corridor before assuming it's an option at all.`,
    },
    faqs: [
      {
        q: "Does TapTap Send serve every corridor MoneyGram does?",
        a: "No — TapTap Send is built around specific diaspora corridors (Africa, South Asia, the Caribbean) rather than MoneyGram's near-global 200-country reach. Check TapTap Send's coverage list for your specific destination before assuming it's an option.",
      },
      {
        q: "Why is TapTap Send usually cheaper than MoneyGram?",
        a: "TapTap Send prices close to the mid-market rate (a {{AVG_MARKUP_PCT:taptap-send}} median markup in our data, $0 fee on most corridors) as its core proposition, while MoneyGram's pricing reflects the cost of maintaining a much larger physical agent network. The trade is reach for price.",
      },
      {
        q: "Can MoneyGram deliver to a mobile money wallet?",
        a: "Yes, on corridors where it offers mobile wallet delivery, though its core strength is cash pickup rather than mobile money specifically. TapTap Send is built around mobile money as a primary payout method on its core corridors, which is a difference in emphasis rather than a hard capability gap.",
      },
      {
        q: "Is MoneyGram slower than TapTap Send?",
        a: "Not necessarily — MoneyGram offers express options on many corridors that are comparable to TapTap Send's under-three-minutes standard. The more reliable general pattern is that TapTap Send's speed is consistent across its corridor list, while MoneyGram's varies more by route.",
      },
    ],
    keyDifferences: [
      "TapTap Send's median markup in our data is {{AVG_MARKUP_PCT:taptap-send}}, with $0 fee on most corridors; MoneyGram's fee starts at $1.99, at a {{AVG_MARKUP_PCT:moneygram}} median markup.",
      "MoneyGram reaches roughly 200 countries through its agent network; TapTap Send's list is narrower, concentrated in the diaspora corridors it was built for.",
      "TapTap Send settles in under three minutes for 95% of transfers; MoneyGram's speed varies more by corridor.",
      "Both offer cash pickup and mobile money, but TapTap Send is built around mobile money as a primary method where MoneyGram treats it as one option among several.",
    ],
  },

  "wise-vs-xe": {
    theDecision: `Both are transparent, fee-based services with no cash pickup — the real question is transfer size and speed rather than trust or transparency. Wise adds a currency-dependent fee to the mid-market rate it says it uses, and settles instant to two days. XE charges no fee at all, recovers cost through a 0.5-1.5% markup, and settles in one to four business days, with pricing built to reward larger amounts. For a typical remittance-sized transfer, Wise's speed and flat 0% markup usually win; for a large planned transfer, XE's no-fee model closes the gap.`,
    measuredRecord: `Wise led on {{LED:wise}} of the corridors we price against {{LED:xe}} for XE. Wise's average shortfall when it isn't cheapest is {{SHORTFALL:wise}}, against {{SHORTFALL:xe}} for XE — consistent with Wise's 0% markup outperforming XE's markup-only model at the transfer sizes we price.`,
    workedExample: {
      heading: "A worked example: $1,000 to India",
      body: `On $1,000 USD→INR the gap is {{RECEIVE_DIFF:wise:xe:USD:INR:1000}}, with {{CHEAPER:wise:xe:USD:INR:1000}} delivering more — {{COST_PCT:wise:USD:INR:1000}} all-in for Wise against {{COST_PCT:xe:USD:INR:1000}} for XE. XE's rate improves with transfer size in a way this $1,000 example doesn't show; the two are closer, or invert, well above this amount.`,
    },
    pickA: {
      heading: "Pick Wise for speed and remittance-sized transfers",
      body: `Wise is the better instrument for a transfer you want to move quickly and verify against a published mid-market rate — instant to two days, against XE's one to four business days. Its 0% markup makes the fee the entire visible cost, which is easier to check than a broker's rate spread on a smaller amount.`,
    },
    pickB: {
      heading: "Pick XE for large transfers and the widest currency list",
      body: `XE's no-fee model and 130-currency list — the widest on this site — suit a large, planned bank-to-bank transfer, especially to a less common currency. It caps at $500,000, has no upper-limit issue for almost any personal transfer, and adds FINTRAC alongside the FCA, FinCEN and ASIC in its regulatory set.`,
    },
    limits: `XE's rate improves with transfer size in a way a fixed $1,000 comparison cannot capture. Quotes are collected by currency pair — confirm your own amount band and account eligibility before sending.`,
    verdict: {
      costExplanation: `Wise led {{LED:wise}} of the corridors we price against {{LED:xe}} for XE, with average shortfalls of {{SHORTFALL:wise}} and {{SHORTFALL:xe}}. Wise's 0% markup is a structural advantage at remittance-sized amounts; XE's no-fee, markup-only model is built to close that gap as the transfer size grows.`,
      speedExplanation: `Wise settles instant to two days; XE quotes one to four business days with no express option. For anything time-sensitive, Wise is the more consistent of the two.`,
      coverageExplanation: `XE's 130 currencies is the widest list on this site, against Wise's 50; Wise counters with a $1,000,000 ceiling against XE's $500,000. Neither offers cash pickup or mobile money — both pay to a bank account only.`,
      bottomLine: `At the transfer sizes we price, Wise's 0% markup wins clearly. The comparison narrows, and can invert, at the larger amounts XE's no-fee broker model is actually built for — get a live quote at your real amount rather than reading this page as settled at every size.`,
    },
    faqs: [
      {
        q: "At what amount does XE start beating Wise?",
        a: "There's no fixed threshold we can state precisely — XE's rate improves with transfer size in a way our $1,000 sample corridors don't capture, generally becoming genuinely competitive well into five figures. Get live quotes from both at your actual amount rather than assuming this page's ordering holds.",
      },
      {
        q: "Does XE ever offer express delivery?",
        a: "No — XE quotes one to four business days across the board with no express tier. If speed matters, Wise's instant-to-two-day window is the more reliable option of the two.",
      },
      {
        q: "Which has the wider currency coverage?",
        a: "XE, by a wide margin — 130 currencies against Wise's 50. For a transfer to a less common currency, XE's list is the more likely one to actually support it.",
      },
      {
        q: "Can either of these do cash pickup?",
        a: "No — both pay out to a bank account only, at any transfer size. If the recipient needs cash or a mobile wallet, neither Wise nor XE is the right page; look at a remittance specialist instead.",
      },
    ],
    keyDifferences: [
      "Wise: a fee set per currency over its stated mid-market rate. XE: no fee at all but a 0.5-1.5% markup, priced to reward larger transfers.",
      "Wise settles instant to two days; XE has no express option and quotes one to four business days.",
      "XE's 130 currencies is the widest list on this site, against Wise's 50.",
      "Wise's $1,000,000 ceiling exceeds XE's $500,000, though neither binds a typical personal transfer.",
    ],
  },

  "remitly-vs-taptap-send": {
    theDecision: `Both are digital-first remittance specialists built around cash pickup and mobile money rather than pure bank-to-bank transfers, which makes this one of the more direct like-for-like comparisons on the site. Remitly is the larger, more general service — 100 countries, 40 currencies, founded 2011. TapTap Send is narrower but sharper on the specific diaspora corridors it serves — Africa, South Asia and the Caribbean — with a fee-free model on most routes against Remitly's $0-$3.99 fee.`,
    measuredRecord: `TapTap Send led on {{LED:taptap-send}} of the corridors we price against {{LED:remitly}} for Remitly. TapTap Send's average shortfall when it isn't cheapest is {{SHORTFALL:taptap-send}}, against {{SHORTFALL:remitly}} for Remitly — TapTap Send's close-to-mid-market pricing model tends to win where it competes.`,
    workedExample: {
      heading: "A worked example: $1,000 to India",
      body: `On $1,000 USD→INR the gap is {{RECEIVE_DIFF:remitly:taptap-send:USD:INR:1000}}, with {{CHEAPER:remitly:taptap-send:USD:INR:1000}} delivering more — {{COST_PCT:remitly:USD:INR:1000}} all-in for Remitly against {{COST_PCT:taptap-send:USD:INR:1000}} for TapTap Send. Check TapTap Send's coverage for your specific corridor first — its list is narrower than Remitly's, so the price advantage only matters where it actually serves the route.`,
    },
    pairNote: {
      heading: "How TapTap Send and Remitly protect money they hold in the UK",
      body: "<p>In the UK neither company is a bank. Taptap Send UK Limited is authorised by the FCA under the Electronic Money Regulations 2011 (firm reference number 900842), according to <a href=\"https://www.taptapsend.com/licenses\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">TapTap Send's licence page</a>, and Remitly U.K., Ltd is authorised as an electronic money institution (FCA register no. 1047222), according to <a href=\"https://www.remitly.com/gb/en\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">Remitly's UK site</a>. Both say the FSCS does not cover your money and that they safeguard it instead. The <a href=\"https://www.fca.org.uk/consumers/using-payment-service-providers\" target=\"_blank\" rel=\"noopener noreferrer\">FCA</a> says such firms must either put customer money in a separate safeguarding account with a bank or protect it with an insurance policy or similar guarantee, and the two companies describe different routes. <a href=\"https://help.taptapsend.com/en/getting-started/is-it-safe-to-send-money-with-taptap-send\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">TapTap Send says</a> it keeps your money in a safe bank account while the transfer is processed, that the money can only be used to pay your recipient, and that in practice it pays the recipient before debiting your card in nearly all cases. <a href=\"https://www.remitly.com/gb/en/home/agreement\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">Remitly's UK agreement</a> says it holds a banking instrument from JPMorgan Chase Bank N.A., acting through its London branch, so that your money is returned if Remitly becomes insolvent.</p><p>They also explain their pricing in different terms. <a href=\"https://www.remitly.com/us/en/home/agreement\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">Remitly's US agreement</a> says it and its payout partners may make money from the gap between the rate at which they buy currency and the rate you are given. <a href=\"https://help.taptapsend.com/en/fees-and-pricing/how-do-exchange-rates-work-on-taptap-send\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">TapTap Send says</a> its rates vary by destination with the local currency market, available liquidity and its local banking partners, and that it deducts nothing after you confirm, although a local provider may take a handling or cash-out fee.</p>",
    },
    pickA: {
      heading: "Pick Remitly for broader coverage and larger amounts",
      body: `Remitly is the better instrument when the destination is outside TapTap Send's core corridor list, or the amount is large — Remitly's $300,000 US ceiling dwarfs TapTap Send's $10,000.`,
    },
    pickB: {
      heading: "Pick TapTap Send where it serves the corridor",
      body: `TapTap Send is the sharper price on the specific routes it was built for — under three minutes for 95% of transfers, close to $0 fee on most corridors. If your corridor is one it actually serves, it typically beats Remitly's pricing; if it isn't, Remitly's broader network is the fallback.`,
    },
    limits: `TapTap Send's fee-free claim doesn't apply to every corridor, and Remitly's promotional first-transfer rates are excluded. Confirm coverage and payout method before sending.`,
    verdict: {
      costExplanation: `TapTap Send led {{LED:taptap-send}} of the corridors we price against {{LED:remitly}} for Remitly, with average shortfalls of {{SHORTFALL:taptap-send}} and {{SHORTFALL:remitly}}. TapTap Send's close-to-mid-market pricing model tends to win on the corridors both serve.`,
      speedExplanation: `TapTap Send settles in under three minutes for 95% of transfers; Remitly's express tier is comparable on many corridors but not guaranteed as consistently across its wider network.`,
      coverageExplanation: `Remitly's 100 countries and $300,000 ceiling beat TapTap Send's narrower, diaspora-focused list and $10,000 cap. TapTap Send answers with sharper pricing on the specific corridors it does serve.`,
      bottomLine: `Where TapTap Send serves the corridor, it's usually the better price. Where it doesn't, or the amount is larger than its $10,000 ceiling, Remitly's broader network and higher limit are the practical fallback.`,
    },
    faqs: [
      {
        q: "Does TapTap Send serve every corridor Remitly does?",
        a: "No — Remitly's 100-country list is broader than TapTap Send's, which is concentrated in specific diaspora corridors to Africa, South Asia and the Caribbean. Check TapTap Send's coverage for your destination before assuming it's available.",
      },
      {
        q: "Is TapTap Send always cheaper than Remitly?",
        a: "Not always, but it wins more often on the corridors both serve, consistent with its close-to-mid-market pricing model. Compare both for your specific corridor and amount rather than assuming the general pattern holds.",
      },
      {
        q: "Which is better for a large family transfer, like a wedding or tuition payment?",
        a: "Remitly, given TapTap Send's $10,000 ceiling — Remitly's $300,000 US limit is far higher.",
      },
      {
        q: "Do both offer mobile money delivery?",
        a: "Yes, both support mobile money on the corridors where it's the normal way to receive funds, alongside cash pickup and bank deposit. Availability varies by specific destination country and network on both providers.",
      },
      {
        q: "What does a TapTap Send cash pickup recipient need to bring?",
        a: "<a href=\"https://help.taptapsend.com/en/recipient-help/why-didnt-my-recipient-receive-a-redemption-code\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">TapTap Send says</a> the recipient needs the redemption code it sends by SMS or WhatsApp, a valid government-issued photo ID and the sender's name. If the message never arrives, the sender can open the transfer in the app's history and share the code from the delivery confirmation screen.",
      },
      {
        q: "Is TapTap Send licensed to send money from the US?",
        a: "Yes. TapTap Send Payments Co. (NMLS ID 2108069) is licensed as a money transmitter by the New York Department of Financial Services, and <a href=\"https://www.taptapsend.com/licenses\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">its licence page</a> lists each state licence with the regulator to contact. <a href=\"https://help.taptapsend.com/en/legal-and-rights/what-are-my-rights-when-sending-money-from-the-united-states\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">Its help centre</a> says US senders can cancel within 30 minutes of sending, as long as the funds have not already reached the recipient's account or been picked up.",
      },
    ],
    keyDifferences: [
      "TapTap Send's median markup in our data is {{AVG_MARKUP_PCT:taptap-send}}; Remitly charges $0-$3.99 with a median markup of {{AVG_MARKUP_PCT:remitly}}.",
      "Remitly's 100-country reach and $300,000 ceiling beat TapTap Send's narrower, diaspora-focused list and $10,000 cap.",
      "Both pay out to bank accounts, mobile money and cash pickup, depending on the destination; TapTap Send's cash pickup is collected at a partner with a redemption code and photo ID.",
      "TapTap Send settles in under three minutes for 95% of transfers, matching or beating Remitly's express tier on the corridors it serves.",
    ],
  },
  "wise-vs-revolut": {
    // Rewritten 2026-10-18 from the providers' own pages: the old copy's
    // "Revolut adds a 0.5-1% markup on weekends" (it is a plan-dependent fee),
    // "£1,000 free, then 0.5%" (1% on Standard), "interbank rate" (Revolut sets
    // its own rate) and "Wise from 0.41%" (now from 0.24%) were all wrong.
    theDecision: `Wise <a href="https://wise.com/gb/pricing/" target="_blank" rel="noopener noreferrer nofollow">says it uses only the mid-market rate</a> and charges a sending fee that varies by currency, from 0.24%; a transfer set up while currency markets are closed, from 5pm Friday New York time, <a href="https://wise.com/help/articles/2448203/whats-a-guaranteed-rate" target="_blank" rel="noopener noreferrer nofollow">gets Friday's last rate</a>. Revolut <a href="https://www.revolut.com/en-GB/legal/standard-fees/" target="_blank" rel="noopener noreferrer nofollow">sets its own exchange rate</a> and <a href="https://help.revolut.com/en-GB/help/wealth/exchanging-money/how-much-does-it-cost-to-make-an-exchange/will-i-be-charged-for-exchanging-foreign-currencies/" target="_blank" rel="noopener noreferrer nofollow">says</a> Standard customers pay no extra exchange fee on weekdays for the first £1,000 a month, then 1%. From 17:00 Friday to 18:00 Sunday Eastern Time its exchange fee is 1% on Standard and 0.5% on Plus, and nothing on Premium, Metal or Ultra. International payments other than euros within SEPA also carry a transfer fee, shown in the app. On Standard and Plus, the day you convert changes the price.`,
    measuredRecord: `Wise led on {{LED:wise}} of the corridors we price against {{LED:revolut}} for Revolut. Revolut's average shortfall when it isn't cheapest is {{SHORTFALL:revolut}}, against {{SHORTFALL:wise}} for Wise.`,
    workedExample: {
      heading: "A worked example: $1,000 to India",
      body: `On $1,000 USD→INR the gap is {{RECEIVE_DIFF:wise:revolut:USD:INR:1000}}, with {{CHEAPER:wise:revolut:USD:INR:1000}} delivering more — {{COST_PCT:wise:USD:INR:1000}} all-in for Wise against {{COST_PCT:revolut:USD:INR:1000}} for Revolut. This is a weekday snapshot: Revolut's weekend exchange fee on its Standard and Plus plans means the same conversion on a Saturday can cost more than shown here.`,
    },
    pickA: {
      heading: "Pick Wise when you can't choose the day you send",
      body: `Wise publishes no weekend fee on its UK pricing page, and a transfer set up over the weekend gets Friday's last rate, so the price does not depend on the day. It offers account details to receive in 22 currencies and is regulated by the <a href="https://register.fca.org.uk/s/firm?id=001b000001EjC6SAAV" target="_blank" rel="noopener noreferrer">FCA</a>, <a href="https://www.fincen.gov/msb-registrant-search" target="_blank" rel="noopener noreferrer">FinCEN</a> and ASIC.`,
    },
    pickB: {
      heading: "Pick Revolut for weekday conversions within your plan's allowance",
      body: `On a weekday and within the monthly allowance (£1,000 on Standard, £3,000 on Plus), Revolut says it adds no extra exchange fee. International payments outside euros within SEPA carry a separate transfer fee shown in the app, and the weekend exchange fee applies on Standard and Plus.`,
    },
    limits: `Revolut's allowance and weekend exchange fee depend on your plan. Quotes are collected at a point in time, so a conversion on a different day or above the allowance can price differently from the snapshot here.`,
    verdict: {
      costExplanation: `Wise led {{LED:wise}} of the corridors we price against {{LED:revolut}} for Revolut, with average shortfalls of {{SHORTFALL:wise}} and {{SHORTFALL:revolut}}.`,
      speedExplanation: `We don't time either provider's transfers. Both show their own delivery estimate before you confirm, and that estimate is the one to compare.`,
      coverageExplanation: `Wise offers account details to receive in 22 currencies; Revolut lists local details for UK customers in GBP, USD and PLN, with other currencies arriving through its SWIFT details.`,
      bottomLine: `Plan and timing are the real variables on this page. On Revolut's Standard and Plus plans, a weekend conversion or one above the monthly allowance adds a Revolut fee; Wise's UK pricing has no weekend fee, though a weekend transfer gets Friday's rate.`,
    },
    pairNote: {
      heading: "Wise and Revolut: bank deposit or safeguarded e-money?",
      body: `The two are now different kinds of firm in the UK. Revolut <a href="https://www.revolut.com/en-GB/blog/post/is-revolut-a-fully-licensed-bank-in-the-uk/" target="_blank" rel="noopener noreferrer nofollow">says</a> Revolut Bank UK Ltd has been a fully licensed bank since March 2026, authorised by the Prudential Regulation Authority and regulated by the PRA and FCA, and the <a href="https://register.fca.org.uk/s/firm?id=0014G000030ehU6QAI" target="_blank" rel="noopener noreferrer">FCA register</a> lists it as able to hold customer deposits. Eligible balances there are covered by the Financial Services Compensation Scheme, <a href="https://www.fscs.org.uk/check/check-your-money-is-protected/" target="_blank" rel="noopener noreferrer">up to £120,000 per person per firm</a>. Revolut is moving customers across in stages: accounts not yet moved stay e-money accounts with Revolut Ltd, safeguarded rather than FSCS-protected, and the entity name under Account details in the app shows which one holds yours. Wise Payments Ltd is an <a href="https://register.fca.org.uk/s/firm?id=001b000001EjC6SAAV" target="_blank" rel="noopener noreferrer">authorised e-money institution</a>, not a bank. Wise <a href="https://wise.com/help/articles/4IusAofIppsIGPcs7sEIXI/how-our-uk-entity-wise-payments-ltd-safeguards-customer-funds" target="_blank" rel="noopener noreferrer nofollow">says</a> its e-money and payment services are not covered by the FSCS, and that it safeguards customer money as a mix of cash in banks, government bonds and a guarantee from authorised insurers. If a safeguarding firm fails, the <a href="https://www.fca.org.uk/consumers/using-payment-service-providers" target="_blank" rel="noopener noreferrer">FCA says</a> you should get most of your money back, though it may take time and may not be the full amount; <a href="https://www.fca.org.uk/news/press-releases/payment-safeguarding-rules-changes" target="_blank" rel="noopener noreferrer">rules in force since 7 May 2026</a> add daily safeguarding checks and annual audits.`,
    },
    faqs: [
      {
        q: "When does Revolut's weekend exchange fee apply?",
        a: "Revolut says it may charge a fee on exchanges made from 17:00 Friday to 18:00 Sunday Eastern Time: 1% on its Standard plan, 0.5% on Plus, and nothing on Premium, Metal or Ultra. If the transfer can wait and you are on Standard or Plus, converting on a weekday avoids it.",
      },
      {
        q: "What happens after I use Revolut's monthly exchange allowance?",
        a: "Revolut's fee page sets the allowance at £1,000 a month on Standard, with a 1% fair usage fee on exchanges above it, and £3,000 on Plus, with 0.5% above it. International payments are charged separately: Revolut added fixed fees on 14 October 2026 and shows the fee in the app before you send.",
      },
      {
        q: "Is Wise ever cheaper than Revolut on a weekday?",
        a: "It can be. Wise charges a sending fee and uses the mid-market rate; Revolut sets its own rate and adds a transfer fee on international payments, so the leader varies by corridor and amount. The live table on this page compares the amount each delivers today.",
      },
      {
        q: "Does the recipient need a Revolut account?",
        a: "No. Revolut can pay out to bank accounts, and Revolut's fees for international payments are shown in the app before you send. A transfer to another Revolut user stays inside Revolut, so check the app for whether a fee applies to your route.",
      },
    ],
    keyDifferences: [
      "Wise says it uses the mid-market rate every day; Revolut sets its own rate and adds a weekend exchange fee on its Standard (1%) and Plus (0.5%) plans.",
      "Revolut's Standard plan has a £1,000 monthly exchange allowance, then a 1% fee; Wise charges a sending fee that varies by currency.",
      "Revolut Bank UK is a licensed bank with FSCS-protected deposits for migrated customers; Wise is an e-money institution whose customer money is safeguarded, not FSCS-protected.",
      "Wise offers receiving account details in 22 currencies; Revolut lists local UK-customer details in GBP, USD and PLN.",
    ],
  },


  "paypal-vs-moneygram": {
    theDecision: `PayPal is a payments account with an FX feature; MoneyGram is a cash-agent network with digital and card funding options. The pricing models differ in structure: PayPal charges a percentage fee (5%, capped at $4.99) plus a 3-4% markup, while MoneyGram charges a flat fee from $1.99 plus a 1-3% markup. MoneyGram's model tends to be cheaper on smaller amounts where PayPal's percentage fee bites hardest; the gap narrows as the amount grows toward PayPal's $4.99 cap.`,
    measuredRecord: `MoneyGram led on {{LED:moneygram}} of the corridors we price against {{LED:paypal}} for PayPal. PayPal's average shortfall when it isn't cheapest is {{SHORTFALL:paypal}} — the widest we record for any provider — against {{SHORTFALL:moneygram}} for MoneyGram.`,
    workedExample: {
      heading: "A worked example: £1,000 to euros",
      body: `On £1,000 GBP→EUR the gap is {{RECEIVE_DIFF:paypal:moneygram:GBP:EUR:1000}}, with {{CHEAPER:paypal:moneygram:GBP:EUR:1000}} delivering more — {{COST_PCT:paypal:GBP:EUR:1000}} all-in for PayPal against {{COST_PCT:moneygram:GBP:EUR:1000}} for MoneyGram. Notice the two components separately: PayPal's percentage fee shrinks in relative terms as the amount grows, capped at $4.99, but the uncapped 3-4% markup doesn't shrink with it — MoneyGram's narrower markup is the more meaningful lever on a larger send.`,
    },
    pickA: {
      heading: "Pick MoneyGram for cash pickup and typically lower cost",
      body: `MoneyGram is the better instrument for most standalone remittances — cash pickup across roughly 200 countries, a narrower markup than PayPal's, and no requirement that the recipient hold any particular account. It's regulated by <a href="https://www.fincen.gov/msb-registrant-search" target="_blank" rel="noopener noreferrer">FinCEN</a> in the US and the <a href="https://register.fca.org.uk/s/firm?id=001b000000MgGNGAA3" target="_blank" rel="noopener noreferrer">FCA</a> in the UK.`,
    },
    pickB: {
      heading: "Pick PayPal only where the payment already lives there",
      body: `PayPal's case is the same as everywhere else on this site: an invoice, a refund, or a counterparty who won't accept anything else. Choosing it as a deliberate remittance route over MoneyGram is the more expensive option on the corridors we measure.`,
    },
    limits: `MoneyGram's agent-level pricing varies by payout method and location; PayPal's consumer and business pricing differ. Confirm the quote and collection method before sending.`,
    verdict: {
      costExplanation: `MoneyGram led {{LED:moneygram}} of the corridors we price against {{LED:paypal}} for PayPal, with PayPal's average shortfall of {{SHORTFALL:paypal}} the widest we record for any provider on the site.`,
      speedExplanation: `PayPal settles instantly to another PayPal balance; MoneyGram's express options settle in minutes at a staffed counter. Both are fast once the payout method is matched — the more meaningful difference is what happens after: a PayPal balance versus cash in hand.`,
      coverageExplanation: `MoneyGram's roughly 200 countries and cash-pickup network beat PayPal's need for the recipient to hold or create a PayPal account. PayPal answers with instant balance-to-balance transfers where both sides already use it.`,
      bottomLine: `For a standalone remittance, MoneyGram is both cheaper and more flexible on payout method. PayPal earns its place only when the payment is already moving through PayPal for reasons unrelated to price.`,
    },
    faqs: [
      {
        q: "Is MoneyGram always cheaper than PayPal?",
        a: "Not on every corridor, but it leads clearly on the ones we price. PayPal's combined fee-and-markup model tends to cost more, especially on smaller transfers where its percentage fee is proportionally larger.",
      },
      {
        q: "Can PayPal do cash pickup like MoneyGram?",
        a: "No — PayPal delivers to a PayPal balance or a linked bank account only. If the recipient needs cash, MoneyGram's agent network is the option on this page, not PayPal.",
      },
      {
        q: "Why would anyone choose PayPal for a remittance?",
        a: "Usually only because the payment is already inside the PayPal ecosystem — an invoice, a refund, or a marketplace payout. For a transfer chosen from scratch, MoneyGram is the cheaper route on the corridors we measure.",
      },
      {
        q: "Does MoneyGram charge more for card funding?",
        a: "Yes, funding with a debit or credit card typically costs more than funding from a bank account, since card processing carries its own fee. Check the funding-method breakdown on your specific quote.",
      },
    ],
    keyDifferences: [
      "PayPal charges a percentage fee (5%, capped at $4.99) plus a 3-4% markup; MoneyGram charges a flat fee from $1.99 plus a narrower 1-3% markup.",
      "MoneyGram offers cash pickup across roughly 200 countries; PayPal delivers to a PayPal balance or linked bank account only.",
      "PayPal needs only an email address from the recipient; MoneyGram needs a collection point or bank account depending on payout method.",
      "PayPal's average shortfall when it isn't cheapest is the widest of any provider tracked on this site.",
    ],
  },

  "chase-vs-hsbc": {
    theDecision: `Chase and HSBC don't overlap on any of the standard corridors we price side by side — Chase's quotes are concentrated in USD-denominated outbound transfers, HSBC's in GBP-denominated ones, so the two banks are rarely priced on the exact same currency pair and amount in our data. That's a genuine finding about how these two banks serve different sending markets, not a gap in our coverage. What's comparable is the model: both are full-service banks with wire-transfer pricing built around branch relationships rather than app-first cost competition, and both are meaningfully more expensive than a specialist on a like-for-like transfer.`,
    measuredRecord: `Because Chase and HSBC don't share a priced corridor in our sample set, a head-to-head win/loss count isn't available for this pair the way it is for others on this site. Compared separately against the market: Chase's average shortfall against the corridor leader is {{SHORTFALL:chase}}; HSBC's is {{SHORTFALL:hsbc}}. Both trail specialists by a wide margin, consistent with bank wire pricing generally.`,
    workedExample: {
      heading: "Why there's no worked example for this pair",
      body: `Chase quotes the USD-outbound corridors we track (USD→INR, USD→MXN); HSBC's quotes here are on GBP-outbound corridors (GBP→EUR, GBP→PKR). The two never land on the same currency pair and amount in our sample set, so we can't show a real side-by-side figure the way we can for pairs that do overlap. If you're choosing between an HSBC and a Chase wire for the same transfer, get a live quote from each for your actual sending currency — this page's usefulness is in the model comparison below, not a number.`,
    },
    pickA: {
      heading: "Pick Chase if you already bank there and send in USD",
      body: `Chase's case is convenience for an existing customer sending USD: the wire starts in Chase Online or the app, with no new account to open. It supports transfers to $250,000 and settles in 1-5 business days. Chase Private Client Checking waives Chase's wire fee, though not the spread in Chase's exchange rate. The all-in cost is still higher than a specialist's on the same corridor, so this is a relationship-convenience choice, not a cost-competitive one.`,
    },
    pickB: {
      heading: "Pick HSBC if you're a Premier customer or sending GBP",
      body: `HSBC's case depends on account tier. HSBC UK charges no fee for HSBC-to-HSBC payments, euro payments within the EEA or Global Money Account payments, and £5 for other international payments, waived for Premier and Private Banking customers. Every tier converts at the HSBC Exchange Rate, which <a href="https://www.hsbc.co.uk/international/money-transfer/" target="_blank" rel="noopener noreferrer nofollow">HSBC says includes a currency conversion charge</a>: Premier removes the fee, not the markup. It's regulated by the <a href="https://register.fca.org.uk" target="_blank" rel="noopener noreferrer">FCA</a>, the PRA and the HKMA.`,
    },
    limits: `Chase and HSBC don't share a priced corridor in our sample, so figures for each are shown separately rather than head-to-head. Confirm your own account tier's actual rate with each bank directly.`,
    verdict: {
      costExplanation: `No shared corridor exists in our sample to compare these two directly. Chase's average shortfall against the leader is {{SHORTFALL:chase}}; HSBC's is {{SHORTFALL:hsbc}} — both a bank-wire premium over a specialist, measured separately rather than against each other.`,
      speedExplanation: `Chase settles in 1-5 business days; HSBC in same-day to 3 business days. Neither offers an express, minutes-level option the way a digital remittance specialist does.`,
      coverageExplanation: `Both reach around 200 countries through correspondent banking relationships. Chase supports 100 currencies against HSBC's 60; HSBC UK lets you send up to £50,000 online against Chase's $250,000 cap.`,
      bottomLine: `This page exists to compare two bank-wire models rather than to declare a winner — the two rarely serve the same sending currency in our data. If you're an existing customer of either, the relationship convenience may outweigh the cost; if you're choosing from scratch, both trail a digital specialist by a wide margin on the corridors we measure.`,
    },
    faqs: [
      {
        q: "Why isn't there a direct price comparison between Chase and HSBC?",
        a: "Because they don't share a priced corridor in our sample — Chase's quotes are USD-outbound, HSBC's are GBP-outbound, and the two don't land on the same currency pair and amount. This is a real finding about how the two banks serve different markets, not missing data.",
      },
      {
        q: "Is a bank wire ever cheaper than a specialist app?",
        a: "Rarely, on the corridors we measure — both Chase and HSBC trail digital specialists by a wide margin on standard retail pricing. A top account tier (HSBC Premier, Chase Private Client) removes the bank's transfer fee, but not the margin in its exchange rate.",
      },
      {
        q: "Which bank has the higher transfer limit?",
        a: "HSBC UK lets you send up to £50,000 online and £10,000 by phone (Premier customers have a higher phone limit); Chase caps at $250,000. For a transfer near either figure, confirm the current policy with the bank directly, since large-transfer handling often involves additional verification.",
      },
      {
        q: "Should I switch banks just to get a better transfer rate?",
        a: "Usually not — a specialist provider (Wise, Remitly, or a broker like OFX depending on the amount) will typically beat either bank's standard rate without requiring you to open a new account at all.",
      },
      {
        q: "Does HSBC Premier make a difference for international transfers?",
        a: "It removes the £5 fee HSBC UK charges standard customers on a payment to another bank outside the EEA, or in a currency other than euros. It does not remove the currency conversion charge HSBC includes in its exchange rate, so a Premier transfer still costs the gap between HSBC's rate and the mid-market rate. Whether Premier is worth qualifying for depends on your wider relationship with the bank, not on this fee.",
      },
    ],
    keyDifferences: [
      "Chase and HSBC don't share a priced corridor in our sample: Chase's quotes are USD-outbound, HSBC's are GBP-outbound.",
      "Both waive their own transfer fee on a top tier — HSBC for Premier and Private Banking customers (and on HSBC-to-HSBC payments), Chase for Private Client Checking — and neither waives the margin in its exchange rate.",
      "HSBC UK lets you send up to £50,000 online; Chase caps at $250,000.",
      "Chase settles in 1-5 business days; HSBC in same-day to 3 business days — neither offers a minutes-level express option.",
    ],
  },

  "ofx-vs-moneygram": {
    theDecision: `These two serve almost opposite use cases. OFX is a no-fee broker for large, planned bank-to-bank transfers, with no upper limit and a dealer for amounts above roughly $10,000. MoneyGram is a cash network built for smaller, faster remittances, with fees from $1.99 and a $10,000 cap. Anyone comparing them directly likely hasn't decided what kind of transfer this is — the overlap in what they're actually for is narrow.`,
    measuredRecord: `OFX led {{LED:ofx}} of the corridors we price and MoneyGram {{LED:moneygram}}. OFX's win rate is measured on a small corridor sample and shouldn't be read against MoneyGram's larger one; average shortfall is the more comparable figure, at {{SHORTFALL:ofx}} for OFX and {{SHORTFALL:moneygram}} for MoneyGram.`,
    workedExample: {
      heading: "A worked example: $1,000 to India",
      body: `On $1,000 USD→INR the gap is {{RECEIVE_DIFF:ofx:moneygram:USD:INR:1000}}, with {{CHEAPER:ofx:moneygram:USD:INR:1000}} delivering more — {{COST_PCT:ofx:USD:INR:1000}} all-in for OFX against {{COST_PCT:moneygram:USD:INR:1000}} for MoneyGram. $1,000 is well below the amount OFX is actually built for; its rate improves with size in a way this example doesn't capture, and MoneyGram doesn't offer cash pickup pricing that scales the same way.`,
    },
    pickA: {
      heading: "Pick OFX for large, planned bank-to-bank transfers",
      body: `OFX suits a transfer you can schedule: no fee, no upper limit, dealer support once the amount is substantial. Property deposits, emigration transfers and business payments are its natural cases. It pays to bank accounts only and settles in one to three business days — the wrong instrument for anything urgent or anything a recipient needs to collect in cash.`,
    },
    pickB: {
      heading: "Pick MoneyGram for cash pickup and smaller, faster transfers",
      body: `MoneyGram is built for the transfer that needs to land in cash, at a counter, sooner than a broker's business-day settlement allows. Its $10,000 cap and $1.99-plus fee structure suit remittance-sized amounts, not the large planned transfers OFX is built for.`,
    },
    limits: `OFX's rate improves with transfer size in a way a $1,000 comparison cannot show, and MoneyGram's agent-level pricing varies by payout method. Confirm your corridor and amount band before sending.`,
    verdict: {
      costExplanation: `OFX led {{LED:ofx}} of the corridors we price against {{LED:moneygram}} for MoneyGram, though OFX's win rate is measured on a smaller sample. Average shortfalls of {{SHORTFALL:ofx}} and {{SHORTFALL:moneygram}} are the more comparable figures at this sample size.`,
      speedExplanation: `MoneyGram settles in minutes to three days depending on the option chosen; OFX quotes one to three business days with no express tier. For an urgent, smaller transfer, MoneyGram is built for it in a way OFX isn't.`,
      coverageExplanation: `MoneyGram's cash pickup across roughly 200 countries reaches recipients without a bank account; OFX's no-limit, bank-deposit-only model reaches a larger transfer size MoneyGram's $10,000 cap can't.`,
      bottomLine: `These two barely overlap in what they're actually for. OFX is built for a large, scheduled, bank-to-bank transfer; MoneyGram for a smaller one that needs to land in cash. Anyone genuinely deciding between them should decide the transfer's shape first.`,
    },
    faqs: [
      {
        q: "Can OFX deliver cash the way MoneyGram does?",
        a: "No — OFX pays to bank accounts only. If the recipient needs cash pickup, MoneyGram is the option here regardless of OFX's pricing on the corridors it does serve.",
      },
      {
        q: "Is OFX cheaper than MoneyGram for a large transfer?",
        a: "Likely, though our $1,000 sample corridors don't show it clearly — OFX's rate improves with transfer size in a way this comparison can't capture. Get a live quote from both at your actual amount, especially above $10,000 where MoneyGram's cap applies.",
      },
      {
        q: "Does MoneyGram have a size limit OFX doesn't?",
        a: "Yes — MoneyGram caps at $10,000; OFX has no published upper limit. For a transfer above $10,000, MoneyGram isn't an option regardless of price.",
      },
      {
        q: "Why would anyone compare these two directly?",
        a: "Usually because they're deciding between a bank-to-bank transfer and a cash pickup, and haven't settled which one the recipient actually needs. Once that's decided, the choice between OFX and MoneyGram tends to follow automatically.",
      },
    ],
    keyDifferences: [
      "OFX has no upper transfer limit and no fee; MoneyGram caps at $10,000 with fees from $1.99.",
      "MoneyGram offers cash pickup across roughly 200 countries; OFX pays to bank accounts only.",
      "MoneyGram settles in minutes on its express option; OFX has no express tier and quotes one to three business days.",
      "OFX adds dealer support once a transfer is substantial — a service model MoneyGram's cash-network business doesn't offer.",
    ],
  },

  "remitly-vs-moneygram": {
    theDecision: `Both put cash or a mobile transfer in a recipient's hands, but they come from different eras of the same business. MoneyGram is an agent network dating to 1940; Remitly is an app built in 2011 around digital-first pricing for established remittance corridors. Remitly typically prices its core corridors — the US, UK, Canada and Australia into South Asia, the Philippines, Mexico and East Africa — sharper than MoneyGram's broader but older network.`,
    measuredRecord: `Remitly led on {{LED:remitly}} of the corridors we price against {{LED:moneygram}} for MoneyGram, which won {{WINRATE:moneygram}} of the contested days it quoted — it rarely takes the front against a digital-first competitor. Average shortfalls are {{SHORTFALL:remitly}} and {{SHORTFALL:moneygram}} respectively.`,
    workedExample: {
      heading: "A worked example: $1,000 to India",
      body: `On $1,000 USD→INR the gap is {{RECEIVE_DIFF:remitly:moneygram:USD:INR:1000}}, with {{CHEAPER:remitly:moneygram:USD:INR:1000}} delivering more — {{COST_PCT:remitly:USD:INR:1000}} all-in for Remitly against {{COST_PCT:moneygram:USD:INR:1000}} for MoneyGram. Both price cash pickup differently from bank deposit, so quote your actual payout method before treating either figure as final.`,
    },
    pairNote: {
      heading: "Collecting and cancelling: MoneyGram's counter rules and Remitly's terms",
      body: "<p>At a MoneyGram counter the paperwork falls to the receiver. <a href=\"https://www.moneygram.com/us/en/help-center/faq/send-receive/receive-money-at-location/how-do-i-receive-money-in-person-via-cash-pickup-sent-through-moneygram\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">MoneyGram's help centre</a> says they bring the reference number from the sender's receipt or confirmation email and a valid photo ID (passport, national ID or residence permit), fill in a Receive Form if asked, and hand both to the agent. Remitly runs no counters of its own: <a href=\"https://www.remitly.com/us/en/home/agreement\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">its US agreement</a> says recipients may need to show valid identification and quote a reference number to the bank or outlet paying them, and that Remitly cancels a cash pickup nobody collects within 60 calendar days (or a different period a partner or local rule sets), refunding the amount, taxes and its service fee where it can.</p><p>Cancelling works differently too. A MoneyGram sender can cancel online, in the app or at the agent location where the money was sent, which <a href=\"https://www.moneygram.com/us/en/help-center/faq/send-receive/cancel-transaction/how-long-will-it-take-to-receive-my-refund-for-a-canceled-transfer\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">pays the refund in cash</a>, until the receiver collects it or it reaches their account. <a href=\"https://www.moneygram.com/us/en/help-center/faq/send-receive/cancel-transaction/how-do-i-cancel-a-money-transfer\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">MoneyGram says</a> a cancellation within one hour of paying earns a full refund; after that, for up to 180 days, it returns the send amount but keeps the fees. Remitly's agreement lets you try to cancel at any point before the money is picked up or deposited, and when Remitly can stop the transfer it refunds its fee along with the amount.</p><p>MoneyGram Payment Systems, Inc. (NMLS #898432) names the state regulators to contact, from Alaska to Washington, on its <a href=\"https://www.moneygram.com/us/en/help-center/legal-notice\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">legal notices page</a>. In April 2022 the New York Attorney General and the Consumer Financial Protection Bureau (CFPB) sued MoneyGram, alleging it failed to deliver funds on time or refund them promptly. After the CFPB withdrew, MoneyGram settled with New York in June 2025, agreeing to a $250,000 penalty and to transfer funds and process refunds on time, <a href=\"https://ag.ny.gov/press-release/2025/attorney-general-james-secures-250000-moneygram-violating-consumer-protection\" target=\"_blank\" rel=\"noopener noreferrer\">the Attorney General's office says</a>.</p>",
    },
    pickA: {
      heading: "Pick Remitly for its established remittance corridors",
      body: `Remitly is the sharper instrument on the routes it actually specialises in, with express delivery in minutes and a Trustpilot rating meaningfully ahead of MoneyGram's. The constraint is its narrower, 100-country list against MoneyGram's roughly 200.`,
    },
    pickB: {
      heading: "Pick MoneyGram for wider reach and an older agent network",
      body: `MoneyGram's argument is coverage into destinations Remitly doesn't serve, through an agent network built over eight decades. Fees start at $1.99, roughly in line with Remitly's, but the network reaches further into markets a newer app hasn't yet built out.`,
    },
    limits: `Agent-level pricing is not something we observe. Confirm your corridor, payout method and MoneyGram's or Remitly's coverage of your destination before sending.`,
    verdict: {
      costExplanation: `Remitly led {{LED:remitly}} of the corridors we price ({{LEADRATE:remitly}}) and MoneyGram {{LED:moneygram}} ({{LEADRATE:moneygram}}); MoneyGram won {{WINRATE:moneygram}} of the contested days it quoted. When not first, Remitly averaged {{SHORTFALL:remitly}} behind the best payout and MoneyGram {{SHORTFALL:moneygram}}. Which is cheaper on a given day depends on the route — compare both on yours.`,
      speedExplanation: `Remitly's express tier settles in minutes; MoneyGram's speed varies more by corridor and agent. For a corridor Remitly prices sharply, it's also typically the faster of the two.`,
      coverageExplanation: `MoneyGram's roughly 200 countries beat Remitly's 100, built over eight decades of agent relationships. Remitly answers with sharper pricing and a higher Trustpilot rating on the corridors it does serve.`,
      bottomLine: `On Remitly's core remittance corridors, it's usually the better-priced and faster option. Outside that list, MoneyGram's older, wider network is more likely to reach the destination at all.`,
    },
    faqs: [
      {
        q: "Does Remitly serve every country MoneyGram does?",
        a: "No — Remitly's 100-country list is narrower than MoneyGram's roughly 200, concentrated on established remittance routes. Check Remitly's coverage for your specific destination before assuming it's available.",
      },
      {
        q: "Why does MoneyGram still exist if Remitly is usually cheaper?",
        a: "Reach. MoneyGram's decades-old agent network covers destinations and payout situations a newer, narrower app hasn't built out yet. Price and coverage are different trade-offs, and MoneyGram wins on the second one.",
      },
      {
        q: "Which has the better Trustpilot rating?",
        a: "Remitly, by a meaningful margin. That measures whether the transfer felt reliable and arrived as promised, which is a different question from which one is cheaper on a given corridor.",
      },
      {
        q: "Is MoneyGram's fee actually lower than Remitly's?",
        a: "The starting fees are similar (both from around $2-4), so the real difference tends to come from the exchange rate markup rather than the headline fee. Compare the all-in cost for your specific corridor rather than the fee alone.",
      },
      {
        q: "Does the receiver's name have to match their ID exactly at MoneyGram?",
        a: "In practice, yes. <a href=\"https://www.moneygram.com/us/en/help-center/faq/send-receive/general-questions/does-the-receivers-name-have-to-match-their-government-issued-id-exactly\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">MoneyGram says</a> many agent locations will not pay out a transfer if the name on the receiver's identification does not match exactly, so type the name as it appears on their passport or national ID, and check it with them before you send.",
      },
      {
        q: "What can I do if MoneyGram never forwards the money?",
        a: "For California senders, <a href=\"https://www.moneygram.com/us/en/help-center/legal-notice\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">MoneyGram's legal notices</a> include a right to a refund if MoneyGram Payment Systems does not forward the money, or commit an equivalent amount to your recipient, within 10 days of receiving it, unless you told it otherwise. The request has to be made in writing to its Complaints Management office in Dallas.",
      },
    ],
    keyDifferences: [
      "Remitly typically prices its core remittance corridors (US/UK/Canada/Australia into South Asia, the Philippines, Mexico, East Africa) sharper than MoneyGram's broader network.",
      "MoneyGram reaches roughly 200 countries through an agent network built since 1940; Remitly's list is narrower at 100 countries.",
      "Remitly's express tier settles in minutes; MoneyGram's speed varies more by corridor and specific agent.",
      "Remitly carries the meaningfully higher Trustpilot rating of the two.",
    ],
  },

  "paypal-vs-xoom": {
    theDecision: `PayPal and its own subsidiary Xoom don't share a priced corridor in our sample — PayPal's quotes land on GBP→EUR, USD→PHP and USD→MXN, while Xoom's land on USD→INR and USD→NGN. That's a real structural finding: PayPal's core payments product and Xoom's dedicated remittance product are priced and positioned for different corridors even within the same parent company. What's comparable is the model: Xoom was built specifically for remittances with cash pickup and mobile reload, while PayPal's cross-border feature is a payments-account add-on.`,
    measuredRecord: `Because PayPal and Xoom don't share a priced corridor in our sample, a direct win/loss count isn't available. Measured separately: PayPal's average shortfall against the corridor leader is {{SHORTFALL:paypal}} — the widest we record for any provider — against {{SHORTFALL:xoom}} for Xoom, which is markedly tighter.`,
    workedExample: {
      heading: "Why there's no worked example for this pair",
      body: `PayPal's quotes in our sample cluster on GBP→EUR, USD→PHP and USD→MXN; Xoom's cluster on USD→INR and USD→NGN. Even within the same parent company, the two products are priced on different corridors in our data, so we can't show a real side-by-side figure. If you're choosing between sending through your PayPal balance directly or through Xoom, get a live quote from both for your specific corridor — Xoom is generally the cheaper of the two on the corridors either one prices, per our other comparisons involving each.`,
    },
    pickA: {
      heading: "Pick PayPal only where the payment already lives there",
      body: `PayPal's case is the same as everywhere else it appears on this site: an invoice, a refund, or a marketplace payment that's already moving through a PayPal balance. Its 5% fee (capped at $4.99) plus 3-4% markup is not competitive as a deliberate remittance choice.`,
    },
    pickB: {
      heading: "Pick Xoom for an actual remittance",
      body: `Xoom is the dedicated remittance product in the PayPal family — cash pickup, mobile reload and bank deposit across 130 countries, with a fee up to $4.99 and a narrower 1-3% markup than PayPal's own cross-border pricing. If you already have a PayPal login, Xoom uses the same credentials with sharper pricing for an actual transfer abroad.`,
    },
    limits: `PayPal and Xoom don't share a priced corridor in our sample, so figures for each are shown separately. Confirm your specific corridor and payout method with each product directly.`,
    verdict: {
      costExplanation: `No shared corridor exists in our sample. PayPal's average shortfall of {{SHORTFALL:paypal}} is the widest we record for any provider; Xoom's {{SHORTFALL:xoom}} is markedly tighter, consistent with Xoom's dedicated remittance pricing beating PayPal's payments-account FX feature.`,
      speedExplanation: `PayPal settles instantly to another PayPal balance; Xoom settles in minutes for cash pickup or bank deposit across its network. Both are fast for what they're built for.`,
      coverageExplanation: `Xoom reaches 130 countries with cash pickup and mobile reload; PayPal reaches 200 countries but delivers to a PayPal balance or bank account only, with no cash option.`,
      bottomLine: `If you're already inside PayPal's ecosystem for an unrelated reason, use PayPal. If you're deliberately sending money abroad and happen to have a PayPal login, use Xoom instead — it's the same company's purpose-built product for exactly this, at sharper pricing.`,
    },
    faqs: [
      {
        q: "Why would PayPal and its own subsidiary Xoom not share pricing data?",
        a: "They're different products aimed at different use cases — PayPal's core business is payments with a cross-border feature attached, while Xoom is a dedicated remittance app. In our sample they simply don't get quoted on the same corridors, which reflects how differently the two are positioned even within one company.",
      },
      {
        q: "Is Xoom actually cheaper than PayPal?",
        a: "Based on measuring each separately against the market, yes — Xoom's average shortfall from the leader is markedly tighter than PayPal's, which has the widest average shortfall of any provider we track.",
      },
      {
        q: "Can I use my PayPal login for Xoom?",
        a: "Yes — Xoom is part of the PayPal family and generally works with existing PayPal credentials, which removes the slowest part of signing up for a new remittance service.",
      },
      {
        q: "Does Xoom offer anything PayPal doesn't?",
        a: "Yes — cash pickup and mobile reload, neither of which PayPal itself offers. PayPal delivers only to a PayPal balance or a linked bank account.",
      },
    ],
    keyDifferences: [
      "PayPal and Xoom don't share a priced corridor in our sample: PayPal's quotes cluster on GBP/EUR-and-peso routes, Xoom's on USD->INR and USD->NGN.",
      "Xoom offers cash pickup and mobile reload; PayPal delivers to a PayPal balance or bank account only.",
      "PayPal's average shortfall from the leader is the widest of any provider tracked on this site; Xoom's is markedly tighter.",
      "Xoom generally accepts existing PayPal login credentials, removing the signup friction of a separate account.",
    ],
  },

  "remitly-vs-paypal": {
    theDecision: `Remitly is a purpose-built remittance app; PayPal is a payments account with a cross-border feature. Remitly's fee structure ($0-$3.99 plus 0.5-2% markup) is built to compete on price for family remittances; PayPal's (5% capped at $4.99, plus 3-4% markup) is built around payments convenience, not remittance cost. The gap between them is one of the wider ones on the site.`,
    measuredRecord: `Remitly led on {{LED:remitly}} of the corridors we price against {{LED:paypal}} for PayPal, whose average shortfall of {{SHORTFALL:paypal}} is the widest we record for any provider. Remitly's average shortfall is {{SHORTFALL:remitly}}.`,
    workedExample: {
      heading: "A worked example: £1,000 to euros",
      body: `On £1,000 GBP→EUR the gap is {{RECEIVE_DIFF:remitly:paypal:GBP:EUR:1000}}, with {{CHEAPER:remitly:paypal:GBP:EUR:1000}} delivering more — {{COST_PCT:remitly:GBP:EUR:1000}} all-in for Remitly against {{COST_PCT:paypal:GBP:EUR:1000}} for PayPal. PayPal's fee cap means the gap narrows on larger transfers, but its markup keeps scaling with the amount regardless.`,
    },
    pairNote: {
      heading: "PayPal moves money between two accounts; Remitly pays it out locally",
      body: "<p>The two services leave your recipient in different positions. <a href=\"https://www.paypal.com/us/legalhub/paypal/useragreement-full\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">PayPal's US user agreement</a>, in its version of 14 September 2026, treats money sent to family as a “personal transaction” from one PayPal account to another. Someone without an eligible PayPal account has to open one to claim it, and if they never do, PayPal refunds you. <a href=\"https://www.remitly.com/us/en/home/agreement\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">Remitly's US agreement</a> describes a chain of payout partners instead: local banks and other third-party outlets, which it calls Service Providers, make the money available to the person you are paying. In the UK, <a href=\"https://www.remitly.com/gb/en/home/agreement\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">Remitly's terms</a> add that its customer portal, on the website or in the app, is a tool for sending money and not an account, so nothing can be stored there.</p><p>Who converts the currency differs as well. When a PayPal payment is funded by a debit or credit card and needs converting, the agreement says you authorise PayPal to do it in place of your card issuer, although you may have the right to have the issuer convert it instead. When you pay from your PayPal balance or from a bank account linked to it, the agreement leaves the conversion to PayPal in every case, at a rate it sets that includes a currency conversion spread it applies and keeps.</p><p>PayPal's error rights cover a defined set of payments. Its “Remittance Transfer” protections apply to a personal payment of $15 or more, sent with Send Money from a personal account and received in a PayPal account outside the US; paying a merchant does not count. You have 180 days from the date PayPal said the money would be available to report a problem. Remitly's clock runs 180 days from the day you submit the transfer, and when a transfer cannot go through because of a mistake in the details you gave, Remitly asks you to fix it and may cancel it, with a full refund, if you have not acted within 72 hours.</p><p>Where money sits matters if a company fails. PayPal says it is not a bank and does not take deposits. US dollar balances it places with its Program Banks can qualify for pass-through FDIC insurance, which covers the failure of those banks rather than of PayPal; other balances are unsecured claims against PayPal. The FCA authorises <a href=\"https://www.paypal.com/uk/legalhub/paypal/useragreement-full\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">PayPal UK Ltd</a> as an e-money institution under firm reference number 994790, and its terms say a UK PayPal account is an e-money account, not a bank account, and is outside the Financial Services Compensation Scheme. On licensing, PayPal, Inc. (<a href=\"https://www.paypal.com/us/webapps/mpp/licenses\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">NMLS ID 910457</a>) and Remitly, Inc. (<a href=\"https://www.remitly.com/us/en/home/licenses\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">NMLS No. 1028236</a>) each hold a money transmitter licence from the New York State Department of Financial Services.</p>",
    },
    pickA: {
      heading: "Pick Remitly for essentially any deliberate remittance",
      body: `Remitly is the cheaper, more flexible instrument on the corridors we measure — cash pickup, mobile money and home delivery are options PayPal doesn't have at all, and its pricing is built specifically to compete on remittance cost rather than payments convenience.`,
    },
    pickB: {
      heading: "Pick PayPal only where the payment already lives there",
      body: `PayPal's case is unchanged from its other comparisons on this site: an invoice, a refund, or a counterparty who insists on PayPal specifically. As a deliberate remittance choice against Remitly, it's consistently the more expensive option in our data.`,
    },
    limits: `PayPal's consumer and business pricing differ, and Remitly's promotional first-transfer rates are excluded. Confirm the applicable schedule before sending.`,
    verdict: {
      costExplanation: `Remitly led {{LED:remitly}} of the corridors we price against {{LED:paypal}} for PayPal, with PayPal's {{SHORTFALL:paypal}} average shortfall the widest of any provider we track against Remitly's {{SHORTFALL:remitly}}.`,
      speedExplanation: `Remitly's express tier settles in minutes; PayPal settles instantly to a PayPal balance but takes longer once the money needs to reach a bank account or cash pickup, which PayPal doesn't offer at all.`,
      coverageExplanation: `Remitly's cash pickup, mobile money and home delivery reach recipients without a bank account or PayPal account; PayPal needs only an email address but delivers to a PayPal balance or linked bank account only.`,
      bottomLine: `For an actual remittance, Remitly is both cheaper and more flexible on payout method in our data. PayPal's case is narrow: use it only when the payment is already moving through PayPal for reasons unrelated to price.`,
    },
    faqs: [
      {
        q: "Is PayPal ever competitive with Remitly on price?",
        a: "Not on the corridors we measure — PayPal's average shortfall from the leader is the widest we record for any provider, consistently behind Remitly's remittance-focused pricing.",
      },
      {
        q: "Can PayPal deliver cash the way Remitly can?",
        a: "No — PayPal delivers to a PayPal balance or linked bank account only. Remitly's cash pickup, mobile money and home delivery options don't have a PayPal equivalent.",
      },
      {
        q: "Does Remitly's fee cap out the way PayPal's does?",
        a: "No — Remitly's fee is a flat $0-$3.99 regardless of amount, while PayPal charges a percentage that tops out at $4.99. That cap only applies to the fee line; the 3-4% markup underneath it has no equivalent ceiling and keeps growing with the transfer size.",
      },
      {
        q: "Why compare these two at all if the gap is this wide?",
        a: "Because PayPal is a common default for anyone who already has an account, and it's worth showing clearly how much that convenience costs against a purpose-built remittance app before assuming PayPal is a reasonable choice for sending money abroad.",
      },
      {
        q: "Can I use a PayPal personal payment or Remitly to pay for goods?",
        a: "Not under either company's consumer terms. <a href=\"https://www.paypal.com/us/legalhub/paypal/useragreement-full\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">PayPal's user agreement</a> says you must not send money as a personal transaction when you are paying for goods or services; it keeps a separate goods and services option for purchases. <a href=\"https://www.remitly.com/us/en/home/agreement\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">Remitly's US agreement</a> offers its consumer service only for personal, family or household purposes, says business use breaches it, and points businesses to a separate Remitly Business Account.",
      },
      {
        q: "If a PayPal or Remitly transfer is refunded, what do I get back?",
        a: "If your recipient declines a PayPal personal payment, <a href=\"https://www.paypal.com/us/legalhub/paypal/useragreement-full\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">PayPal says</a> the money, including any fees you were charged, goes back to the card, PayPal Credit or balance you paid with; money paid from a bank account that cannot be returned there lands in your PayPal balance. <a href=\"https://www.remitly.com/us/en/home/agreement\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">Remitly credits refunds</a> to the payment method you used, in US dollars only, and does not adjust them for exchange-rate moves since you sent.",
      },
    ],
    keyDifferences: [
      "Remitly's fee is $0-$3.99 flat; PayPal's is a 5% fee capped at $4.99 plus a 3-4% markup that isn't capped.",
      "Remitly offers cash pickup, mobile money and home delivery; PayPal delivers to a PayPal balance or bank account only.",
      "PayPal's average shortfall from the leader is the widest of any provider tracked on this site.",
      "Remitly's express tier settles in minutes; PayPal is instant only between two PayPal balances.",
    ],
  },

  "remitly-vs-xoom": {
    theDecision: `Both are digital-first remittance specialists with cash pickup and mobile delivery options, which makes this one of the more direct like-for-like comparisons on the site. Remitly reaches 100 countries with home delivery as an extra option; Xoom reaches 130 countries with mobile reload as its differentiator, backed by PayPal's funding infrastructure for existing PayPal users.`,
    measuredRecord: `{{LED:remitly}} of the corridors we price went to Remitly against {{LED:xoom}} for Xoom. Remitly's average shortfall when it isn't cheapest is {{SHORTFALL:remitly}}, against {{SHORTFALL:xoom}} for Xoom.`,
    workedExample: {
      heading: "A worked example: $1,000 to Pakistan",
      body: `On $1,000 USD→PKR the gap is {{RECEIVE_DIFF:remitly:xoom:USD:PKR:1000}}, with {{CHEAPER:remitly:xoom:USD:PKR:1000}} delivering more — {{COST_PCT:remitly:USD:PKR:1000}} all-in for Remitly against {{COST_PCT:xoom:USD:PKR:1000}} for Xoom. Both price cash pickup differently from bank deposit, and Xoom's funding is instant for existing PayPal users, which this figure doesn't capture.`,
    },
    pickA: {
      heading: "Pick Remitly for wider country reach and home delivery",
      body: `Remitly's narrower currency list (40 against Xoom's 50) is offset by home delivery, a payout option Xoom doesn't have. Its Trustpilot rating is the higher of the two, and its express tier settles in minutes on the corridors it prices sharply.`,
    },
    pickB: {
      heading: "Pick Xoom if you already use PayPal, or need mobile reload",
      body: `Xoom's advantages are account-shaped: if you already hold a PayPal balance, funding is immediate and identity checks are largely done. It supports transfers to $50,000 against Remitly's $300,000 US ceiling — Remitly's is higher, but Xoom's is still ample for most remittances — and offers mobile reload, which Remitly doesn't.`,
    },
    limits: `Both price cash pickup differently from bank deposit, and Remitly's promotional first-transfer rates are excluded. Confirm your corridor and payout method before sending.`,
    verdict: {
      costExplanation: `Remitly led {{LED:remitly}} of the corridors we price against {{LED:xoom}} for Xoom, with average shortfalls of {{SHORTFALL:remitly}} and {{SHORTFALL:xoom}}. Both are digital-first specialists priced closer to the leaders than a bank or a broad payments account.`,
      speedExplanation: `Both settle in minutes on their express tiers. The more meaningful speed variable is funding: Xoom is instant for an existing PayPal user, while Remitly's funding speed depends on the payment method chosen.`,
      coverageExplanation: `Xoom's 130 countries and mobile reload edge out Remitly's 100 countries; Remitly answers with home delivery, a payout method Xoom doesn't offer, and a meaningfully higher Trustpilot rating.`,
      bottomLine: `This is a close, direct comparison between two purpose-built remittance apps. Xoom's edge is PayPal-account convenience and mobile reload; Remitly's is broader payout flexibility and a stronger trust record.`,
    },
    faqs: [
      {
        q: "Does having a PayPal account make Xoom cheaper?",
        a: "It doesn't change Xoom's price, but it removes the slowest part of a first transfer — funding is immediate and identity checks are largely already done. Remitly has no equivalent shortcut for an existing-account holder.",
      },
      {
        q: "Can Remitly top up a recipient's phone the way Xoom can?",
        a: "No — mobile reload is specific to Xoom in this comparison. If that's the payout method needed, Xoom is the option here regardless of Remitly's pricing on the corridors it serves.",
      },
      {
        q: "Which has the better Trustpilot rating?",
        a: "Remitly, by a clear margin. That measures whether transfers felt reliable and arrived as promised, a different question from which is cheaper on a specific corridor.",
      },
      {
        q: "Does Remitly offer home delivery everywhere?",
        a: "No — home delivery availability depends on the specific destination country and network. Check coverage for your corridor rather than assuming it's universal.",
      },
    ],
    keyDifferences: [
      "Xoom reaches 130 countries against Remitly's 100; Remitly counters with home delivery, a payout method Xoom doesn't offer.",
      "Xoom offers mobile reload, topping up a recipient's phone directly, which Remitly doesn't have.",
      "Remitly's $300,000 US ceiling exceeds Xoom's $50,000, though both comfortably cover a typical remittance.",
      "Remitly carries the meaningfully higher Trustpilot rating of the two.",
    ],
  },

  "wise-vs-westpac": {
    theDecision: `Westpac has no quotes on any of the six standard corridors we price side by side — it's an Australian bank whose international transfer pricing in our data is concentrated on AUD-denominated corridors outside our core USD/GBP sample set, so a direct figure against Wise isn't available here. What's comparable is the model: Wise is a digital specialist with a stated fee and 0% markup; Westpac is a full-service bank charging $8-$20 per transfer plus a 3-5% markup, pricing built around branch relationships rather than app-first cost competition.`,
    measuredRecord: `Westpac doesn't appear in our priced sample for the corridors this comparison covers, so a head-to-head win/loss count isn't available. Wise's own average shortfall against the leader across all corridors we track is {{SHORTFALL:wise}} — among the tightest of any provider — which is the more useful reference point here than a direct comparison we can't run.`,
    workedExample: {
      heading: "Why there's no worked example for this pair",
      body: `Westpac's transfer pricing in our data is concentrated on Australian-dollar corridors outside the USD/GBP sample set this site prices day to day, so we don't have a live quote to set against Wise's on the same currency pair and amount. If you're an Australian sender choosing between the two, Westpac's published 3-5% markup plus $8-$20 fee is a meaningful starting point against Wise's 0% markup and fee from 0.41% — get a live quote from both for your specific corridor before deciding.`,
    },
    pickA: {
      heading: "Pick Wise for a stated fee and no markup",
      body: `Wise's cost is entirely its fee, because its markup is 0% — a rate you can check against any published mid-market quote. It supports transfers to $1,000,000, holds balances in 50 currencies, and is regulated by the <a href="https://register.fca.org.uk/s/firm?id=001b000001EjC6SAAV" target="_blank" rel="noopener noreferrer">FCA</a>, <a href="https://www.fincen.gov/msb-registrant-search" target="_blank" rel="noopener noreferrer">FinCEN</a> and ASIC.`,
    },
    pickB: {
      heading: "Pick Westpac only for an existing banking relationship",
      body: `Westpac's case is the same as any full-service bank's: convenience for an existing customer, not cost competitiveness. Westpac's fee table lists no transfer fee for a foreign-currency payment sent through Online Banking or the app, A$20 when the payment is sent in Australian dollars and A$32 in a branch; it is regulated by APRA and ASIC and has operated since 1817.`,
    },
    limits: `Westpac doesn't appear in our priced sample for the corridors this comparison covers — its figures here are drawn from published rates rather than collected quotes. Confirm the current rate directly with Westpac before relying on it.`,
    verdict: {
      costExplanation: `No shared corridor exists in our sample. Wise's markup is a stated 0%, against Westpac's published 3-5% — a structural gap that our quote data, even without a direct comparison, is consistent with.`,
      speedExplanation: `Wise settles instant to two days; Westpac's published range is two to five business days. Wise's window is faster on every corridor it serves.`,
      coverageExplanation: `Both reach roughly 200 countries. Wise's $1,000,000 ceiling exceeds Westpac's $100,000; Westpac's 50 currencies trail Wise's 50 roughly evenly, though the two aren't measured on the same underlying corridors.`,
      bottomLine: `Without a shared priced corridor, this page compares two pricing models rather than declaring a numeric winner. Wise's 0% markup and stated fee are a structural cost advantage over a full-service bank's published rates; an existing Westpac relationship is the only reason to expect otherwise.`,
    },
    faqs: [
      {
        q: "Why isn't there a live price comparison for this pair?",
        a: "Westpac's international transfer pricing in our data is concentrated on Australian-dollar corridors we don't price day to day, so it doesn't appear in the same sample as Wise. This reflects a coverage gap in our specific corridor set, not a claim that Westpac has no international transfer product.",
      },
      {
        q: "Is Wise cheaper than Westpac?",
        a: "Based on published rates, almost certainly — Wise's 0% markup against Westpac's published 3-5% is a wide structural gap, though we don't have a live quote-to-quote comparison to confirm the exact figure for your corridor.",
      },
      {
        q: "Does Westpac offer any fee-free option?",
        a: "Yes, for payments sent in a foreign currency: Westpac's fee table shows a $0 Westpac transfer fee through Online Banking or the Westpac App, against A$20 online in Australian dollars and A$32 in a branch. Banks further along the chain may still deduct their own charges, and the exchange rate is set by Westpac.",
      },
      {
        q: "Should I open a Wise account just to avoid Westpac's fees?",
        a: "For an international transfer specifically, it's usually worth comparing — Wise's stated 0% markup is a real, verifiable cost advantage over a full-service bank's published rate. Whether it's worth the switch depends on how often you send and whether Westpac serves other needs you'd keep using it for.",
      },
    ],
    keyDifferences: [
      "Westpac doesn't appear in our priced sample for the six standard corridors this site tracks — its figures here are drawn from published rates, not collected quotes.",
      "Wise's markup is a stated 0%; Westpac's published range is 3-5%.",
      "Wise's $1,000,000 ceiling exceeds Westpac's $100,000.",
      "Wise settles instant to two days; Westpac's published range is two to five business days.",
    ],
  },

  "remitly-vs-worldremit": {
    theDecision: `Both are digital remittance specialists with cash pickup and mobile money, so this is one of the more direct comparisons on the site. Remitly is the larger, more general service; WorldRemit is built specifically for the last mile in emerging markets, adding airtime top-up as a payout option Remitly doesn't have.`,
    measuredRecord: `Remitly led on {{LED:remitly}} of the corridors we price against {{LED:worldremit}} for WorldRemit. Remitly's average shortfall when it isn't cheapest is {{SHORTFALL:remitly}}, against {{SHORTFALL:worldremit}} for WorldRemit.`,
    workedExample: {
      heading: "A worked example: $1,000 to India",
      body: `On $1,000 USD→INR the gap is {{RECEIVE_DIFF:remitly:worldremit:USD:INR:1000}}, with {{CHEAPER:remitly:worldremit:USD:INR:1000}} delivering more — {{COST_PCT:remitly:USD:INR:1000}} all-in for Remitly against {{COST_PCT:worldremit:USD:INR:1000}} for WorldRemit. India is a bank-deposit-heavy corridor for both; the comparison likely narrows on routes where mobile money is the normal way to receive money, which WorldRemit is built around.`,
    },
    pickA: {
      heading: "Pick Remitly for broader coverage and home delivery",
      body: `Remitly's 100-country list and home delivery option give it slightly broader reach than WorldRemit's 130 countries suggest at first glance, since WorldRemit's list leans heavily toward mobile-money markets. Remitly's Trustpilot rating is also the higher of the two.`,
    },
    pickB: {
      heading: "Pick WorldRemit for mobile money and airtime",
      body: `WorldRemit's case is the last mile: mobile money into wallets like M-Pesa and MTN, plus airtime top-up direct to a phone, are payout methods Remitly doesn't offer at all. It quotes 70 currencies against Remitly's 40, concentrated in markets where a bank account isn't the default.`,
    },
    limits: `Mobile money and airtime availability vary by country and network. Confirm your corridor and payout method are supported before sending.`,
    verdict: {
      costExplanation: `Remitly led {{LED:remitly}} of the corridors we price against {{LED:worldremit}} for WorldRemit, with average shortfalls of {{SHORTFALL:remitly}} and {{SHORTFALL:worldremit}}. Both are digital specialists priced closer to the leaders than a bank or broad payments account.`,
      speedExplanation: `Remitly's express tier settles in minutes; WorldRemit quotes minutes to three days. Neither has a consistent edge once the payout method is matched.`,
      coverageExplanation: `WorldRemit's 70 currencies and airtime top-up edge out Remitly's 40 currencies and lack of an airtime option; Remitly counters with home delivery and a higher Trustpilot rating.`,
      bottomLine: `For a bank-deposit corridor, this is mostly a cost comparison and Remitly often wins it. For mobile money or airtime — the payout methods WorldRemit is built around — Remitly has nothing to offer at any price.`,
    },
    faqs: [
      {
        q: "Can Remitly send to a mobile money wallet like WorldRemit can?",
        a: "Remitly does support mobile money on some corridors, but WorldRemit was built specifically around it and adds airtime top-up, which Remitly doesn't offer at all.",
      },
      {
        q: "Which has the wider currency coverage?",
        a: "WorldRemit, at 70 currencies against Remitly's 40, reflecting WorldRemit's focus on markets where mobile wallets and diverse local currencies are the norm.",
      },
      {
        q: "Is WorldRemit's markup the same on every corridor?",
        a: "No — it varies by payout method and destination, generally running tighter on the mobile-money corridors WorldRemit is built for than on bank-deposit routes like the one in our worked example.",
      },
      {
        q: "Which has the better Trustpilot rating?",
        a: "Remitly, by a moderate margin. Both are well-regarded relative to banks and broad payments accounts, but Remitly edges ahead in our data.",
      },
    ],
    keyDifferences: [
      "WorldRemit offers airtime top-up, a payout method Remitly doesn't have at all; Remitly counters with home delivery, which WorldRemit doesn't offer.",
      "WorldRemit's 70 currencies exceed Remitly's 40, concentrated in mobile-money markets.",
      "Remitly carries the higher Trustpilot rating of the two.",
      "Both offer cash pickup and mobile money, but WorldRemit's model leans more heavily on mobile wallets as the primary payout method.",
    ],
  },

  "revolut-vs-hsbc": {
    theDecision: `Revolut is an app-based account that converts at its own rate and, on a weekday within the plan's monthly allowance, adds no exchange fee; HSBC is a full-service bank that converts every transfer at the HSBC Exchange Rate, which includes a currency conversion charge, and charges £5 for most international payments to other banks unless you're a Premier customer. On a weekday, within Revolut's free allowance, it's hard for a standard-tier HSBC transfer to compete. An HSBC Premier customer, or an HSBC-to-HSBC transfer, avoids the fee but not the margin in the rate.`,
    measuredRecord: `Revolut led on {{LED:revolut}} of the corridors we price against {{LED:hsbc}} for HSBC. HSBC's average shortfall when it isn't cheapest is {{SHORTFALL:hsbc}}, against {{SHORTFALL:revolut}} for Revolut — a gap measured on standard-tier HSBC pricing.`,
    workedExample: {
      heading: "A worked example: £1,000 to euros",
      body: `On £1,000 GBP→EUR the gap is {{RECEIVE_DIFF:revolut:hsbc:GBP:EUR:1000}}, with {{CHEAPER:revolut:hsbc:GBP:EUR:1000}} delivering more — {{COST_PCT:revolut:GBP:EUR:1000}} all-in for Revolut against {{COST_PCT:hsbc:GBP:EUR:1000}} for HSBC. This reflects Revolut's weekday rate and HSBC's standard tier; a weekend transfer moves Revolut's side, and an HSBC Premier account removes HSBC's fee but not the conversion charge in its rate.`,
    },
    pairNote: {
      heading: "HSBC UK's shared banking licence and Revolut's separate bank",
      body: "<p>Both now appear on the <a href=\"https://www.bankofengland.co.uk/prudential-regulation/authorisations/which-firms-does-the-pra-regulate\" target=\"_blank\" rel=\"noopener noreferrer\">Bank of England's October 2026 list</a> of UK-incorporated banks authorised to accept deposits: HSBC UK Bank plc (firm reference 765112) and Revolut Bank UK Ltd (981170). They are built differently. HSBC UK is one of the ring-fenced bodies the Bank of England names for the HSBC group, and the <a href=\"https://www.fscs.org.uk/making-a-claim/customer-info/banking-licences/\" target=\"_blank\" rel=\"noopener noreferrer\">FSCS</a> uses HSBC as its example of brands sharing a licence: fd, first direct, first direct bank and fd bank all sit under the same one. FSCS cover runs up to £120,000 per person per banking licence, so money at HSBC and at first direct counts toward a single limit. Revolut Bank UK has a licence of its own, so eligible deposits there are counted apart from anything held with HSBC.</p>",
    },
    pickA: {
      heading: "Pick HSBC if you're a Premier customer or sending HSBC-to-HSBC",
      body: `HSBC's case depends on account tier and the recipient's bank: no HSBC fee between two HSBC accounts or for Premier customers, though every transfer converts at the HSBC Exchange Rate, which <a href="https://www.hsbc.co.uk/international/money-transfer/" target="_blank" rel="noopener noreferrer nofollow">HSBC says includes a currency conversion charge</a>. It's regulated by the <a href="https://register.fca.org.uk" target="_blank" rel="noopener noreferrer">FCA</a>, the PRA and the HKMA, and has operated since 1865.`,
    },
    pickB: {
      heading: "Pick Revolut for weekday transfers and app-based convenience",
      body: `Revolut is the better instrument for most standard-tier senders: on the Standard plan it adds no exchange fee on weekdays for the first £1,000 converted each month, and a 1% fair usage fee above that. Revolut-to-Revolut transfers are instant and free. The constraint is the weekend markup and the requirement that the recipient hold a Revolut account for the fastest route.`,
    },
    limits: `HSBC's fee depends on account tier and the recipient's bank in a way our quotes cannot fully capture, and Revolut's free allowance and weekend markup depend on plan tier. Confirm your own account terms before relying on either figure.`,
    verdict: {
      costExplanation: `Revolut led {{LED:revolut}} of the corridors we price against {{LED:hsbc}} for HSBC, with average shortfalls of {{SHORTFALL:revolut}} and {{SHORTFALL:hsbc}}. HSBC's result reflects standard retail pricing — Premier customers skip the fee, not the margin in HSBC's rate.`,
      speedExplanation: `Revolut-to-Revolut transfers are instant; HSBC settles same-day to three business days. For a transfer to an external account, both depend on the receiving bank's own processing time.`,
      coverageExplanation: `HSBC's 200 countries and 60 currencies run through its own branch network; Revolut's 150 countries and 36 currencies run through the app, with no upper transfer limit; HSBC UK lets you send up to £50,000 online.`,
      bottomLine: `Account tier and day of the week decide more of this page than either company's general reputation does. A weekday Revolut transfer within the free allowance is hard to beat for a standard-tier sender; an HSBC Premier customer, or an HSBC-to-HSBC transfer, removes HSBC's fee but still pays the margin in its rate.`,
    },
    faqs: [
      {
        q: "Does HSBC Premier change this comparison?",
        a: "Less than it might seem. Premier removes HSBC's £5 international payment fee, but HSBC applies its exchange rate, which includes a currency conversion charge, to Premier transfers too. Our figures reflect standard retail pricing, since that's what most senders actually pay.",
      },
      {
        q: "Why does the day of the week matter for Revolut but not HSBC?",
        a: "Revolut's fee pages add 1% to a weekend conversion on Standard and 0.5% on Plus; Premium, Metal and Ultra pay no weekend fee. HSBC publishes no weekend surcharge — its fee depends on account tier and the recipient's bank, not the day you send.",
      },
      {
        q: "Is HSBC-to-HSBC really free?",
        a: "Free of HSBC's fee, yes, on every account tier. Not free of the exchange rate: when the payment converts currency, HSBC uses its own rate, which includes a currency conversion charge. Compare what the recipient gets against Revolut before assuming the fee-free route is cheaper.",
      },
      {
        q: "What happens after Revolut's free monthly allowance?",
        a: "On Standard, conversions above £1,000 in a month carry a 1% fair usage fee; Plus raises the allowance to £3,000 with a 0.5% fee above it, and Premium, Metal and Ultra have no allowance cap. Compare both for your specific amount rather than assuming the free-allowance figure applies indefinitely.",
      },
      {
        q: "Can I cancel an HSBC international payment after sending it?",
        a: "Usually not once it has gone. <a href=\"https://www.hsbc.co.uk/international/money-transfer/\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">HSBC says</a> it can't cancel a payment you asked it to make immediately, while a future-dated or recurring payment can be cancelled up to 23:59 UK time on the day before it is due. Global Money only makes immediate payments, so there is no scheduled payment to cancel.",
      },
      {
        q: "What happens if an HSBC international payment is rejected?",
        a: "HSBC lists an invalid account number, a closed receiving account and a failed check at the receiving bank among the reasons a payment comes back. <a href=\"https://www.hsbc.co.uk/international/money-transfer/\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">When it does</a>, HSBC returns the money to your account converted at the HSBC exchange rate at that time, so the amount can be more or less than you sent.",
      },
    ],
    keyDifferences: [
      "Revolut converts at its own rate and adds a weekend fee on Standard and Plus; HSBC converts at its own rate, which includes a currency conversion charge on every tier, with no published weekend surcharge.",
      "Revolut's Standard plan converts £1,000 a month before a 1% fair usage fee; HSBC UK charges £5 for most international payments at standard tier, and nothing between two HSBC accounts or for Premier customers.",
      "Revolut-to-Revolut transfers are instant; HSBC settles same-day to three business days.",
      "HSBC's 200-country branch network exceeds Revolut's 150-country app-based reach.",
    ],
  },

  "moneygram-vs-wise": {
    theDecision: `MoneyGram is a cash-agent network; Wise is a bank-deposit specialist with a stated fee and no markup. The two rarely compete on the same terms: MoneyGram sells reach into places without a bank account, while Wise sells a transparent rate for a recipient who has one. Wise's 0% markup makes it the cheaper option on the corridors we measure whenever a bank deposit works for the recipient.`,
    measuredRecord: `Wise led on {{LED:wise}} of the corridors we price against {{LED:moneygram}} for MoneyGram, with average shortfalls of {{SHORTFALL:wise}} and {{SHORTFALL:moneygram}} respectively. Wise is among the most consistent leaders in our data; MoneyGram trails by the cash-network premium.`,
    workedExample: {
      heading: "India at $1,000: the MoneyGram premium in rupees",
      body: `Send $1,000 from the US to India and the recipient's payout differs by {{RECEIVE_DIFF:wise:moneygram:USD:INR:1000}}, {{CHEAPER:wise:moneygram:USD:INR:1000}} ahead. All-in, Wise costs {{COST_PCT:wise:USD:INR:1000}} of the transfer and MoneyGram {{COST_PCT:moneygram:USD:INR:1000}}. MoneyGram's figure carries a 1-3% rate margin that rises with the amount; Wise has no margin to rise, so its share falls as the transfer grows.`,
    },
    pickA: {
      heading: "Pick Wise for bank-to-bank transfers of any size",
      body: `If the recipient has an account that can receive a deposit, Wise is the cheaper route on the corridors we measure, scaling to $1,000,000 with balances in 50 currencies and regulation by the FCA, FinCEN and ASIC.`,
    },
    pickB: {
      heading: "Pick MoneyGram when cash or coverage decides it",
      body: `A recipient with no account, or one in a country beyond Wise's 80, is a MoneyGram customer by default — its agents cover roughly 200. That reach is paid for in the rate, and our measurements put a real number on the premium.`,
    },
    limits: `MoneyGram prices by agent, payout method and location, and Wise's charge moves with the currency pair and how you pay. Confirm your specific sending country and payout method before sending.`,
    verdict: {
      costExplanation: `Wise led {{LED:wise}} of the corridors we price against {{LED:moneygram}} for MoneyGram. Everything Wise charges shows up as its fee; MoneyGram funds its counters with a 1-3% spread inside the rate.`,
      speedExplanation: `MoneyGram can put cash in a hand within minutes at a staffed counter, something Wise cannot do at any speed. Wise's fastest deposits land instantly, its slowest in about two days.`,
      coverageExplanation: `Around 200 countries of MoneyGram agents against Wise's 80 of bank payouts. Wise answers with size: a $1,000,000 ceiling where MoneyGram stops at $10,000.`,
      bottomLine: `If the recipient banks, Wise's zero-markup rate wins clearly. If they don't, or need cash today, MoneyGram isn't competing on price — it's the only option that exists.`,
    },
    faqs: [
      {
        q: "Is MoneyGram ever cheaper than Wise in your data?",
        a: "Rarely, on our measurements — with no margin in its rate, Wise stays in front on most routes. MoneyGram earns its place through reach: a recipient without a bank account, or a destination Wise doesn't serve.",
      },
      {
        q: "If my recipient has a bank account, is MoneyGram's deposit option any cheaper?",
        a: "MoneyGram does pay into bank accounts, but the 1-3% margin comes with that payout too. For a banked recipient, the saving sits with Wise.",
      },
      {
        q: "Why compare a cash network against a bank-deposit specialist at all?",
        a: "Because many senders don't know in advance whether their recipient has a bank account, and this page shows what that choice actually costs once it's made either way.",
      },
      {
        q: "Does Wise offer any cash pickup option?",
        a: "None. Every Wise transfer ends in an account, whatever the amount. A cash recipient needs MoneyGram.",
      },
    ],
    keyDifferences: [
      "Wise shows its whole charge as a fee at 0% markup; MoneyGram's 1-3% sits inside the exchange rate.",
      "MoneyGram offers cash pickup across roughly 200 countries; Wise pays to a bank account only, in 80 countries.",
      "Wise's $1,000,000 ceiling exceeds MoneyGram's $10,000 cap by a wide margin.",
      "MoneyGram can settle in minutes at a staffed counter; Wise's fastest option is still a bank deposit, arriving instant to two days.",
    ],
  },

  "chase-vs-wells-fargo": {
    theDecision: `Both are large US retail banks whose international wires mostly suit people who already bank there. <a href="https://www.chase.com/content/dam/chase-ux/documents/personal/checking/ABSF-en.pdf" target="_blank" rel="noopener noreferrer nofollow">Chase's fee schedule</a> (effective 14 June 2026) lists $40 for an online international wire in US dollars, $50 through a banker, and $5 for an online wire in a foreign currency, waived from $5,000. <a href="https://www.wellsfargo.com/help/online-banking/wires-faqs/" target="_blank" rel="noopener noreferrer nofollow">Wells Fargo</a> lists $0 to $30 for a digital wire and $40 in a branch, and charges consumer accounts no fee on a wire sent in a foreign currency. On a foreign-currency wire each bank also sets the exchange rate, so compare what the recipient receives in the table above.`,
    measuredRecord: `Chase led on {{LED:chase}} of the corridors we price against {{LED:wells-fargo}} for Wells Fargo. Chase's average shortfall when it isn't cheapest is {{SHORTFALL:chase}}, against {{SHORTFALL:wells-fargo}} for Wells Fargo — both trail digital specialists by a wide margin, consistent with standard bank-wire pricing.`,
    workedExample: {
      heading: "A worked example: $1,000 to India",
      body: `On $1,000 USD→INR the gap is {{RECEIVE_DIFF:chase:wells-fargo:USD:INR:1000}}, with {{CHEAPER:chase:wells-fargo:USD:INR:1000}} delivering more — {{COST_PCT:chase:USD:INR:1000}} all-in for Chase against {{COST_PCT:wells-fargo:USD:INR:1000}} for Wells Fargo. Both figures are well behind what a digital specialist would quote on the same corridor — this page is genuinely a comparison between two similarly-priced bank wires, not a search for the cheapest option on the site.`,
    },
    pickA: {
      heading: "Pick Chase if you already bank there",
      body: `A Chase customer sending a foreign-currency wire of $5,000 or more online pays no Chase wire fee under its schedule, and $5 below that; a US-dollar wire costs $40 online. Chase says it sends wires to more than 90 countries in more than 40 currencies.`,
    },
    pickB: {
      heading: "Pick Wells Fargo if you already bank there",
      body: `Wells Fargo charges consumer accounts nothing for a digital wire sent in a foreign currency, by its wires FAQ, and $0 to $30 for one in US dollars. To send a digital wire you need a current US residence; customers in US territories or abroad cannot use it.`,
    },
    limits: `The fee figures here are each bank's published consumer prices; the exchange rate on a foreign-currency wire is separate, and correspondent or receiving banks can deduct their own charges.`,
    verdict: {
      costExplanation: `Chase led {{LED:chase}} of the corridors we price against {{LED:wells-fargo}} for Wells Fargo, with average shortfalls of {{SHORTFALL:chase}} and {{SHORTFALL:wells-fargo}} — both a meaningful premium over a digital specialist, consistent with standard bank-wire pricing.`,
      speedExplanation: `Neither bank publishes one arrival time for every country; for a wire, the correspondent and receiving banks set much of the timing.`,
      coverageExplanation: `Chase says it reaches more than 90 countries in more than 40 currencies. Wells Fargo's digital wires require a current US residence.`,
      bottomLine: `For a foreign-currency wire, the published fees are small at both banks, so the exchange rate each one sets decides most of the difference: check the amount the recipient gets before you send.`,
    },
    faqs: [
      {
        q: "Is either Chase or Wells Fargo competitive with a specialist app?",
        a: "No — both trail digital specialists by a wide margin on the corridors we measure. This page is useful for comparing the two banks against each other, not for finding the cheapest option on the site.",
      },
      {
        q: "Which has the lower fee?",
        a: "It depends on the currency. Sent in a foreign currency, a Wells Fargo digital wire carries no fee for consumer accounts, while Chase charges $5 online, or nothing from $5,000. Sent in US dollars, Wells Fargo's digital wires cost $0 to $30 and Chase's online wire $40, by each bank's published fees.",
      },
      {
        q: "Who can send a Wells Fargo digital wire?",
        a: "Wells Fargo says you need a current residence in the United States; customers living in US territories such as Puerto Rico or Guam, or in other countries, cannot send digital wires. Chase's online wires need enrolment first, and its Secure Banking accounts can only receive them.",
      },
      {
        q: "Why would I use either bank instead of a specialist?",
        a: "Usually only convenience — an existing account, a branch relationship, or a preference to keep the transfer within a bank you already use. Neither is the cost-competitive choice on the corridors we measure.",
      },
    ],
    keyDifferences: [
      "On a foreign-currency wire, Wells Fargo charges consumers no fee and Chase $5 online ($0 from $5,000); in US dollars it is $0 to $30 digital at Wells Fargo against $40 online at Chase.",
      "Chase says its wires reach more than 90 countries in more than 40 currencies.",
      "Both banks set the exchange rate on a foreign-currency wire, so the fee alone does not tell you the cost.",
      "Correspondent and receiving banks can deduct their own charges from either bank's wire.",
    ],
  },
};

export function getCompareEditorial(slug: string): CompareEditorial | undefined {
  return compareEditorial[slug];
}
