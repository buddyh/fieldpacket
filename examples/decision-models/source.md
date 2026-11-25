# Decision Models: Jev and Everything Since -- A Comprehensive Analysis

> **Research Date:** 2026-10-07
> **Sources Analyzed:** 202 unique URLs gathered across 10 subtopics; 113 cited inline below
> **Word Count:** ~12,000
> **Method:** Multi-agent parallel research with 10 specialized research agents, one per subtopic, then an audit pass and single-author synthesis. Every number is labeled vendor-reported, third-party, or secondary/unconfirmed where it matters.
> **Verification:** Six adversarial verifier agents re-checked 440 claims against primary sources: 83% confirmed, and 75 corrected or caveated before publication (see `verify/VERIFICATION.md`).
> **Scope window:** 2026-09-15 (Jev launch) to 2026-10-07 (today). The category is 22 days old, so treat everything here as a dated snapshot.

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Background: What a "Decision Model" Is](#background-what-a-decision-model-is)
3. [How Decision Models Work](#how-decision-models-work)
4. [The Field: Roster and Timeline](#the-field-roster-and-timeline)
5. [Benchmarks: What Is Published and Who to Believe](#benchmarks-what-is-published-and-who-to-believe)
6. [Pricing and Cost Economics](#pricing-and-cost-economics)
7. [Latency, Context Limits, and Deployment](#latency-context-limits-and-deployment)
8. [Use Cases and Real-World Adoption](#use-cases-and-real-world-adoption)
9. [Head-to-Head Verdicts](#head-to-head-verdicts)
10. [Limitations, Failure Modes, and Security](#limitations-failure-modes-and-security)
11. [Future Outlook](#future-outlook)
12. [Uncertainty Ledger](#uncertainty-ledger)
13. [Conclusions and Recommendations](#conclusions-and-recommendations)
14. [Sources](#sources)

---

## Executive Summary

On **2026-09-15**, TypeSafe AI launched **Jev**, which it called the first "System One model": a hosted model that takes unstructured *state* (text or JSON) plus a set of typed questions and returns **probabilities over the options you supplied**, never generated text ([TypeSafe launch post](https://typesafe.ai/blog/introducing-system-one-models-and-jev)). Within 22 days the idea became a category. The press, competitors, and this report call it **decision models**, although TypeSafe's founder says on the record that "there's a reason why we don't call them decision models" ([Latent Space](https://www.latent.space/p/jev)). The category now includes:

- **Cloudflare Clef and Clef-flash** (27B and 9B, open weights under Apache-2.0, 2026-10-01).
- **The OpenAI Decisions API**, previewed at DevDay on 2026-09-29 and moved to **public beta on 2026-10-06** at $0.10/M input tokens with free output.
- **Kev**, Jared Palmer's open, System-One-compatible reproduction (prototype 9/17, Kev 1.0 on 10/1).
- **Perplexity's pplx-decider**, which now tops the independent community leaderboard.
- At least 14 further organizations. They include Liquid AI, Upstage, Inception, meraGPT, Respan, Databricks, AWS Strands Labs, Together, PostHog, Fastino, vLLM Semantic Router, Firelex and Standard Thinking, plus hundreds of hobby clones.

**Key findings:**

1. **TypeSafe's wire format won before anyone wrote a spec.** `POST /v1/systemone` with Noul/Choice/Score questions is now implemented by:
   - Kev, Clef, OpenRouter, Ollama 0.35, llama.cpp, meraGPT, vLLM-SR and Databricks `ai_decide`;
   - framework integrations from LangChain, Vercel AI Gateway, Pydantic AI and n8n.

   OpenAI (`/v1/decisions`, with predicate/choice/score) is the main holdout; Together's Tev1 is natively a chat-completions model, though Ollama serves it through `/v1/systemone` ([OpenAI guide](https://developers.openai.com/api/docs/guides/decisions); [Ollama](https://ollama.com/blog/ollama-now-supports-jev-style-decision-models); [llama.cpp](https://huggingface.co/blog/ggml-org/decision-models-in-llamacpp)).
2. **The mechanism is simple; the claims around it are not.** A decision model does one prefill pass over the state, then a cheap readout per option, with no autoregressive decoding. That is why every vendor bills **input tokens only**. Everything else is less settled:
   - "Can't hallucinate" really means "can't answer outside the schema"; TypeSafe's own CEO concedes Jev can be "confidently wrong" ([HN](https://news.ycombinator.com/item?id=49717558)).
   - Calibration holds in-distribution and degrades off it ([Kev README](https://github.com/jaredpalmer/kev)).
3. **On the independent leaderboard, Jev is still near the top but not first.** The community **Jev Decision Index 0.3** (114 models, generated 2026-10-07) ranks:
   - Perplexity Decider v1.1 27B first, at 62.75;
   - Jev 1.13 third, at 60.11;
   - Kev-27B sixth, at 58.78;
   - Clef lower, at 53.08, and Clef-flash at 47.61 ([Decision Index](https://huggingface.co/spaces/multimodalart/jev-decision-index)).

   Cloudflare's launch claim that Clef "leads" rested on a self-reported entry that skipped 2 of 38 benchmarks, and on a curated 10-benchmark table. The omissions cut both ways: Jev leads several knowledge and reasoning benchmarks by 15-30 points (GPQA Diamond, MMLU-Pro, BBH), while Clef beats Jev on 17 of the 26 omitted benchmarks it has scores for ([leaderboard JSON](https://clef-evals.workers-ai-mle.workers.dev/data/leaderboard.json)).
4. **Cloudflare's "13x faster than Jev" does not hold up from the caller's side.** Cloudflare's own data file marks its 524 ms Jev figure as a network round trip "not comparable" to Clef's on-GPU timing. Every independent client-side test found the reverse ordering:

   | Test | Jev p50 | Clef p50 |
   |---|---|---|
   | [nicia-ai](https://github.com/nicia-ai/admission-decision-eval) | 92-167 ms | 628-717 ms |
   | [Arize](https://arize.com/blog/decision-model-benchmark/) | 0.08 s | 0.50 s |

5. **The price advantage is real but much smaller than the headlines.** At list price, a 1,200-token, four-question decision costs per 1,000 calls:

   | Option | Cost per 1,000 calls |
   |---|---|
   | Jev | $0.050 |
   | OpenAI Decisions | $0.12 |
   | Clef | $0.29 |
   | GPT-6 Luna or Claude Haiku 5.5, structured output | $0.18 |

   That makes Jev about **3.6x cheaper** than the cheapest frontier LLMs, not the "444.6x" on TypeSafe's homepage, which is benchmarked against far more expensive models. The real differentiators are latency, one call returning many calibrated answers, and probabilities you can threshold.
6. **Adoption is fast, but the evidence for it comes from integrators, not named customers.**
   - Vercel reports that ~13% of paid AI Gateway teams tried Jev within 24 hours, its fastest-ever model adoption ([Vercel](https://vercel.com/blog/ai-gateway-jev-model-launch)).
   - Browserbase's Stagehand cut `act()` median latency from 1.97 s to 0.46 s ([LangChain](https://www.langchain.com/blog/building-prod-with-jev-and-langgraph)).
   - No entrant has published a named customer case study with production before/after metrics.
7. **The category is not uniformly better than the alternatives.** Independent work finds decision models matching LLM judges on hallucination detection after threshold tuning (87% vs 87% at $0.05 vs $14.30 per 1,000 judgments, [Arize](https://arize.com/blog/jev-llm-judge-benchmark/)). But they:
   - trail frontier LLMs on 9 of 11 tasks ([LangWatch](https://langwatch.ai/compare/jev-vs-llm));
   - trail fine-tuned classifiers and an LLM judge on prompt-injection screening ([Red Hat](https://developers.redhat.com/articles/2026/10/02/benchmarking-ai-decision-models-against-traditional-guardrails));
   - can be steered by injected evidence in the state, with Jev's verdict flipped in 25 of 27 runs by Check Point's strongest attacker ([Check Point](https://blog.checkpoint.com/ai-security/jev-is-not-a-language-model-but-it-breaks-like-one-prompt-injection-against-a-typed-decision-model/)).

**The central tension:** decision models make the *mechanics* of automated judgment almost free and very fast. They do not make the *judgment* any more trustworthy than the thresholds, labels, and option sets you give them. The vendor fine print says so too: TypeSafe's customer agreement makes the customer "responsible for independently evaluating the output" ([TypeSafe MCA](https://typesafe.ai/legal/mca)).

**Bottom line:**
- **For production today, Jev is still the safest default** for hosted, text-only, latency-sensitive classification, routing and judging. It has the best independent calibration, the lowest caller-side latency, the lowest price among major hosted options, and the deepest integrations.
- **Pick another entrant for these cases:**

  | If you need | Use |
  |---|---|
  | The best open-weight model | Perplexity's Decider v1.1 or Kev-27B |
  | Images | Clef or the OpenAI Decisions API |
  | To stay inside the OpenAI compliance perimeter (ZDR, HIPAA, data residency) | OpenAI Decisions |

- **Whichever you pick:** keep an LLM fallback below a confidence threshold, tune thresholds on your own labels, and never let a single probability gate an irreversible action.

**Who should care:** anyone running high-volume classification, routing, triage, moderation, LLM-as-judge evals, or agent next-step selection, where an LLM is currently paying the decode cost for a one-word answer.

---

## Background: What a "Decision Model" Is

### The launch

TypeSafe AI came out of two years in stealth with the post *Introducing System One Models and Jev* on 2026-09-15, bylined by founder Diogo Almeida ([TypeSafe](https://typesafe.ai/blog/introducing-system-one-models-and-jev)). It opens: "Models have been superhuman at chat for years, so where is all the automation?"

The pitch is that chat-tuned autoregressive models are the wrong shape for software decisions. Jev is described as "a frontier-intelligence function call: unstructured state in, typed probabilistic decisions out." It "gives up string generation," so out-of-schema answers are "mathematically impossible."

### The company

- **Founders** ([team page](https://typesafe.ai/team)):
  - Diogo Almeida, CEO: formerly on OpenAI's post-training team; the team page says he "co-invented RLHF and InstructGPT" (he is an InstructGPT co-author); previously at Google Brain.
  - Sasha Sheng, COO: ex-Meta/FAIR.
  - Erik Gafni, CTO: founder of Ravel, early at Invitae and Freenome.
- **Funding:** press reported a **$40M seed led by DCVC** and a 2024 founding ([TechStartups](https://techstartups.com/2026/09/16/typesafe-ai-an-ai-startup-founded-by-chatgpt-co-inventor-emerges-from-stealth-with-40m-to-build-ai-thats-100x-faster-and-cheaper/)). Later coverage reported talks to raise more than $1B at more than $10B, attributed by several outlets to The Information (around 9/24); this is secondary and describes talks, not a closed round ([cryptobriefing summary](https://cryptobriefing.com/typesafe-ai-billion-dollar-funding-jev-model/)).

### Names and terminology

- **"System One"** comes from Kahneman's fast/slow systems.
- **"Jev"** honours William Stanley Jevons and the Jevons paradox: cheaper intelligence should expand demand the way efficient steam engines expanded coal use.
- **"Noul"**, the yes/no primitive, comes from Bernoulli; Almeida calls it "Noulli" in interviews ([Latent Space](https://www.latent.space/p/jev)).
- **"Decision model"** is not TypeSafe's term. The founder rejects it, and the System One concept page never uses it ([docs](https://docs.typesafe.ai/concepts/system-one.md)). Simon Willison's widely read 2026-09-21 post used it, crediting Maggie Appleton for the term ([Willison](https://simonwillison.net/2026/Sep/21/jev/)), and competitors adopted it: OpenAI's product is literally the "Decisions API." This report uses "decision model" because that is the market's word, and flags the distinction.

### The three primitives

| Primitive | Question shape | Returns | Limits |
|---|---|---|---|
| **Choice** | Pick one of N options | Top option, probabilities summing to 1, confidence 0-1 | Up to 255 options |
| **Score** | Place on an ordered scale | Probability-weighted score (can fall between levels), probabilities, confidence | 2-10 levels |
| **Noul** | Is this statement true? | P(yes) from 0 to 1 | No confidence field |

Source: [TypeSafe API reference](https://docs.typesafe.ai/api.md).

All questions in a request are evaluated "in parallel and in isolation against the same state." The docs therefore recommend *speculative fan-out*: put every question your system might need into one request and ignore the answers you don't use ([fan-out](https://docs.typesafe.ai/patterns/fan-out.md)).

**Confidence** is a deterministic statistic of how concentrated the distribution is, not a separate learned output. TypeSafe's guidance uses three bands: act, confirm, escalate ([Confidence](https://docs.typesafe.ai/confidence.md)). Almeida maps the primitives onto code:

| Primitive | Code construct |
|---|---|
| Choice | `switch` |
| Noul | `if` |
| Score | sort or threshold |

### Why it is a distinct category, and why that is contested

The case *for* a new category: no prior product combined three things behind one API.
1. Zero-shot decisions over options supplied at runtime.
2. Calibrated probabilities as the native output.
3. Many questions answered in one sub-second call for fractions of a cent.

Sebastian Raschka calls Jev "the ChatGPT moment for classification" ([Raschka](https://magazine.sebastianraschka.com/p/classifier-history-and-jev)).

The case *against*: every ingredient existed already.
- Zero-shot NLI classifiers such as BART-large-mnli (2019).
- LLM routers: [RouteLLM](https://lmsys.org/blog/2024-07-01-routellm/) (2024), Martian, Not Diamond.
- Schema classifiers such as GLiNER2 (2025).
- Warehouse SQL classify functions (`ai_classify`, `AI_CLASSIFY`, `AI.CLASSIFY`).
- Logprob classification on any LLM.

Red Hat argues that decision models "existed for years" under the zero-shot classifier name ([Red Hat](https://developers.redhat.com/articles/2026/10/02/benchmarking-ai-decision-models-against-traditional-guardrails)). A viral parody, *Jev in 25 Lines of Python*, rebuilt the interface from Qwen3-0.6B logprobs (692 HN points) ([nobodywho](https://www.nobodywho.ai/posts/jev-in-25-lines/)). An HN commenter recalled that OpenAI once shipped a GPT-3 zero-shot classifier endpoint and retired it for lack of demand ([HN](https://news.ycombinator.com/item?id=49802161)).

Both views are right. The novelty is the **packaging and training target**, calibrated typed outputs as the product, rather than any single architectural trick. What changed in September 2026 is that a well-funded lab shipped it as a frontier-branded API, and the market responded within days.

### Reception

The HN launch thread reached **1,989 points and 520 comments** ([HN](https://news.ycombinator.com/item?id=49717558)).

- **Enthusiasm** came from classification and bulk-pipeline users. One commenter guessed Jev "might be able to replace maybe 40-70% of LLM calls."
- **Skepticism:**
  - No public benchmarks: TypeSafe deliberately published none.
  - An unpublished training method: "RLCD," Reinforcement Learning for Calibrated Decisions.
  - An apples-to-oranges speed comparison.
  - The "can't hallucinate" language.

[TechCrunch](https://techcrunch.com/2026/09/18/a-new-kind-of-ai-model-from-a-chatgpt-inventor-is-thrilling-developers/) quoted three developers and reported that demand briefly overwhelmed the API:
- **Vercel:** Jev was faster and more accurate than the OpenAI model it replaced for command-safety classification.
- **Bryo:** Gemini was slightly more accurate on email classification but cost 10-20x as much.
- **Armin Ronacher:** Jev shifts part of the hallucination problem onto users, who must choose thresholds.

By 9/19, Latent Space ran "Here are 6 Clones of Jev in 2 days" ([AINews](https://latent.space/p/ainews-here-are-6-clones-of-jev-in)).

---

## How Decision Models Work

### The shared I/O contract

Every entrant takes the same three things:
- a **state**: a string, object or array, plus images for some models;
- a list or map of **typed questions**;
- a **model** ID.

Every entrant returns per-option probabilities. Answer shapes are nearly identical across vendors. Choice returns the top option, a probability vector, and a confidence. Score returns an expected level index plus probabilities and confidence. Noul (OpenAI calls it a `predicate`) returns one probability.

The differences are at the edges:

| | Jev (System One) | Clef (System One + extensions) | Kev (System One) | OpenAI Decisions |
|---|---|---|---|---|
| Endpoint | `POST /v1/systemone` | Workers AI `@cf/cloudflare/clef`; System One shape | `POST /v1/systemone` (+ `/permute`, `/separate`) | `POST /v1/decisions` |
| Question types | noul / choice / score | noul / choice / score | noul / choice / score | predicate / choice / score |
| Images | No (text/JSON only) | Up to 4 images | No | Inline base64 images |
| Questions per call | Not capped in docs; 64k token budget | 1-64 | Unlimited; 8,192 tokens per question | Not stated |
| Refusal answer type | No | No | No | Yes (`refusal`) |
| Question isolation | Yes, by design | **No**: joint scoring across questions | Yes (block mask / separate rows) | Not stated |

Sources: [TypeSafe API](https://docs.typesafe.ai/api.md), [Workers AI Clef](https://developers.cloudflare.com/workers-ai/models/clef/), [Kev README](https://github.com/jaredpalmer/kev), [OpenAI guide](https://developers.openai.com/api/docs/guides/decisions).

### Architectures

**Jev: undisclosed.** TypeSafe discloses only a few things: "a new model architecture, parallel sampler for maximum efficiency," RLCD training ([launch post](https://typesafe.ai/blog/introducing-system-one-models-and-jev)), and that questions are evaluated "in parallel and in isolation" against the same state ([API](https://docs.typesafe.ai/api.md)). Parameter count, base model, weights and paper are all unpublished; the CEO says they are being held "close to the chest for now."

The best external evidence is Archer Hume's black-box probing ([Hume](https://archerhume.com/posts/jevs-architecture-unmasked)):
- A secret planted in one question did not leak into a sibling question, which confirms isolation.
- Adding an irrelevant fifth option shifted the log-odds between two existing options, so options are scored listwise, not independently.
- The tokenizer matched none of 192 public tokenizers. Qwen was closest, at 348/415 probes.
- Ten-bin ECE on 1,200 MMLU items was 0.031.

Hume himself calls his reconstruction (a causal transformer, possibly MoE, with a shared state prefix and isolated question branches) "clearly all quite speculative." Treat any Jev architecture diagram as inference.

**Clef: frozen Qwen plus a joint schema head** ([Cloudflare blog](https://blog.cloudflare.com/clef-decision-models/); [HF card](https://huggingface.co/Cloudflare/clef)).
- **Backbones:** Qwen3.8-27B with its vision encoder for Clef; Qwen3.5-9B for Clef-flash.
- **Head:** the backbone is frozen. A small transformer "routing" or "joint schema head" is trained jointly with rank-256 LoRA adapters. It emits one logit per allowed option per question after a prefill-only pass that lets "individual field parameters to cross-attend with other fields and back to the original payload prior to scoring."
- **Training:** label-smoothed cross-entropy plus a Brier loss, with RLCD as a "secondary optimization target."
- **Trade-off (our analysis):** joint scoring is an important design difference. It can help correlated fields, as in record extraction, but it breaks the per-question independence that Jev and Kev guarantee. Cloudflare publishes no isolation test.

**Kev: the only fully documented reference** ([README](https://github.com/jaredpalmer/kev); [kev-4b card](https://huggingface.co/jaredpalmer/kev-4b)).
- **Structure:** Kev is a LoRA adapter plus a **pointer head** on a causal LM. It scores the hidden state of each option's closing `</opt>` token against the hidden state of the question's `<decide>` token, then applies a softmax. This is the classic multiple-choice pointer design, applied to options supplied at runtime.
- **Bases by checkpoint:**

  | Checkpoint | Base |
  |---|---|
  | 0.5B prototype | Qwen2.5-0.5B |
  | 0.8B / 4B / 9B | Qwen3.5-Base, rank-16 LoRA |
  | 27B | **Full fine-tune** of Qwen3.8-27B, no adapter |

- **How questions are isolated:** on attention-only bases, a block mask lets each question see only the state and itself. On hybrid Qwen3.5/3.8 bases, whose Gated DeltaNet layers ignore attention masks, each question runs as its own batch row over a cached state prefix.
- **Calibration:** one fitted temperature per checkpoint: 0.8B 2.35, 4B 2.41, 9B 2.19, 27B 1.32.
- **Training data:** the cards state that "No output of Jev ... was used."

**OpenAI: a dedicated endpoint over `gpt-6-luna`.** The guide says "Currently, only `gpt-6-luna` is supported." It discloses no architecture, and nothing in the primary docs says the serving checkpoint is a specialized decision variant ([guide](https://developers.openai.com/api/docs/guides/decisions)). Latent Space called it "a light shim over Luna" ([AINews](https://www.latent.space/p/ainews-openai-devday-2026-dots-61)). Whether it reads logits from the base model or uses a trained head is not public.

**The rest of the field** mostly follows the Kev or Clef pattern on Qwen bases, with some variations:

| Model | Design |
|---|---|
| Strands Decider 2B | Pointer head on Qwen3.5-2B |
| Perplexity pplx-decider | Qwen3.8-27B fine-tune |
| InternLM Intern-Decision-4B | Reads logits before `<decision>` placeholders |
| Laya | 421M ModernBERT-large |
| Inception Mercury Decide | From a diffusion-LM vendor; its own architecture is unconfirmed |
| Together Tev1 | Ordinary chat-completions; emits a single option letter; "not a non-autoregressive Jev runtime" ([HF](https://huggingface.co/togethercomputer/Tev1-4B-experimental)) |
| PostHog Jeeves | Reasons first (seconds of thinking), then decides ([GitHub](https://github.com/PostHog/jeeves)) |

### Why latency is low and output is free

An autoregressive LLM answering in JSON pays for prefill and then N sequential decode steps. Each decode step is memory-bandwidth-bound, roughly one full read of the weights. A reasoning model adds hundreds or thousands of such steps.

A decision model pays only for prefill, which is parallel and compute-bound, plus a negligible readout: one dot product per option, or a small head. No output tokens exist, so every vendor bills input only. The state's KV cache is computed once and shared across questions, so extra questions add only their own tokens. TypeSafe says more questions "barely change" latency.

Kev's published numbers show the mechanics ([kev-4b card](https://huggingface.co/jaredpalmer/kev-4b), vendor-reported):

| Kev-4B on H100 | New state | Cached state |
|---|---|---|
| 6 questions, short state | 18.1 ms | 12.9 ms |
| 5 questions, 2,200-token state | 89.4 ms | 22.5 ms |

Latency scales with state length, because prefill dominates, and collapses when the state is cached. Model time is not what callers experience. On the hosted APIs, network, queueing and provider overhead dominate end-to-end time: OpenRouter's rolling p50 for hosted Kev-4B was **12.35 s** when checked on 10/07 (an earlier reading was 1.86 s), against 18 ms of model time ([OpenRouter](https://openrouter.ai/jaredpalmer/kev-4b)).

### Calibration methods

| Entrant | Method | Published calibration evidence |
|---|---|---|
| Jev | RLCD with proper scoring rules (unpublished) | Third-party ECE 0.031 on MMLU ([Hume](https://archerhume.com/posts/jevs-architecture-unmasked)); ECE 0.074 / Brier 0.356 on Decision Index; calibration error 0.023 in [Arize](https://arize.com/blog/decision-model-benchmark/) |
| Clef | Label-smoothed CE + Brier loss, RLCD as secondary target | **None published by Cloudflare** (its leaderboard ECE/Brier fields are null). Decision Index 0.3 lists ECE 0.0395 / Brier 0.306; Arize measured 0.062 |
| Kev | CE + one post-hoc temperature per checkpoint | Full: ECE, Brier, confident-error rate, coverage at 5% error |
| OpenAI | Not published | Docs tell users to set thresholds from their own labeled data; Arize measured 0.042 |

### Where decision models sit against the alternatives

| Alternative | How it differs from a decision model |
|---|---|
| JSON mode / structured outputs / constrained decoding ([Outlines](https://arxiv.org/abs/2307.09702)) | Guarantees syntax but still decodes token by token. You pay for output and latency and get one sample, not a distribution, and constrained decoding distorts probabilities. |
| Logprob classification on an LLM | The closest analogue: one step after prefill. But RLHF'd logprobs are poorly calibrated, sensitive to label tokenization and option order, and hosted APIs often truncate them to the top 20. Decision models are this idea, *trained* for calibration with a proper head. |
| Fine-tuned classifiers ([ModernBERT](https://arxiv.org/abs/2412.13663), BERT, DeBERTa) | Faster and cheaper again, and often more accurate on their trained task (Red Hat's DeBERTa beat Jev on prompt injection at 54 ms), but the label set is fixed at training time. Decision models are zero-shot over runtime options and instructions. |
| Cross-encoder rerankers | Score query-document pairs. TypeSafe's docs promote reranking as a use case; Kev's pointer head is architecturally close to a listwise reranker. |
| LLM routers ([RouteLLM](https://arxiv.org/abs/2406.18665), Not Diamond, Martian) | Narrow learned classifiers for one fixed decision, trained on outcome data. A decision model can *implement* a router via a Choice over model names, without outcome training. |
| Reward models ([InstructGPT](https://arxiv.org/abs/2203.02155)) | Same anatomy (backbone + scalar head, one pass), but trained on pairwise preferences, so the scalar has no calibrated meaning. |

The practical upshot: if your label set is fixed and you have training data, a fine-tuned encoder will usually beat a decision model on cost and often on accuracy. If the options change at runtime, the instructions are in natural language, or you need many judgments over one document in one call, decision models are the better tool.

---

## The Field: Roster and Timeline

### The four headline entrants

**Jev (TypeSafe AI)**
- **Launched:** 2026-09-15. Hosted only and proprietary; no weights.
- **Model:** `jev-latest`, which currently resolves to `jev-1.13.0`.
- **Price:** $0.042/M input ([Models](https://docs.typesafe.ai/models.md)); output "FREE (too cheap to meter)" ([launch post](https://typesafe.ai/blog/introducing-system-one-models-and-jev)).
- **Limits:** 64k context (state plus all questions), with a 32k budget for state plus the longest question. Text only. Rate limits of 100K tokens/s and 80 req/s.
- **SDKs:** Python `typesafe-sdk` v0.7.2 and JS `@typesafe-ai/sdk` v0.6.0.
- **Access:** still described as "early access" on the homepage ([Models](https://docs.typesafe.ai/models.md); [API](https://docs.typesafe.ai/api.md)).
- **Also on:** Vercel AI Gateway and OpenRouter (`typesafe/jev-1.13`).
- **Jev Router:** TypeSafe also ships `typesafe/jev-router` on OpenRouter, a meta-router that picks an LLM and reasoning effort per request ([runtimewire](https://runtimewire.com/article/typesafe-jev-router-openrouter-launch)).

**Kev (Jared Palmer)**
- **License and API:** open source, Apache-2.0, System-One compatible. The TypeSafe SDK works against a local Kev server unchanged ([README](https://github.com/jaredpalmer/kev)).
- **Release dates:** sources disagree because Kev shipped in stages, and each date is right for one event:

  | Date | Event |
  |---|---|
  | 9/17 | Repo and 0.5B prototype |
  | 9/18 | Hugging Face upload and X post |
  | 9/19-9/20 | Qwen3 previews (uploaded 9/19 UTC), then the Qwen3.5 family on the evening of 9/20 |
  | 9/24 | Kev-27B v1 |
  | 9/25 | Kev-4B on OpenRouter |
  | 9/30 | Kev-27B v2 and Kev-9B v2 |
  | 10/1 | **Kev 1.0** release and blog post ([release notes](https://github.com/jaredpalmer/kev/releases/tag/kev-1.0); [blog](https://jaredpalmer.com/blog/introducing-kev)) |

- **What Kev 1.0 is:** it pins four sizes (0.8B, 4B, 9B, 27B) and trains nothing new. There is no `kev-1.0` Hugging Face repo; it is a GitHub release plus a `v1.0` tag on each model repo.
- **Traction:** 8,647 GitHub stars and 569 forks as of 10/07.
- **Cost:** one Kev-27B training run took "roughly $650 in GPU time" (not the whole research effort).

**OpenAI Decisions API**
- **Timeline:** announced as a limited preview at DevDay on 2026-09-29. Released in **public beta on 2026-10-06** ("Released the Decisions API in beta with gpt-6-luna"), with GA "in the coming weeks" ([changelog](https://developers.openai.com/api/docs/changelog); [guide](https://developers.openai.com/api/docs/guides/decisions)).
- **API:** `POST /v1/decisions`, model `gpt-6-luna` only. Input is text or inline base64 images. Question types are predicate, choice and score; any answer can come back as a `refusal`.
- **Price:** **$0.10/M input, no output or cache charges** (regional-processing and long-context multipliers apply).
- **Compliance:** ZDR and HIPAA for eligible customers; US and EU data residency.
- **SDKs:** Python 3.26.0+, JS 7.30.0+, Go, Ruby, Java. There is also a Playground at platform.openai.com/decisions.
- **Positioning:** OpenAI never names Jev. Simon Willison wrote that it "sounds like their response to Jev" ([live blog](https://simonwillison.net/2026/Sep/29/openai-devday-2026-live-blog/)), and The New Stack headlined "OpenAI answers TypeSafe's Jev with a Decision API built on Luna" ([TNS](https://thenewstack.io/openai-decision-api-luna/)).
- **Naming and status:** the product name is plural. Earlier reports of a 403 for standard keys and "no pricing" were true only during the preview week.

**Cloudflare Clef and Clef-flash**
- **Launch:** 2026-10-01, by Michelle Chen, Alex Reneau and Kevin Flansburg. The Workers AI team's first in-house-trained models ([blog](https://blog.cloudflare.com/clef-decision-models/); [changelog](https://developers.cloudflare.com/changelog/post/2026-10-01-clef-workers-ai/)).
- **Sizes:** exactly two, Clef (27B) and Clef-flash (9B). The Cloudflare Hugging Face org lists no other size, so the "Clef-1.5b" in one third-party post is a heading error.
- **License:** open weights under Apache-2.0, but no training data or head-training code. As one HN commenter put it: "Open weights, not open source."
- **Workers AI:** $0.24/M (Clef) and $0.09/M (Clef-flash) input. 65,536 context, 1-64 questions per call, up to 4 images.
- **Other distribution:** Hugging Face and Ollama.
- **RL fine-tuning platform:** launched alongside, but unnamed and unpriced. For now it is a forward-deployed-engineer service for design partners ([interest form](https://www.cloudflare.com/resource/clef-rl-interest)).
- **Lineage:** Clef grew out of a DiffusionGemma "Jev-like" vLLM experiment, a PR that was closed unmerged ([vLLM PR 57250](https://github.com/vllm-project/vllm/pull/57250)).

### Everyone else (2026-09-15 to 2026-10-07)

Labels: **[V]** vendor primary, **[3P]** independent tracker or other vendor, **[S]** secondary or unconfirmed.

| Date | Model / API | Vendor | Type | Notes | Source |
|---|---|---|---|---|---|
| 2026-09-15 | **Jev 1.13** | TypeSafe AI | Closed, hosted | Category origin; `/v1/systemone` | [V](https://typesafe.ai/blog/introducing-system-one-models-and-jev) |
| 09-16 | decider-2b, openjev | Mapika; AlexWortega | Open | Earliest clones (Qwen3.5-2B; NLI cross-encoder) | [V](https://huggingface.co/Mapika/decider-2b) |
| 09-17 | langchain-typesafe | LangChain | Integration | Router + tool-gating middleware | [V](https://www.langchain.com/blog/building-a-harness-with-jev) |
| 09-17 to 10-01 | **Kev 0.5B to Kev 1.0** | Jared Palmer | Open, Apache-2.0 | System One compatible | [V](https://github.com/jaredpalmer/kev) |
| 09-18 | Laya (421M ModernBERT) | Convai Innovations | Open, Apache-2.0 | Most-liked on HF (5,327); scores 4.43 on Decision Index 0.3 | [V](https://huggingface.co/convaiinnovations/laya) |
| 09-18/19 | Bespoke Nimble 9B; SemIf/OpenJev; Jevlike; DiffusionGemmaJev | Bespoke Labs; community | Open | The "6 clones of Jev in 2 days" wave | [3P](https://latent.space/p/ainews-here-are-6-clones-of-jev-in) |
| 09-22 | Decider 1 | meraGPT | Closed, hosted | `/v1/systemone`; "typesafe-sdk works unchanged" | [V](https://meragpt.com/docs) |
| 09-22 (beta) / 09-28 (OpenRouter) | Solar Decide | Upstage | Closed, hosted | Solar Mini 4 base; 512K context | [3P](https://systemonemodels.org/) |
| 09-22 | Decision 1.0 (Kai, Lex, Eos, Sol, Nox, Lux; 0.6-9B) | vLLM Semantic Router | Open, Apache-2.0 | Lux-9B 76.94 (blog; 77.40 on HF card) vs hosted Jev 81.05 on own 54-task suite | [V](https://vllm-sr.ai/blog/decision-models/) |
| 09-23 | Tev1-4B-experimental | Together AI | Open weights (license TBD) + hosted | Chat-completions, single-letter output; $0.042/M on OpenRouter | [V](https://huggingface.co/togethercomputer/Tev1-4B-experimental) |
| 09-23 | JEV-9B (then 27B, 27B-VL, GEV-26B) | AutoTrust | Open, Apache-2.0 | 1.53M HF downloads for JEV-27B-VL | [V](https://huggingface.co/autotrust/JEV-27B-VL) |
| 09-23 | CLM-v0.1-8B (contrastive) | Stanford (Kwok, Pavone, Ré, Mirhoseini); NVIDIA per secondary only | Open, Apache-2.0 | Contrastive heads on frozen Qwen3-8B | [V](https://huggingface.co/Contrastive-LM/CLM-v0.1-8B) |
| 09-24 | GLiNER2.5-Decide (340M) | Fastino | Open, Apache-2.0 | Encoder | [V](https://huggingface.co/fastino/GLiNER2.5-Decide) |
| 09-24 | Span-01 / Lite | Respan | Hosted (weights not mentioned) | Agent-trace behaviour classifier; $0.02/M | [V](https://www.respan.ai/blog/introducing-span-1) |
| 09-25 | Jev Router | TypeSafe AI | Closed, hosted | Model-selection router on OpenRouter | [3P](https://runtimewire.com/article/typesafe-jev-router-openrouter-launch) |
| 09-26 | Intern-Decision-4B | InternLM | Open, Apache-2.0 | Multimodal | [V](https://huggingface.co/internlm/Intern-Decision-4B) |
| 09-28 | Jeff (0.8B, 2B, Gemma-4-E2B) | Firelex | Open | | [3P](https://ai-tldr.dev/releases/firelex-jeff/) |
| 09-29 (hosted) / 10-05 (open weights) | d1 (hosted), d1-3B, d1-omni-600M | Liquid AI | Hosted + open (LFM license) | $0.04/M on OpenRouter | [V](https://docs.liquid.ai/lfm/models/decision-models) |
| 09-29 | Jeeves 9B | PostHog | Open (Apache-2.0 weights, MIT code) | Reasons before deciding | [V](https://github.com/PostHog/jeeves) |
| 09-29 | Ollama 0.35 `/v1/systemone` | Ollama | Runtime | | [V](https://ollama.com/blog/ollama-now-supports-jev-style-decision-models) |
| 09-29 | Decision-2.0-Vega-27B / Lux-9B | vLLM Semantic Router | Open, Apache-2.0 | 71.4 ms per single-question request | [V](https://huggingface.co/vllm-sr/Decision-2.0-Vega-27B) |
| **09-29 / 10-06** | **OpenAI Decisions API** | OpenAI | Closed, hosted | Preview, then public beta; $0.10/M | [V](https://developers.openai.com/api/docs/guides/decisions) |
| 09-30 | Mercury Decide | Inception | Closed, hosted | From Inception's diffusion-LM family (architecture unconfirmed); free on OpenRouter | [3P](https://systemonemodels.org/) |
| 09-30 | `ai_decide` (Beta) | Databricks | Closed, hosted | SQL + REST; "directly compatible" with TypeSafe API; model unnamed | [V](https://www.databricks.com/blog/introducing-aidecide-make-fast-decisions-your-governed-data) |
| **10-01** | **Clef / Clef-flash** | Cloudflare | Open + hosted | | [V](https://blog.cloudflare.com/clef-decision-models/) |
| 10-01 | Strands Decider 2B | AWS Strands Labs | Open, Apache-2.0 (HF card) | Pointer head on Qwen3.5-2B; no Bedrock listing | [V](https://strandsagents.com/blog/introducing-strands-decider/) |
| ~10-01 / 10-05 | pplx-decider-v1-27b / **v1.1-27b** | Perplexity | Open, Apache-2.0 + hosted | v1.1 is #1 on Decision Index 0.3; $0.02/M on OpenRouter | [V](https://huggingface.co/perplexity-ai/pplx-decider-v1-27b) |
| 10-02 | llama.cpp `/v1/systemone` (+ Julia-1 144M, lev 4B) | ggml-org | Runtime | | [V](https://huggingface.co/blog/ggml-org/decision-models-in-llamacpp) |
| 10-04 (v2.2) | StandardOne-8B | Standard Thinking | Open, Apache-2.0 | Ministral-3-8B LoRA | [V](https://huggingface.co/StandardThinking/StandardOne-8B) |

Roster sources: the independent hub [systemonemodels.org](https://systemonemodels.org/) and [awesome-decision-models](https://github.com/AnotiaWang/awesome-decision-models), which lists about 259 entries, only about 35 of them models (the rest are apps, agent tools, SDKs and demos). Hugging Face has more than 1,000 repos created since 9/15 that match decision/noul/systemone/jev/kev keywords. OpenRouter's `output_modalities=decisions` catalog listed 14 decision models on 10/07 ([OpenRouter API](https://openrouter.ai/api/v1/models?output_modalities=decisions)).

**Who did *not* ship.** No first-party decision model or endpoint was found from:
- Anthropic, Google (Gemini/Vertex), Microsoft/Azure, Meta;
- Mistral, Cohere, xAI, DeepSeek, Qwen/Alibaba;
- Groq, Cerebras, Fireworks, Baseten, Snowflake;
- Not Diamond, Martian.

Google's only touchpoint is a codelab that serves open DiffusionGemma behind a `/v1/systemone` shim ([codelab](https://codelabs.developers.google.com/codelabs/discriminative-models)). AWS's entry is an open-weight Strands Labs model, not a Bedrock service. Qwen has no first-party product, yet it is the base model under most open entrants: Kev, Clef, pplx-decider, Tev1, Nimble, Jeeves, Jeff, Strands and vLLM-SR.

### The wire-format standard

The most consequential development is not a model but an interface. Within about 2.5 weeks, TypeSafe's `/v1/systemone` contract was adopted in four groups:
- **Open models:** Kev, Clef, Laya, lev, decider-2b, StandardOne, Jeeves.
- **Runtimes:** Ollama 0.35 on 9/29 and llama.cpp on 10/2.
- **Hosted endpoints:** meraGPT, OpenRouter's passthrough `POST /api/v1/systemone`, Vercel AI Gateway.
- **Platform features:** Databricks `ai_decide`.

OpenRouter also exposes its own `POST /api/alpha/decisions` ([OpenRouter guide](https://openrouter.ai/docs/guides/community/jev)). Simon Willison noted that OpenAI's `/v1/decisions` path may become a second de facto standard ([HN](https://news.ycombinator.com/item?id=49985035)).

TypeSafe has published no position on clones, a spec license, or trademark. Its Master Customer Agreement bars *customers* from using the service to build "a similar or competing product" or to "train a model to imitate the output" ([MCA](https://typesafe.ai/legal/mca)). Kev states that no Jev outputs were used in training.

The practical effect for buyers: **switching cost between System One providers is close to zero**. Change a base URL and a model name, and remember that Clef rejects `jev-latest` with error 5006 ([flaviocopes](https://flaviocopes.com/clef/)).

---

## Benchmarks: What Is Published and Who to Believe

The benchmark picture is messy for three reasons:
1. **No neutral authority.** There is no Artificial Analysis or LMArena decision board. A community-run Hugging Face index fills the gap.
2. **TypeSafe declined to publish public benchmark numbers at all.**
3. **Each vendor uses a different suite.** Cross-vendor comparisons are only valid where one party ran everyone on the same harness.

### Vendor-reported evidence

**TypeSafe: workflow evals.** TypeSafe's only quantitative benchmark has four workflows ([evals.typesafe.ai](https://evals.typesafe.ai/)). Its "accuracy" is **agreement with the averaged answers of GPT-6 Astra and Claude Fable 5.1** at high thinking, not human ground truth. The launch post admits that this "biases answers towards OpenAI and Anthropic's models" and that the workflows were authored in-house.

| Model | Mean accuracy (agreement) | Cost per case | Seconds per case |
|---|---|---|---|
| Jev | 67.8% | $0.0004 | 0.4 s |
| GPT Sol | 74.1% | $0.0836 | 23.3 s |
| Opus 5 | 73.1% | $0.1761 | 37.8 s |
| GPT Terra | 67.9% | $0.0304 | 10.1 s |
| Sonnet 5 | 67.8% | $0.1174 | 78.1 s |
| GPT Luna | 66.8% | $0.0033 | 12.9 s |
| Haiku 4.5 | 53.6% | $0.0195 | 12.5 s |

The headline "193.6x faster, 444.6x cheaper" comes from this eval, and TypeSafe says the multiples are "on the higher end of real world gains." Kev's maintainer dropped the suite as a release gate because "on 89 questions it cannot tell checkpoints apart" ([Kev README](https://github.com/jaredpalmer/kev)). The homepage's own demo run implies about 75x faster and about 171x cheaper, not the headline figures. An OpenChamber analysis of 12,759 launch tweets, reported by InfoQ, found a median user-reported speedup of **7x** and a median cost saving of **30x** ([InfoQ](https://infoq.com/news/2026/10/typesafe-ai-jev-released)).

**Cloudflare: a curated 10.** The Clef blog's table was "shortlisted" as benchmarks "important for decision-making," a loose criterion; elsewhere the blog refers to 43 evaluations. All figures are vendor-reported; the best in each row is in bold.

| Benchmark (metric) | Clef | Clef-flash | Jev | DiffusionGemma Jev | Kev 9B | Laya |
|---|---|---|---|---|---|---|
| BFCL (case exact) | 98.47 | **98.76** | 95.75 | 96.52 | 94.51 | 38.13 |
| ToolRet (nDCG@10) | **69.19** | 66.43 | 65.28 | 61.21 | 64.26 | 12.69 |
| API-Bank (acc) | 91.93 | **93.11** | 88.19 | 83.66 | 56.30 | 11.41 |
| Home appliances (case exact) | 82.95 | **97.73** | 52.27 | 42.05 | 25.00 | 0.00 |
| When2Call (acc) | 72.37 | 65.58 | **80.97** | 75.44 | 49.62 | 11.94 |
| BANKING77 (macro-F1) | **94.20** | 90.93 | 79.74 | 74.28 | 84.83 | 14.29 |
| CLINC150+OOS (macro-F1) | **97.43** | 66.77 | 89.27 | 83.49 | 79.03 | 3.19 |
| BRIGHT (nDCG@10) | 45.91 | 39.26 | **47.52** | 42.94 | 38.53 | 19.90 |
| Amazon ESCI (macro-F1) | **57.48** | 57.39 | 55.21 | 53.37 | 49.22 | 24.40 |
| PhishNChips (acc) | 79.60 | 75.05 | 62.55 | **85.35** | 50.75 | 50.15 |

Source: [Cloudflare blog](https://blog.cloudflare.com/clef-decision-models/).

How to read the Cloudflare claims:
- **"Leads 7 of 10"** (changelog) counts the Clef *family*: Clef wins 4 rows and Clef-flash 3.
- **The omitted benchmarks cut both ways.** Of the 26 omitted benchmarks with Clef scores, Clef beats Jev on 17, including GSM8K, MuSR, CRUXEval and CLadder, and the two tie on the Knowledge area overall (0.512 vs 0.514). But Jev's largest leads were all left out:

  | Benchmark | Clef | Jev |
  |---|---|---|
  | GPQA Diamond | 48.0 | **78.3** |
  | MMLU-Pro | 65.9 | **82.7** |
  | BBH | 73.7 | **92.9** |
  | HoVer (retrieval) | 65.2 | **72.9** |

- **"Beats Jev in 3 of 4 workflows"**: Cloudflare's Jev column is identical to TypeSafe's published figures on [evals.typesafe.ai](https://evals.typesafe.ai/), which suggests the numbers were reused rather than re-run (our inference). Two of the margins are 0.3 and 1.2 points, and the rows mix "exact action" and "primary action" metrics ([leaderboard JSON](https://clef-evals.workers-ai-mle.workers.dev/data/leaderboard.json); [Clef card](https://huggingface.co/Cloudflare/clef)).

**Kev: the most rigorous vendor evals.** Palmer's harness uses locked test splits, paired bootstrap CIs, Brier and ECE, confident-error rates and coverage at a fixed error budget, and it publishes negative results ([README](https://github.com/jaredpalmer/kev); [release notes](https://github.com/jaredpalmer/kev/releases/tag/kev-1.0)).

| Measure | Kev-0.8B | Kev-4B | Kev-9B | Kev-27B | Jev |
|---|---|---|---|---|---|
| Held-out breadth-v1 index (chance-corrected) | 23.3 | 38.0 | 41.0 | 52.3 | 54.0 |
| New-source test accuracy / Brier (shipped temperature) | .697 / .397 | .838 / .224 | .852 / .199 | .889 / .154 | .857 / .211 (dev only) |
| MMLU-Pro | .230 | .565 | .590 | .675 | .840 |
| Share of decisions automatable at 5% error | .14 | .52-.69 (4B-27B) | | | .70 |

Palmer is candid that most of Kev's gains are in-distribution, and that the v2 checkpoints were re-selected after earlier dev reads, so the test margins are "optimistic."

**Perplexity** claims 85.71% for pplx-decider-v1-27b against 84.51% for Jev across an 11-benchmark panel. Jev leads on WinoGrande, JudgeBench, BBH, JevBench-hard, Belebele and TruthfulQA ([HF card](https://huggingface.co/perplexity-ai/pplx-decider-v1-27b)). Watch for secondary misreporting: aiweekly printed the WinoGrande and BBH figures backwards.

**OpenAI has published no accuracy or calibration benchmark** for the Decisions API. The docs claim only "about 10x faster than the Responses API." The 150 ms vs 1.6 s comparison appears in a chart reproduced by [The Decoder](https://the-decoder.com/openai-expands-codex-and-its-api-at-devday-with-security-scans-a-decisions-api-and-ultrafast/). Its baseline is GPT-6 Luna through "the regular API," and no conditions are stated.

### The community Decision Index: the closest thing to a neutral board

The **Jev Decision Index** is a community Hugging Face Space ([multimodalart/jev-decision-index](https://huggingface.co/spaces/multimodalart/jev-decision-index)) run on one RTX PRO 6000. It scores 100 times a weighted mean of five areas:

| Area | Weight |
|---|---|
| Knowledge | 0.2585 |
| Language | 0.2585 |
| Retrieval | 0.2002 |
| Tools | 0.1828 |
| Arts | 0.10 |

Two editions matter, and their scores are **not comparable to each other**:
- **Edition 0.2.1** (upstream board generated 2026-09-28 with no Clef entry; Cloudflare's mirror, dated 2026-10-01, adds the self-reported Clef rows):
  - Clef 61.21, self-reported, 36/38 benchmarks, no HLE or iSarcasmEval;
  - Jev 57.91, community-run on all 38;
  - Surogate Rune 26B-A4B 57.44, Decider-chat Gemma-4-31B 57.33, Clef-flash 57.07;
  - Kev 9B 38.48, Laya 6.04.
  - Jev's ECE is 0.074; Clef has no ECE listed.
- **Edition 0.3** ("balanced skill", generated 2026-10-07, 114 models):

  | Rank | Model | Score |
  |---|---|---|
  | #1 | **Perplexity Decider v1.1 27B** | **62.75** |
  | #3 (statistically tied for #2) | Jev 1.13 | 60.11 |
  | #6 | Kev-27B | 58.78 |
  | | GEV-26B | 56.17 |
  | | JEV-27B | 55.64 |
  | | **Clef** | **53.08** |
  | | Clef-flash | 47.61 |
  | | Kev 9B v2 | 43.27 |
  | | Liquid d1-3B | 40.08 |
  | | Kev 4B ("r10" entry) | 39.50 |
  | | Tev1-4B | 34.14 |
  | | Kev 0.8B ("r15" entry) | 13.66 |
  | | Laya (76% item coverage) | 4.43 |

Within edition 0.3, scored on a common harness, **Jev outranks Clef by about 7 points** overall. That reverses the launch-day framing, with one important caveat: the gap comes from the index's private splits. On the public-benchmark component, Clef leads Jev 61.71 to 57.96. Edition 0.3 also publishes Clef calibration (ECE 0.0395, Brier 0.306). The board is volunteer-run, its panel is mostly public datasets, which raises contamination risk, and Jev's hosted answers drift between runs. Treat it as the best available comparison, not ground truth.

### Independent head-to-heads

| Study | What it tested | Headline result |
|---|---|---|
| [nicia-ai admission eval](https://github.com/nicia-ai/admission-decision-eval) (10/01-10/06) | 85 knowledge-base admission cases, original and reversed order | Jev and Kev-27B: 0 decisions changed by order; Clef 2; GPT-6 Luna 8; Kev-9B 9. Jev p50 92-167 ms vs Clef 628-717 ms. Cost per pass: Jev $0.008, Clef-flash $0.015, GPT-6 Luna $0.017, Clef $0.040. |
| [Arize decision bracket](https://arize.com/blog/decision-model-benchmark/) (Oct) | RAGTruth, Phoenix evaluators, 52 routing cases, calibration on 655 | Jev 85.5% / calibration error 0.023 / 0.08 s; Clef 85.2% / 0.062 / 0.50 s; Liquid d1 84.8% / 0.051 / 0.20 s; OpenAI 81.5% / 0.042 / 0.16 s; Kev 9B 76.8% / 0.055. Routing 50/49/48/48 (Clef/Jev/OpenAI/Kev): within noise. |
| [Arize judge benchmark](https://arize.com/blog/jev-llm-judge-benchmark/) | 23,325 hallucination judgments | Tuned Jev 87% = Opus 5 87%, at $0.05 vs $14.30 per 1,000. At the default 0.5 cutoff, Jev 76% vs 83%. |
| [LangWatch](https://langwatch.ai/compare/jev-vs-llm) ("10/01" release label) | 11 public tasks | Opus 5.5 84.5%, Gemini 3.8 Flash 84.0%, GPT-6.1 Sol 83.4%, Sonnet 5.5 82.8%, **Jev 81.0%**, Terra 80.9%, Luna 80.4%, Haiku 4.5 79.3%. Jev led only on prompt injection. |
| [LiteLLM auto-router](https://docs.litellm.ai/blog/jev-auto-router-benchmark) (09/20) | 80 cases x 3, four-tier routing | Jev 95.0% vs Haiku 4.5 73.75% agreement with the authors' own tier labels; p50 127 vs 688 ms; 96% lower cost |
| [DecideBench v1.1](https://github.com/choyiny/decidebench) (09/28-30) | 400 contrastive items | Jev 98.0% at $32.26/M tasks; Clef 27B 94.8% at $130.85; DeepSeek-V4-Flash 99.8% at $197.28; Kev-4B 40% on claim_support |
| [OpenRouter triage](https://openrouter.ai/blog/tutorials/jev-vs-llm-when-to-use-each/) | 60 support tickets | Jev 98.3%, Luna 98.3%, Opus 100%; $0.0248 vs $0.0921 vs $2.88 per 1,000 |
| [Red Hat guardrails](https://developers.redhat.com/articles/2026/10/02/benchmarking-ai-decision-models-against-traditional-guardrails) (10/02) | Prompt injection, content safety | Injection: Qwen3.6-35B judge 89.31%, DeBERTa 89.01% (54 ms), Jev 86.35% (348 ms). Jev first on content safety (86.20%). "Did not find that decision models produced faster, cheaper, or higher-quality answers." |
| [Open-Jev](https://zefan-cai.github.io/open-jev/benchmarks/) | JevBench subset, TREC-DL retrieval | Jev 86.58% vs GPT-5.6 Luna 89.18%; **TREC-DL nDCG@10 0.276 vs BM25 0.506 (DL19; DL20 0.191 vs 0.480)**: Jev is a poor first-stage retriever |
| [Towards Data Science](https://towardsdatascience.com/a-new-kind-of-model-for-ai-decision-making/) | BANKING77 77-way intent | Jev 79.0% vs Terra 83.9% vs Luna 86.2% |
| [Cisco](https://blogs.cisco.com/ai/jev-decision-models-on-trial) (10/05) | Multi-turn safety | Recall at 0.5% FPR: Cisco 1B encoder 61%, Jev 34% |
| [arXiv 2609.24574](https://arxiv.org/abs/2609.24574) | 15 social-science annotation tasks | 44x median cost advantage; trails best LLM on 14 of 15 (median -11.6 macro-F1); items above 0.9 confidence only 81.5% accurate (median across tasks) |

**What the independent evidence agrees on:**
1. Jev has the best caller-side latency and the most stable calibration of the hosted entrants.
2. Decision models match LLMs on narrow triage, routing and judging once thresholds are tuned, and trail frontier LLMs on nuanced, knowledge-heavy or reasoning-heavy tasks.
3. Purpose-trained small classifiers still beat them on their home task.
4. Option order and question wording move results for several entrants, with large effects for some. Liquid d1's AUC fell from 0.92 to 0.17 when the hallucination question was negated (Arize), and GPT-6 Luna changed 8 of 85 decisions under reordering (nicia-ai).

### The latency contradiction, resolved

| Source | Jev p50 | Clef p50 | Clef-flash p50 | OpenAI p50 | Method |
|---|---|---|---|---|---|
| TypeSafe | 70-500 ms range | | | | End to end from West Coast laptops |
| Cloudflare blog | 524.1 ms | 209.3 ms | 38.8 ms | | Jev: HTTPS round trip. Clef: on-GPU, single process. **Self-labeled "not comparable"** |
| nicia-ai | 92-167 ms | 628-717 ms | 229-533 ms | 168-171 ms | Client round trip, 1 in flight |
| Arize | 80 ms | 500 ms | | 160 ms | Client |
| [OpenRouter model page](https://openrouter.ai/typesafe/jev-1.13) | 160 ms | | | | Proxy round trip, observed 10/07 |
| [OpenRouter triage test](https://openrouter.ai/blog/tutorials/jev-vs-llm-when-to-use-each/) | 194 ms | | | | 60-ticket test |
| LiteLLM | 127 ms | | | | Client |
| flaviocopes (Italy) | | 524-726 ms | 191-205 ms | | REST |
| DecideBench | 639 ms | 811 ms | | | Client |
| [HN user](https://news.ycombinator.com/item?id=49985095) (beta day) | | | | 346 ms (p95 860) | Via OpenRouter; anecdotal, under 600 calls; same tester found OpenAI slower than Jev at ~3.1x the cost |

Cloudflare's "13x" (524.1/38.8) and "2.5x" (524.1/209.3) appear only in its changelog. They divide a network round trip by GPU time, and Cloudflare's own data file says so. **For a developer calling hosted APIs, Jev is the fastest major entrant, OpenAI is usually next (160-171 ms in two tests, slower in one anecdotal OpenRouter test), and Clef is the slowest.** Clef's speed advantage only applies if you self-host it next to your workload.

---

## Pricing and Cost Economics

### List prices (2026-10-07)

| Entrant | Input $/M tokens | Output | Free tier | Source |
|---|---|---|---|---|
| Jev (TypeSafe direct) | **0.042** | Free | None published | [V](https://docs.typesafe.ai/models.md) |
| Jev via OpenRouter | 0.042 (+5.5% credit fee) | Free | | [3P](https://openrouter.ai/typesafe/jev-1.13) |
| Kev-4B via OpenRouter (SiliconFlow, fp8) | 0.042 | Free | | [3P](https://openrouter.ai/api/v1/models/jaredpalmer/kev-4b/endpoints) |
| OpenAI Decisions (`gpt-6-luna`) | **0.10** | Free (no output or cache charges) | | [V](https://developers.openai.com/api/docs/guides/decisions) |
| Clef-flash (Workers AI) | **0.09** (8,182 neurons) | Not listed (0 reported) | 10,000 neurons/day | [V](https://developers.cloudflare.com/workers-ai/platform/pricing/) |
| Clef (Workers AI) | **0.24** (21,818 neurons) | Not listed (0 reported) | 10,000 neurons/day | [V](https://developers.cloudflare.com/workers-ai/platform/pricing/) |
| Perplexity Decider v1.1 via OpenRouter | 0.02 | Free | | [3P](https://openrouter.ai/api/v1/models?output_modalities=decisions) (listed 10/07; provisional) |
| Liquid d1 via OpenRouter | 0.04 | Free | | [3P](https://openrouter.ai/api/v1/models?output_modalities=decisions) |
| Together Tev1-4B via OpenRouter | 0.042 | Free | | [3P](https://openrouter.ai/api/v1/models?output_modalities=decisions) |
| Respan Span-01 | 0.02 | Free | Lite tier free | [V](https://www.respan.ai/blog/introducing-span-1) |
| Upstage Solar Decide | 0.05 or 0.10 (conflicting) | | | [S] |
| Inception Mercury Decide | Free on OpenRouter | | | [3P](https://systemonemodels.org/) |
| *Baseline:* GPT-6 Luna | 0.10 | 0.50 | | [V](https://developers.openai.com/api/docs/pricing) |
| *Baseline:* Claude Haiku 5.5 (≤100K prompt) | 0.10 | 0.50 | | [V](https://platform.claude.com/docs/en/about-claude/pricing) |
| *Baseline:* Gemini 3.8 Flash | 0.75 (1.50 from 2027-01-01) | 3.75 | | [V](https://ai.google.dev/gemini-api/docs/pricing) |

Every hosted decision model bills **input only**. OpenAI matched this when it priced Decisions at Luna's normal input rate with output set to zero. That is the strongest signal that input-only billing is now the category norm.

### Normalized cost per 1,000 decisions

**Reference request:** a 1,000-token state plus four ~50-token questions, or 1,200 billable input tokens per call. "1,000 calls" is 4,000 answers. For decision models, cost per 1,000 calls is 1.2M tokens times the price per million tokens. Our arithmetic:

| Option | $ per 1,000 calls | Arithmetic |
|---|---|---|
| Perplexity Decider v1.1 (OpenRouter, provisional) | ~$0.025 | 1.2 x 0.02 x 1.055 |
| Jev (direct) | **$0.050** | 1.2 x 0.042 |
| Jev / Kev-4B / Tev1 via OpenRouter | $0.053 | 1.2 x 0.042 x 1.055 |
| Liquid d1 (OpenRouter) | ~$0.051 | 1.2 x 0.04 x 1.055 |
| Clef-flash | $0.108 | 1.2 x 0.09 |
| **OpenAI Decisions** | **$0.120** | 1.2 x 0.10 |
| Clef | $0.288 | 1.2 x 0.24 |
| Self-hosted Kev-0.8B, Modal L4 ($0.80/h, 62.8 req/s) | ~$0.0035 | Best-case floor |
| Self-hosted Kev-4B, Modal H100 ($3.95/h, 100.8 req/s) | ~$0.011 | Best-case floor |
| Self-hosted Kev-27B, Modal B200 ($6.25/h, 44.2 req/s) | ~$0.039 | Best-case floor |

**The same job on an LLM with structured output.** Assume 1,500 input tokens (adding ~300 tokens of system prompt and schema) and ~60 output tokens.
- **Scenario A:** no reasoning.
- **Scenario B:** about 500 extra reasoning tokens. Luna's default reasoning effort is `medium`.

| Model | A: no reasoning | B: +500 reasoning tokens |
|---|---|---|
| GPT-6 Luna / Claude Haiku 5.5 | $0.18 | $0.43 |
| GPT-6 Luna / Haiku 5.5, Batch | $0.09 | $0.215 |
| Gemini 3.5 Flash-Lite | $0.60 | $1.85 |
| Gemini 3.8 Flash (through 2026) | $1.35 | $3.23 |

**What the numbers say:**
- **Against the cheapest frontier LLMs with no reasoning, Jev is ~3.6x cheaper.** The gap is ~8.5x when the LLM reasons and ~27x against Gemini 3.8 Flash.
- **OpenAI Decisions is only 1.5x cheaper than calling Luna normally**, because it charges Luna's own input rate. Its pitch is latency and probabilities, not price.
- **Batch LLM calls nearly close the gap.** One replication found "little cost advantage" over batched Luna or local open-weight models ([arXiv 2610.06625](https://arxiv.org/html/2610.06625v1); snippet only).
- **Clef is the most expensive hosted decision model:** 5.7x Jev's price for Clef and 2.1x for Clef-flash.

**Two caveats on these numbers:**
1. **No vendor documents whether the state is billed once per request or once per question.** If it were billed once per question (4 x 1,050 tokens), Jev would rise to $0.176, Clef-flash to $0.378 and Clef to $1.008 per 1,000 calls.
2. **Prices are early-access prices.** TypeSafe says "we can't prove it isn't subsidized" and expects prices to "go down, not up" ([launch post](https://typesafe.ai/blog/introducing-system-one-models-and-jev)).

### Where the economics actually bite

Real-world numbers are framed per workload, not per token:
- **Support triage (OpenRouter):** at 40k tickets a month, Jev costs about $1 against about $115 for a frontier LLM.
- **LLM-as-judge (Arize):** $0.05 against $14.30 per 1,000 judgments.

The big savings come from replacing *expensive* models (Opus- or Sol-class judges, reasoning models) on high-volume, narrow decisions, not from replacing Luna or Haiku.

---

## Latency, Context Limits, and Deployment

| Entrant | Context | Inputs | Deployment | Self-host hardware | Regions / notes |
|---|---|---|---|---|---|
| Jev 1.13 | 64k (state + all questions); 32k (state + longest question); OpenRouter lists 32,000 | Text/JSON | Hosted API; Vercel AI Gateway; OpenRouter | None (weights not released) | West Coast; 100K tok/s, 80 req/s limits ("can change without notice") |
| Clef | 65,536 (HF reference code defaults to 16,384) | Text/JSON + up to 4 images | Workers AI; HF weights; Ollama | 27B BF16, tested on a single H200 | Cloudflare edge GPUs; long state truncated rather than rejected |
| Clef-flash | 65,536 | Text/JSON + images | Workers AI; HF weights | 9B BF16 | |
| Kev-0.8B / 4B / 9B | Validated 8,192; served 65,536 + 8,192 per question | Text | Self-host (CUDA, MLX); Kev-4B on OpenRouter (8K, fp8) | 4 GB GPU / L40S-H100 / ~17 GB | Kev-4B on M5 Mac: 721 ms for 5 questions (136 ms cached) |
| Kev-27B | 65,536 validated | Text | Self-host | ~66 GB bf16 (B200/H200/H100-80GB); 64k state peaks at 87 GB | 44.2 req/s on B200 |
| OpenAI Decisions | Not published (long-context multipliers mentioned) | Text + inline base64 images (no URLs or file IDs) | OpenAI API; Vercel AI Gateway (text only) | None | US/EU data residency; ZDR/HIPAA eligible |
| Perplexity Decider v1.1 | 262,144 (OpenRouter) | Text + images | Open weights; OpenRouter | 27B | |
| Upstage Solar Decide | 512K-524K | Text | Hosted | | |
| Liquid d1 | 65,536 (OpenRouter) vs 32,000 (other source) | Text/JSON/images (d1-3B) | Hosted + open 3B / 600M | Small | |

Sources: [TypeSafe Models](https://docs.typesafe.ai/models.md), [Workers AI Clef](https://developers.cloudflare.com/workers-ai/models/clef/), [Kev README](https://github.com/jaredpalmer/kev), [kev-27b card](https://huggingface.co/jaredpalmer/kev-27b), [OpenAI guide](https://developers.openai.com/api/docs/guides/decisions), [OpenRouter decisions catalog](https://openrouter.ai/api/v1/models?output_modalities=decisions).

**Context is not the same as validated context.** Kev validates its three small models only up to 8k: at 16k, Kev-9B's measured CUAD drop is 1.4 pp, but the confidence interval [-3.7, +0.9] cannot rule out a 3-point loss. Kev-9B on CUAD goes from 0.850 at 8k to 0.801 at 64k. Kev-27B v2 is slightly *worse* than v1 on the locked out-of-domain test (0.889 vs 0.896) and much worse calibrated on long contracts, with ECE 0.053 against 0.007. Vendors that quote only a maximum window, which is all of them except Kev, give no equivalent quality guarantee.

**Edge and local options:**
- **Open weights** make Clef, Kev, pplx-decider, Strands Decider, Laya and others deployable on-prem.
- **Runtimes:** Ollama 0.35 serves decision models locally; Bespoke Nimble runs at 91 ms per decision on an M5 Max ([Ollama](https://ollama.com/blog/ollama-now-supports-jev-style-decision-models)). llama.cpp supports models from 144M (Julia-1) to 27B (Clef).
- **Small models:** Strands Decider 2B runs at a ~115 ms p50 on an RTX 3090 ([Strands](https://strandsagents.com/blog/introducing-strands-decider/)).
- **Gap:** no hosted decision model publishes an SLA.

---

## Use Cases and Real-World Adoption

### Adoption signals

- **Vercel AI Gateway** (vendor-reported by the hosting partner, 2026-09-18):
  - ~13% of paid teams used Jev within 24 hours and 10% within 18 hours.
  - That is about 2x the GPT-5.6 family and more than 6x Fable 5.1.
  - Vercel calls Jev "the fastest-adopted model in gateway history" ([Vercel](https://vercel.com/blog/ai-gateway-jev-model-launch)).
  - This counts teams that tried it, not request volume or retention.
- **Integrations shipped within two weeks:**
  - LangChain `langchain-typesafe`, with `ModelRouterMiddleware` and the `AutoModeMiddleware` tool-call gate, 9/17 ([LangChain](https://www.langchain.com/blog/building-a-harness-with-jev)).
  - Vercel AI SDK `experimental_evaluate` ([changelog](https://vercel.com/changelog/ai-gateway-now-supports-typesafe-clients-and-an-http-api-for-jev)).
  - Pydantic AI 2.50.0 `DecisionModel` ([Pydantic](https://pydantic.dev/articles/jev-pydantic-ai-live-view)).
  - An n8n routing node, free on n8n Cloud until 10/10 ([n8n](https://community.n8n.io/t/typesafes-jev-is-now-in-n8n-free-on-cloud-via-gateway-credits-until-october-10/317957)).
  - The OpenRouter Decisions endpoint.
  - Not found: LlamaIndex, Zapier or Activepieces integrations.
- **Downloads:**
  - Clef: 9,513 HF downloads in the last month and about 7,260 Ollama downloads.
  - Clef-flash: 15,722 HF downloads in the last month.
  - Kev-4B: 19,033 HF downloads.

### Named users and case studies

**No entrant has published a named customer case study with production before/after metrics.** TypeSafe lists no customers. Cloudflare names none and asks for design partners. OpenAI named no launch customers for Decisions. The best evidence comes from integrators:

- **Browserbase Stagehand:** in early testing, `act()` median fell from **1.97 s to 0.46 s** with Jev choosing the action, with LLM fallback below 0.7 confidence ([LangChain](https://www.langchain.com/blog/building-prod-with-jev-and-langgraph)).
- **Litigation-discovery demo (LangChain):** Jev was 5-6x faster than Sonnet-as-judge on page-level responsiveness, PII and privilege classification.
- **Cloudflare Threat Intelligence (internal):** Clef plus Browser Run classifies a domain in 2.2 s, against 4.7 s for gpt-oss-120b, which returned only two categories ([Cloudflare](https://blog.cloudflare.com/clef-decision-models/)). Planned internal uses are Trust & Safety, support triage and Bot Management.
- **Vercel:** its eve agent framework uses Jev as the default evaluation model.
- **Mentioned by name, with no numbers:** Jarrod Watts (trading agent), Ryan Vogel (email triage) and Bryo (email classification).

### Canonical patterns, and who wins each

| Pattern | Evidence | Best fit |
|---|---|---|
| **Agent routing / next-action selection** | Arize routing 50/49/48/48 (Clef/Jev/OpenAI/Kev), within noise; LiteLLM Jev 95% vs Haiku 74%; Stagehand latency drop | Jev (lowest latency, LangChain/Vercel middleware); Clef if images matter |
| **Support-ticket triage** | OpenRouter: Jev 98.3% vs Opus 100% at 1/116th the cost | Jev; Perplexity Decider or Kev for self-host |
| **LLM-as-judge replacement** | Arize: tuned Jev = Opus 5 on hallucination detection; escalating low-confidence cases added under 1 pt | Jev; **must tune thresholds** (default 0.5 costs ~11 pts) |
| **Moderation / guardrails / injection screening** | Jev 40/40 on OpenRouter's injection test (Opus also 40/40); but trails DeBERTa and LLM judge (Red Hat) and Cisco's 1B encoder | Mixed: a purpose-trained classifier often wins |
| **Tool-call gating** | LangChain `AutoModeMiddleware`; no accuracy published | Promising, unmeasured |
| **Re-ranking** | TypeSafe cookbook: CLERC top-1 5% to 18%, top-10 38% to 62% for $0.0645 / 1,200 calls ([cookbook](https://docs.typesafe.ai/cookbooks/rerank_typesafe.md)); but TREC-DL first-stage retrieval fails (0.28 vs BM25 0.51) | Second-stage re-ranking only, after BM25/vector retrieval |
| **Dedupe / record matching** | Claimed; no measurements found | Unproven |
| **Image classification** | Clef (4 images); OpenAI Decisions (inline images); Jev text-only | Clef or OpenAI |
| **Human-in-the-loop replacement** | No deployment evidence; Cloudflare and LangChain both keep escalation | Confidence-banded escalation, not removal |

### Where decision models lose

- **Nuanced semantic judgments.** Empathy detection ran near chance with high confidence ([arXiv 2609.24574](https://arxiv.org/abs/2609.24574)).
- **Arithmetic, counting, dates, indirection and double negatives.** TypeSafe's own jaggedness page lists these.
- **First-stage retrieval** over large corpora.
- **Any task that needs written reasoning or an explanation.**
- **Fixed-label tasks with training data**, where fine-tuned encoders win.

---

## Head-to-Head Verdicts

| Category | Winner | Runner-up | Why |
|---|---|---|---|
| **Best overall (hosted, production today)** | **Jev 1.13** | Perplexity Decider v1.1 | Best independent calibration (Arize 0.023), fastest caller-side latency (80-170 ms), cheapest major hosted price ($0.042/M), deepest integrations, top-3 on Decision Index 0.3. Caveats: closed, text-only, early access, single region, unpublished training. |
| **Best leaderboard accuracy** | **Perplexity Decider v1.1 27B** | Jev | #1 on Decision Index 0.3 (62.75 vs 60.11). Open weights, $0.02/M on OpenRouter. Days old; few independent evals yet. |
| **Best value** | **Perplexity Decider v1.1** (if hosted pricing holds) / **Jev** | Kev-4B on OpenRouter | ~$0.025-0.05 per 1,000 decisions. Kev-4B matches Jev's price but ranks much lower on quality. |
| **Best open / local** | **Kev-27B** (most rigorous evals, System One, ~$650 per 27B training run) and **Perplexity Decider v1.1** (highest score) | Clef 27B (vision) | Kev-27B is within 1.7 index points of Jev on held-out data, with zero order sensitivity in nicia-ai. Small-footprint: Kev-4B, Strands Decider 2B, Kev-0.8B (weak). |
| **Best for images / multimodal** | **Clef** | OpenAI Decisions | Up to 4 images, open weights. OpenAI accepts inline images but no URLs. |
| **Best for agent routing** | **Jev** | Clef / OpenAI (tie) | Routing accuracy is a statistical tie; Jev wins on latency and framework support. |
| **Best inside the OpenAI stack** | **OpenAI Decisions API** | | ZDR, HIPAA, US/EU residency, one bill. But 2.4x Jev's price, no published accuracy, measurable order sensitivity. |
| **Best on Cloudflare** | **Clef-flash** | Clef | Edge-native and cheapest on Workers AI. Clef is slower than Jev from the caller's side unless you self-host. |
| **Avoid (for now)** | Laya; Kev-0.8B for routing; Liquid d1 for negated questions | | Laya scores near zero on every independent board despite 5,327 HF likes. Kev-0.8B scores below chance on When2Call. d1's AUC collapses when the question is negated. |

---

## Limitations, Failure Modes, and Security

### "Can't hallucinate" is a type guarantee, not a truth guarantee

TypeSafe's launch copy says Jev "can't hallucinate" and that type errors are "mathematically impossible." On HN, the CEO conceded "it's also possible to be confidently wrong" ([HN](https://news.ycombinator.com/item?id=49717558)). TypeSafe's own System One page says calibration "does not guarantee that an individual answer is correct" ([docs](https://docs.typesafe.ai/concepts/system-one.md)). KDnuggets' restatement is the accurate one: "zero out-of-schema outputs" ([KDnuggets](https://www.kdnuggets.com/what-everyone-is-getting-wrong-about-typesafe-ais-jev)).

### Calibration holds in-distribution and drifts off it

- **Kev-9B, on new sources:**
  - Raw probabilities give confident errors (wrong at p >= 0.9) on **8.2%** of items. The shipped temperature cuts that to **2.4%**, against Jev's **3.7%**, and ECE falls from 0.103 to 0.041 ([README](https://github.com/jaredpalmer/kev)). Quoting 8.2% as Kev's served behaviour is a misreading.
  - On unknowable items, Kev-9B answers at p >= 0.9 0% of the time, against 9% for Jev (Kev-measured).
- **Calibration fit matters.** Kev's PLAN.md says a temperature fitted on easy in-distribution rows "does not transfer" to hard or distant workloads, although a single global temperature does transfer to its new-source test set ([PLAN.md](https://raw.githubusercontent.com/jaredpalmer/kev/main/PLAN.md)). The README adds that a single temperature "never changes which answer wins" ([README](https://github.com/jaredpalmer/kev)).
- **Jev overconfidence on BANKING77:** a pilot cited by Amplitude found 87.4% mean confidence against 75.3% accuracy ([Amplitude](https://amplitude.com/blog/jev-analysis)).
- **High confidence is not high accuracy:** items above 0.9 confidence had a median accuracy of only 81.5% across social-science annotation tasks ([arXiv 2609.24574](https://arxiv.org/abs/2609.24574)).
- **Chained decisions compound errors.** Anthony Maio of Pieces, quoted by Amplitude, argues that calibration of single decisions does not survive chaining in multi-step workflows, because errors are correlated.

### Closed option sets and positional bias

A Choice question distributes all probability across the options you list. TypeSafe's docs advise adding "an `other` or `none of the above` option when the list might not cover every input," and otherwise treat low confidence as the signal. If you forget, the model still picks something. Kev trains on explicit "none of the above" pairs.

TypeSafe's [jaggedness page](https://docs.typesafe.ai/model-jaggedness/jev-1.13.md) lists nine failure modes, each with an "Instead:" workaround, several of which move the logic into code:
1. Literal reading
2. Math and counting
3. Dates
4. Indirection
5. Large noisy state
6. Adversarial content
7. Contradictory criteria
8. **First-option bias**
9. Generation

Order effects across entrants:
- An HN tester ran a marble draw with a true 50% probability. OpenAI gave the red marble 86% when it was listed first and 73% when it was listed last: overconfident in both positions, and order-sensitive ([HN](https://news.ycombinator.com/item?id=49992117)).
- nicia-ai found 8 of 85 Luna decisions and 9 of 85 Kev-9B decisions changed under reversed order, against 0 for Jev and Kev-27B.
- Hume showed that adding an irrelevant option shifts Jev's odds between existing options.

**Keep option sets and order fixed across runs you compare, and permute to test.**

### Prompt injection still works through the state

The state is untrusted text. Typed outputs shrink the blast radius, because an attacker can only push the model toward an allowed option, but they don't close the hole.
- **Check Point:**
  - Results: a section of a due-diligence document controlled by an attacker flipped Jev's verdict in **25 of 27** runs for the strongest attacker, at about **$0.50 per break**.
  - Mitigations: typed input and "ignore embedded instructions" prompts didn't help.
  - Conclusion: "Do not mistake an output format for a security boundary" ([Check Point](https://blog.checkpoint.com/ai-security/jev-is-not-a-language-model-but-it-breaks-like-one-prompt-injection-against-a-typed-decision-model/)).
- **Wu and Lim's 510-case InjecAgent study** found far lower attack-success rates on fresh calls, **1.8% rising to 3.5%** under adaptive attack. Successes were associated with greater attacker control, and, in exploratory analysis, with small decision margins ([arXiv 2609.28613](https://arxiv.org/abs/2609.28613)).

The two studies agree once you separate threat models: injection is cheap when the attacker controls substantive evidence and hard when they can only append instructions. Cloudflare's Clef post does not mention prompt injection.

### The "no human in the loop" claim

Cloudflare wrote that "a human does not necessarily need to be in the loop for agentic decisions anymore." The same post says agents "defer to a human when needed" ([Cloudflare](https://blog.cloudflare.com/clef-decision-models/)). Cloudflare's own changelog and RL interest page say "without a human in the loop," and The Decoder's headline put it as "humans no longer need to be in the loop" ([The Decoder](https://the-decoder.com/cloudflare-says-its-new-clef-model-means-humans-no-longer-need-to-be-in-the-loop-for-ai-agents/)).

The pushback:
- **Armin Ronacher:** the design "delegates the hallucination problem a little bit to the user."
- **Check Point:** no tested system is safe on untrusted input without safeguards.
- **TypeSafe's own MCA:** "CUSTOMER IS RESPONSIBLE FOR INDEPENDENTLY EVALUATING THE OUTPUT."

The defensible reading is *fewer humans per decision, with escalation set by a confidence threshold*.

### Explainability and auditability

System One outputs carry no rationale, which makes debugging hard. Simon Willison calls the design "a regression even further towards black box machine learning systems" where a single number "could conceal all manner of unseen bias" ([Willison](https://simonwillison.net/2026/Sep/21/jev/)). **No bias or fairness evaluation of any decision model was found.** PostHog's Jeeves returns its reasoning, but at about 17 s p90 on an H100, and its own README admits the chains "are not well interpretable" ([Jeeves](https://github.com/PostHog/jeeves)). Explainability and the latency thesis pull against each other.

### Non-determinism and drift

Identical Jev requests drifted by up to 0.12 in probability (nicia-ai). The Decision Index notes that Jev's answers changed on 20 choices between board runs. `jev-latest` can be re-pointed. **Pin a version, and re-run your threshold calibration whenever it changes.**

### Transparency gaps

| Entrant | Gaps |
|---|---|
| Jev | Architecture, parameter count, base model, training data and RLCD method all undisclosed |
| Clef | Training data undisclosed; no Cloudflare-published calibration metrics |
| OpenAI | No accuracy, calibration or architecture data |
| Most clones | Self-reported scores on incompatible suites |

---

## Future Outlook

**Announced or signalled roadmaps:**
- **TypeSafe:** no formal roadmap. The launch post promises "a lot more in the pipeline" and hints at image input "(yet…)". Staff on HN said per-task fine-tuning is possible later.
- **Cloudflare:** fine-tuning starts as a hands-on design-partner service and becomes "a self-serve fine-tuning platform" built on a new "Trainer" component, AI Gateway datasets and RL rewards. No dates or pricing.
- **OpenAI:** GA "in the coming weeks." A companion guide pairs Decisions with GPT-Live voice agents for action selection ([decisions-voice](https://developers.openai.com/api/docs/guides/decisions-voice)).
- **Kev:** Kev 2 will be measured against Kev 1.0. Planned work covers Decision Index submissions, a fix for 64k-state training, and an indirect prompt-injection recognition set. RL not yet tried.

**Trends visible in the data:**
1. **Commoditization.** A month after launch, Jev's price is matched by Kev-4B and Tev1 and undercut by Perplexity ($0.02/M) and Inception (free). In the HN thread on the OpenAI public beta, top comments called it "the nail in the coffin" on whether AI is a commodity market and said running something Jev-like is "pretty trivial" ([HN](https://news.ycombinator.com/item?id=49984025)). On 9/21, John Berryman predicted OpenAI would copy Jev or buy TypeSafe "in short order"; the preview came 8 days later and the public beta 15 days later ([Arcturus Labs](https://arcturus-labs.com/blog/2026/09/21/will-openai-eat-jevs-lunch/)).
2. **The interface is the moat, and it's open.** `/v1/systemone` is the de facto standard; `/v1/decisions` is the challenger. Expect gateways to translate between them.
3. **Fine-tuning and RL on your own traffic** is the next battleground. Cloudflare's RL platform, Kev's `kev-finetune` skill (about $1 per Kev-4B job, CFPB 0.804 to 0.904), and TypeSafe's hint at per-task tuning all point there.
4. **Reasoning-before-deciding** (Jeeves) as an optional primitive, with a heavy latency cost.
5. **Multimodal input** is already table stakes for challengers: Clef, OpenAI, Liquid d1, Intern-Decision, AutoTrust JEV-27B-VL.
6. **Frontier-lab absorption is not guaranteed.** One HN argument: OpenAI's RL-reasoning direction is structurally opposed to no-reasoning decision models ([HN](https://news.ycombinator.com/item?id=49802161)). Anthropic and Google have not entered.

**Open questions:**
- Is Jev's pricing subsidized?
- What is TypeSafe's architecture?
- Will TypeSafe assert any rights over the System One API?
- Does any decision model have measurable demographic bias?
- What does a production SLA look like?
- Will a neutral evaluator (Artificial Analysis, LMArena) launch a decision board?

---

## Uncertainty Ledger

| Claim | Sources disagree | Our resolution |
|---|---|---|
| Category name | Press: "decision models"; TypeSafe: "System One models" | Use the market term, flag the vendor term |
| Jev release date | 9/15 (blog byline) vs 9/16, 9/19 (Google codelab), 9/28 (page metadata/clock widget) | **9/15** |
| Jev latency | 70-500 ms (TypeSafe) vs 524 ms (Cloudflare) vs 59-167 ms (independent) | Cloudflare's figure is a non-comparable round trip; caller p50 is ~80-170 ms |
| Jev context | 32K (OpenRouter, Cloudflare) vs 64k (docs) | 64k per request; 32k for state + longest question |
| Jev speed/cost multiples | 193.6x / 444.6x (headline) vs ~75x / ~171x (homepage demo) vs 40-200x (blog) vs 7x / 30x (user-reported median) | Vendor maximums; expect single-digit to low double-digit speedups |
| Clef "leads 7 of 10" | Changelog wording vs table | The Clef *family* leads 7; Clef alone 4 |
| Clef index lead | 61.21 (self-reported, 36/38) vs 53.08 (Decision Index 0.3, community) | Do not cite Clef as the leaderboard leader |
| Clef "13x faster than Jev" | Changelog vs Cloudflare's own data note vs independent tests | Not supported for hosted use |
| Clef-1.5B | One third-party heading | Does not exist |
| RLCD origin | Cloudflare "developed" it vs TypeSafe-originated | TypeSafe coined RLCD; Cloudflare's is a variant |
| OpenAI status/pricing | "Limited preview, no pricing, 403" vs "public beta, $0.10/M" | Both were true at their dates; **public beta since 10/06** |
| OpenAI "specialized Luna" | Secondary coverage (Crypto Briefing) vs The Decoder ("a version of GPT-6 Luna") vs docs model ID `gpt-6-luna` | Unconfirmed; docs show plain `gpt-6-luna` |
| OpenAI 10x baseline | "Regular API" Luna call (The Decoder chart) vs "Responses API" (docs) | Conditions unstated; likely includes reasoning time |
| Kev release date | 9/17, 9/20, 9/24, 9/25, 10/1 | Staged; each correct for a different event |
| Kev 8.2% | Quoted as Kev's error rate | Raw, uncalibrated 9B figure; served is 2.4% |
| Kev Brier / automation rate | README vs release notes vs blog | Raw vs temperature-scaled; different splits |
| Perplexity release / price | ~10/1 (secondary) vs HF; $0.02 (OpenRouter v1.1) vs $0.04 (secondary) | v1 ~10/1, v1.1 10/5; $0.02 provisional |
| Prompt-injection rate | 93% for Check Point's strongest attacker (56% across all three) vs 1.8-3.5% (arXiv) | Different threat models; both valid |
| Firecrawl "Decisions API vs Jev architecture" post | Appeared in search results; one agent couldn't find it | Treat as secondary; not relied on for any fact |
| TypeSafe waitlist | "No more waitlist" banner (secondary) vs "early access" meta | Unresolved; treat as early access |
| Jev on Workers AI as `typesafe/jev` | Secondary claim | Unconfirmed; not repeated |
| TypeSafe valuation | $200M post (secondary) vs talks at more than $10B (secondary) | Both unconfirmed |

---

## Conclusions and Recommendations

### Key takeaways

1. **Decision models are a real, useful category built from old ingredients.** The novelty is calibrated, typed, zero-shot judgments over runtime options, many per call, at sub-second latency and near-zero output cost.
2. **TypeSafe defined the interface; the market took it.** `/v1/systemone` is a de facto standard, and switching between System One providers costs one URL change.
3. **Jev remains the hosted benchmark to beat** on calibration, caller latency, price and ecosystem. It is no longer the only good option, and on the community index no longer the top scorer.
4. **Cloudflare's launch claims don't survive scrutiny.** Clef's real advantages are open weights and vision, not speed or leaderboard rank.
5. **OpenAI's Decisions API is a convenience and compliance play.** It costs 2.4x Jev, publishes no accuracy data, and shows order sensitivity in early tests.
6. **The open-weight frontier moved fastest.** Perplexity Decider v1.1 and Kev-27B are within about 2 points of, or above, Jev on the community index, and you can run them yourself.
7. **The price advantage over cheap LLMs is single-digit**, about 3.6x against Luna or Haiku. The big savings come from replacing expensive judges and reasoning calls.
8. **Thresholds matter more than model choice.** Tuning cutoffs on your own labels moved Jev 11 points in Arize's judge test.
9. **Security posture is unchanged.** Treat the state as untrusted input; an output schema is not a security boundary.
10. **Nobody has production evidence for removing humans.** Design for confidence-banded escalation.

### Recommendations by audience

- **Teams running LLM-as-judge or high-volume triage today:**
  1. Pilot Jev (or Perplexity Decider via OpenRouter) against your current judge on 200+ labeled examples.
  2. Tune act / confirm / escalate thresholds on your own data.
  3. Route low-confidence items to your existing LLM.

  Expect order-of-magnitude savings against Opus-class judges and roughly 3-4x against Luna or Haiku.
- **Agent builders:**
  - Use a decision model for next-action and tool-gating Choices, with an LLM fallback below ~0.7 confidence, the Stagehand pattern.
  - Keep option order fixed.
  - Never gate an irreversible action on one probability.
- **Regulated or OpenAI-standardized shops:**
  - Start with the OpenAI Decisions API for its compliance perimeter.
  - Benchmark it against Jev on your data; early tests show lower accuracy and more order sensitivity.
- **Self-hosters and edge deployments:**
  - Kev-27B for documented rigor and Perplexity Decider v1.1 for score; Clef if you need images.
  - Validate long-context behaviour beyond 8k for small models.
- **Builders with a fixed label set and training data:**
  - Benchmark a fine-tuned ModernBERT or DeBERTa first; it may win on both cost and accuracy.

### What to watch next

- TypeSafe's first public benchmark numbers or architecture disclosure.
- OpenAI Decisions GA, and any accuracy or calibration data.
- Cloudflare's RL platform pricing.
- Whether a neutral evaluator launches a decision-model board.
- Perplexity Decider independent evals.
- Any TypeSafe move on System One API rights.
- The first named production case study with before/after metrics.

---
## Sources

113 unique URLs are cited inline above. The full research corpus (200+ URLs, with per-source annotations) is in `research/` and `data/sources.csv`.

### TypeSafe / Jev (primary)

1. [TypeSafe launch post](https://typesafe.ai/blog/introducing-system-one-models-and-jev)
2. [TypeSafe MCA](https://typesafe.ai/legal/mca)
3. [team page](https://typesafe.ai/team)
4. [docs](https://docs.typesafe.ai/concepts/system-one.md)
5. [TypeSafe API reference](https://docs.typesafe.ai/api.md)
6. [fan-out](https://docs.typesafe.ai/patterns/fan-out.md)
7. [Confidence](https://docs.typesafe.ai/confidence.md)
8. [TypeSafe Models](https://docs.typesafe.ai/models.md)
9. [evals.typesafe.ai](https://evals.typesafe.ai/)
10. [cookbook](https://docs.typesafe.ai/cookbooks/rerank_typesafe.md)
11. [jaggedness page](https://docs.typesafe.ai/model-jaggedness/jev-1.13.md)

### Cloudflare / Clef (primary)

12. [leaderboard JSON](https://clef-evals.workers-ai-mle.workers.dev/data/leaderboard.json)
13. [Workers AI Clef](https://developers.cloudflare.com/workers-ai/models/clef/)
14. [Cloudflare blog](https://blog.cloudflare.com/clef-decision-models/)
15. [Clef card](https://huggingface.co/Cloudflare/clef)
16. [changelog](https://developers.cloudflare.com/changelog/post/2026-10-01-clef-workers-ai/)
17. [interest form](https://www.cloudflare.com/resource/clef-rl-interest)
18. [vLLM PR 57250](https://github.com/vllm-project/vllm/pull/57250)
19. [V](https://developers.cloudflare.com/workers-ai/platform/pricing/)

### OpenAI Decisions API (primary)

20. [OpenAI guide](https://developers.openai.com/api/docs/guides/decisions)
21. [changelog](https://developers.openai.com/api/docs/changelog)
22. [V](https://developers.openai.com/api/docs/pricing)
23. [decisions-voice](https://developers.openai.com/api/docs/guides/decisions-voice)

### Kev and open-weight models (primary)

24. [Ollama](https://ollama.com/blog/ollama-now-supports-jev-style-decision-models)
25. [llama.cpp](https://huggingface.co/blog/ggml-org/decision-models-in-llamacpp)
26. [Kev README](https://github.com/jaredpalmer/kev)
27. [multimodalart/jev-decision-index](https://huggingface.co/spaces/multimodalart/jev-decision-index)
28. [kev-4b card](https://huggingface.co/jaredpalmer/kev-4b)
29. [HF](https://huggingface.co/togethercomputer/Tev1-4B-experimental)
30. [GitHub](https://github.com/PostHog/jeeves)
31. [OpenRouter](https://openrouter.ai/jaredpalmer/kev-4b)
32. [release notes](https://github.com/jaredpalmer/kev/releases/tag/kev-1.0)
33. [blog](https://jaredpalmer.com/blog/introducing-kev)
34. [V](https://huggingface.co/Mapika/decider-2b)
35. [V](https://huggingface.co/convaiinnovations/laya)
36. [V](https://meragpt.com/docs)
37. [V](https://vllm-sr.ai/blog/decision-models/)
38. [V](https://huggingface.co/autotrust/JEV-27B-VL)
39. [V](https://huggingface.co/fastino/GLiNER2.5-Decide)
40. [V](https://www.respan.ai/blog/introducing-span-1)
41. [V](https://huggingface.co/internlm/Intern-Decision-4B)
42. [V](https://docs.liquid.ai/lfm/models/decision-models)
43. [V](https://huggingface.co/vllm-sr/Decision-2.0-Vega-27B)
44. [V](https://www.databricks.com/blog/introducing-aidecide-make-fast-decisions-your-governed-data)
45. [Strands](https://strandsagents.com/blog/introducing-strands-decider/)
46. [HF card](https://huggingface.co/perplexity-ai/pplx-decider-v1-27b)
47. [V](https://huggingface.co/StandardThinking/StandardOne-8B)
48. [OpenRouter decisions catalog](https://openrouter.ai/api/v1/models?output_modalities=decisions)
49. [OpenRouter guide](https://openrouter.ai/docs/guides/community/jev)
50. [OpenRouter triage](https://openrouter.ai/blog/tutorials/jev-vs-llm-when-to-use-each/)
51. [3P](https://openrouter.ai/typesafe/jev-1.13)
52. [3P](https://openrouter.ai/api/v1/models/jaredpalmer/kev-4b/endpoints)
53. [kev-27b card](https://huggingface.co/jaredpalmer/kev-27b)
54. [PLAN.md](https://raw.githubusercontent.com/jaredpalmer/kev/main/PLAN.md)

### Independent benchmarks and evaluations

55. [nicia-ai admission eval](https://github.com/nicia-ai/admission-decision-eval)
56. [Arize decision bracket](https://arize.com/blog/decision-model-benchmark/)
57. [Arize judge benchmark](https://arize.com/blog/jev-llm-judge-benchmark/)
58. [LangWatch](https://langwatch.ai/compare/jev-vs-llm)
59. [Red Hat guardrails](https://developers.redhat.com/articles/2026/10/02/benchmarking-ai-decision-models-against-traditional-guardrails)
60. [Check Point](https://blog.checkpoint.com/ai-security/jev-is-not-a-language-model-but-it-breaks-like-one-prompt-injection-against-a-typed-decision-model/)
61. [Hume](https://archerhume.com/posts/jevs-architecture-unmasked)
62. [flaviocopes](https://flaviocopes.com/clef/)
63. [LiteLLM auto-router](https://docs.litellm.ai/blog/jev-auto-router-benchmark)
64. [DecideBench v1.1](https://github.com/choyiny/decidebench)
65. [Open-Jev](https://zefan-cai.github.io/open-jev/benchmarks/)
66. [Towards Data Science](https://towardsdatascience.com/a-new-kind-of-model-for-ai-decision-making/)
67. [Cisco](https://blogs.cisco.com/ai/jev-decision-models-on-trial)
68. [arXiv 2609.24574](https://arxiv.org/abs/2609.24574)
69. [arXiv 2610.06625](https://arxiv.org/html/2610.06625v1)
70. [Amplitude](https://amplitude.com/blog/jev-analysis)
71. [arXiv 2609.28613](https://arxiv.org/abs/2609.28613)

### Integrations and adoption

72. [Vercel](https://vercel.com/blog/ai-gateway-jev-model-launch)
73. [LangChain](https://www.langchain.com/blog/building-prod-with-jev-and-langgraph)
74. [LangChain](https://www.langchain.com/blog/building-a-harness-with-jev)
75. [changelog](https://vercel.com/changelog/ai-gateway-now-supports-typesafe-clients-and-an-http-api-for-jev)
76. [Pydantic](https://pydantic.dev/articles/jev-pydantic-ai-live-view)
77. [n8n](https://community.n8n.io/t/typesafes-jev-is-now-in-n8n-free-on-cloud-via-gateway-credits-until-october-10/317957)

### Press, analysis, and commentary

78. [Latent Space](https://www.latent.space/p/jev)
79. [HN](https://news.ycombinator.com/item?id=49717558)
80. [TechStartups](https://techstartups.com/2026/09/16/typesafe-ai-an-ai-startup-founded-by-chatgpt-co-inventor-emerges-from-stealth-with-40m-to-build-ai-thats-100x-faster-and-cheaper/)
81. [cryptobriefing summary](https://cryptobriefing.com/typesafe-ai-billion-dollar-funding-jev-model/)
82. [Willison](https://simonwillison.net/2026/Sep/21/jev/)
83. [Raschka](https://magazine.sebastianraschka.com/p/classifier-history-and-jev)
84. [nobodywho](https://www.nobodywho.ai/posts/jev-in-25-lines/)
85. [HN](https://news.ycombinator.com/item?id=49802161)
86. [TechCrunch](https://techcrunch.com/2026/09/18/a-new-kind-of-ai-model-from-a-chatgpt-inventor-is-thrilling-developers/)
87. [AINews](https://latent.space/p/ainews-here-are-6-clones-of-jev-in)
88. [AINews](https://www.latent.space/p/ainews-openai-devday-2026-dots-61)
89. [runtimewire](https://runtimewire.com/article/typesafe-jev-router-openrouter-launch)
90. [live blog](https://simonwillison.net/2026/Sep/29/openai-devday-2026-live-blog/)
91. [TNS](https://thenewstack.io/openai-decision-api-luna/)
92. [systemonemodels.org](https://systemonemodels.org/)
93. [S](https://cryptobriefing.com/stanford-nvidia-clm-8b-faster-than-jev/)
94. [3P](https://ai-tldr.dev/releases/firelex-jeff/)
95. [awesome-decision-models](https://github.com/AnotiaWang/awesome-decision-models)
96. [HN](https://news.ycombinator.com/item?id=49985035)
97. [InfoQ](https://infoq.com/news/2026/10/typesafe-ai-jev-released)
98. [The Decoder](https://the-decoder.com/openai-expands-codex-and-its-api-at-devday-with-security-scans-a-decisions-api-and-ultrafast/)
99. [KDnuggets](https://www.kdnuggets.com/what-everyone-is-getting-wrong-about-typesafe-ais-jev)
100. [HN](https://news.ycombinator.com/item?id=49992117)
101. [The Decoder](https://the-decoder.com/cloudflare-says-its-new-clef-model-means-humans-no-longer-need-to-be-in-the-loop-for-ai-agents/)
102. [Arcturus Labs](https://arcturus-labs.com/blog/2026/09/21/will-openai-eat-jevs-lunch/)

### Background papers and precursors

103. [RouteLLM](https://lmsys.org/blog/2024-07-01-routellm/)
104. [Outlines](https://arxiv.org/abs/2307.09702)
105. [ModernBERT](https://arxiv.org/abs/2412.13663)
106. [RouteLLM](https://arxiv.org/abs/2406.18665)
107. [InstructGPT](https://arxiv.org/abs/2203.02155)

### Other

108. [codelab](https://codelabs.developers.google.com/codelabs/discriminative-models)
109. [V](https://platform.claude.com/docs/en/about-claude/pricing)
110. [V](https://ai.google.dev/gemini-api/docs/pricing)

### Added during verification

111. [CLM-v0.1-8B model card (Contrastive-LM)](https://huggingface.co/Contrastive-LM/CLM-v0.1-8B)
112. [HN: Decisions API is in public beta](https://news.ycombinator.com/item?id=49984025)
113. [HN: OpenAI Decisions latency test via OpenRouter](https://news.ycombinator.com/item?id=49985095)
