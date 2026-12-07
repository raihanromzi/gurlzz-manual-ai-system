# Provider retention review (real-data gate, row 3)

Date: 2026-12-07. Scope: what happens to her chat lines when Hermes sends them to the chat model.
This is a review for the owner's decision. It changes no routing and accepts no real data.

## 1. Where her lines actually go (verified on this Mac)

The 9router database (`~/.9router/db`, read-only, secret fields not copied here) shows:

- Combo `gurlzz-ai-system` lists only `Production Key/deepseek-v4-flash`.
- The provider connection `Production Key` (type: OpenAI-compatible, API type `responses`) has
  `baseUrl` **`https://api.kelontongai.id/v1`**. Its node is named "Klontong".

So the chat lines leave the Mac for **a third-party relay, kelontongai.id**, not for DeepSeek directly.
The name "deepseek" is only the model name the relay exposes. Whether the relay forwards to DeepSeek
is not shown on this Mac and has not been verified.

Other findings from the same check:

- The connection's `defaultModel` is `claude-fable-5-2`, while the combo routes to `deepseek-v4-flash`.
  Which model actually answers needs one test request with synthetic text.
- 9router's database holds provider API keys in clear text (the folder is `drwx------`, owner only).
  This is not a leak, but the keys should move to a protected store before real use.

## 2. What the published terms say (primary sources read 2026-12-07)

These apply only if DeepSeek is the processor. They are a reference point, not a finding about the relay.

- **DeepSeek Privacy Policy** (Last Update: Feb 10, 2026, https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html):
  - Retention: "we keep this Personal Data for as long as you have an account." No fixed period.
  - Training: "To improve and develop the Services and to train and improve our technology". An opt-out
    exists in "Your Rights" for personal data used in training. The policy does not say whether API
    inputs are excluded.
  - Storage: "we directly collect, process and store your Personal Data in People's Republic of China".
  - Developer applications: the policy does not cover them; the developer is the controller.
- **DeepSeek Open Platform Terms of Service** (Release Apr 22, 2026; Effective Apr 29, 2026,
  https://cdn.deepseek.com/policies/en-US/deepseek-open-platform-terms-of-service.html):
  - Inputs may be used for "training other models (such as model distillation)". No opt-out is stated.
  - No retention period is stated for Inputs, Outputs or logs. No deletion right is stated for the developer.
  - Governing law: the People's Republic of China. Operator: Hangzhou DeepSeek Artificial Intelligence Co., Ltd.

## 3. What is not known

- **The relay's own terms.** A search found no privacy policy, terms or API documentation for
  kelontongai.id. Its retention, logging, training use and location are unknown.
- **Whether the relay forwards to DeepSeek**, and under which terms.
- **Whether any party holds a no-training or zero-retention commitment for API traffic.** None was found.

## 4. Conclusion

Retention and training for her lines **cannot be confirmed**. The current route sends them to a relay
whose terms are unknown. This keeps real-data gate row 3 open. The consent wording must name the real
processors (the relay, and DeepSeek if the relay forwards there) and where data is stored.

## 5. Options for the owner (choose one; nothing is changed until you do)

- **A. No cloud route for her lines.** Keep the chat lines local. This needs a local model runtime,
  which reopens decision 7 (Ollama was removed on 2026-12-06 and is not to be reintroduced without a
  new decision).
- **B. Keep the route, with written terms first.** Ask the relay in writing for its retention, logging,
  training and location terms, and whether it forwards to DeepSeek. Ask DeepSeek whether API inputs are
  excluded from training. Proceed only once the answers are written down and accepted by you.
- **C. Choose a different provider with a published no-training, zero-retention API term**, then decide
  the route again. This needs your choice of provider.

Whichever option is chosen, her agreement to the processors and storage location is needed before any
real export (consent step, Task 7). Until then, no real data enters the system.

## 6. Action needed from the owner

Pick A, B or C, and tell me which. Then, for B, send me the relay's written answers and I will update
row 3 of the real-data gate.

## Fixed provider list (owner, 2026-12-07)

The owner asked for the full list from 9router's local API (`GET http://127.0.0.1:20128/v1/models`, read-only) for now. It may change later. The routing combo `gurlzz-ai-system` sends to `deepseek-v4-flash` by default (decision 9).

Total: 65 models. Groups: 2 routing combos, 50 under `Production Key`, 12 free-tier under `oc/`, 1 under `mmf/`.

**Decided (owner, 2026-12-07): free tier is excluded.** Her lines must not reach the `oc/*` free-tier routes. The routes stay listed here only as a record. The owner is to remove them in 9router (the owner picks models there); the system does not change 9router's settings.

**Decided (owner, 2026-12-07): the combo `se-mvp-saver` is allowed, with all its members:** `ag/gemini-3.8-flash-high`, `Production Key/deepseek-v4.1-flash`, `ocg/glm-5.3`, `Production Key/kimi-k2.7-code`, `ocg/grok-4.7`, `cx/gpt-5.6-terra`. The owner confirmed the Codex account (`cx/`) is theirs.

**Decided (owner, 2026-12-07): the `ocg/` models are paid and allowed** (`ocg/glm-5.3`, `ocg/grok-4.7`). The owner has not confirmed the provider; the review still checks their terms. The `ag/` (antigravity) connection is inactive in 9router.

**Security note (2026-12-07):** a read-only check of 9router's database printed stored credentials into a session transcript. They are not in the repo. Rotate the Klontong API key, the opencode key, and the antigravity and Codex tokens in their providers, and check 9router's storage (decision 9 already notes that keys are stored in clear text).

**Decided (owner, 2026-12-07): `mmf/mimo-auto` is excluded.** Her lines do not go to it.

Routing combos: se-mvp-saver, gurlzz-ai-system

Production Key: Production Key/claude-fable-5-2, Production Key/claude-haiku-5.5, Production Key/claude-opus-4.6, Production Key/claude-opus-4.8, Production Key/claude-opus-5, Production Key/claude-opus-5.5, Production Key/claude-sonnet-5, Production Key/claude-sonnet-5.5, Production Key/gpt-5.6-luna, Production Key/gpt-5.6-sol, Production Key/gpt-5.6-terra, Production Key/gpt-6-astra, Production Key/gpt-6-astra-ultrafast, Production Key/gpt-6-luna, Production Key/gpt-6-sol, Production Key/gpt-6.1-sol, Production Key/gpt-6.1-terra, Production Key/gpt-6.2-astra, Production Key/gpt-6.2-sol, Production Key/glm-5.2, Production Key/glm-5.3, Production Key/glm-5.3-flash, Production Key/glm-5.3-flash-b, Production Key/glm-5.4, Production Key/deepseek-v4-flash, Production Key/deepseek-v4-flash-0731, Production Key/deepseek-v4-pro, Production Key/deepseek-v4.1-flash, Production Key/deepseek-v4.1-flash-b, Production Key/deepseek-v4.1-flash-uncen, Production Key/kimi-k2.5, Production Key/kimi-k2.6, Production Key/kimi-k2.7-code, Production Key/kimi-k2.8, Production Key/kimi-k3, Production Key/kimi-k3-ultra, Production Key/kimi-k3.1-pro, Production Key/qwen3.8-flash, Production Key/qwen3.8-max, Production Key/gemini-3.8-flash, Production Key/gemini-4-hydrogen, Production Key/mimo-v2.6-flash, Production Key/mimo-v2.6-pro, Production Key/muse-spark-1.3, Production Key/muse-wonder-1.0, Production Key/atria-dawn, Production Key/hy4-flash, Production Key/minimax-m3.1-flash, Production Key/step-5-preview, Production Key/gemini-4-carbon

Free tier (oc/): oc/big-pickle, oc/mimo-v2.6-flash-free, oc/deepseek-v4.1-flash-free, oc/iceman-free, oc/flint-40b-free, oc/nemotron-3.5-super-vl-free, oc/jev-1.13-free, oc/nemotron-3.5-lightning-free, oc/hy4-flash-free, oc/seaglass-alpha-free, oc/subq-savant-1.4-free, oc/tinsel-alpha-free

mmf: mmf/mimo-auto

Each model's provider terms are still to be reviewed before real use (the review runs before any real chat).

## 7. Vendor terms for the allowed providers (researched 2026-12-07)

Found by web search on 2026-12-07 (summaries of the sources, not read in full; the owner should read the primary pages before any real chat). The routes are reached through the `Production Key` relay (section 1), so a vendor's terms apply only if the relay passes her lines on under them. Nothing here changes gate row 3, which stays open until the relay's own terms are known.

| Provider (inferred from model names) | Models seen | Training on API data | Retention (default) | Zero retention | Source |
|---|---|---|---|---|---|
| Relay "Klontong" (`kelontongai.id`) | all 50 `Production Key/*` | **Not found** | **Not found** | **Not found** | No terms found by search |
| Anthropic | 8 `claude-*` models (relay); `ag/` and `cx/` routes need identifying | Not used for commercial API data by default | 30 days (older page; a June 2026 covered-models change is unconfirmed) | On request, via account representative | [API and data retention](https://platform.claude.com/docs/en/build-with-claude/api-and-data-retention) |
| OpenAI | `gpt-*` (via relay; `cx/gpt-5.6-terra` via the owner's Codex account) | Not used since 1 Mar 2023 unless opted in | Abuse-monitoring logs up to 30 days; Responses API state 30 days | Only with prior OpenAI approval | [Your data](https://developers.openai.com/api/docs/guides/your-data) |
| Google | `gemini-*` (relay); `ag/gemini-3.8-flash-high` | Paid-tier prompts not used to improve products | Logs 55 days by default (configurable 7/14/28/55); grounding 30 days; datasets no set period | Use Vertex AI for ZDR | [Data logging and sharing](https://ai.google.dev/gemini-api/docs/logs-policy) |
| Zhipu / Z.ai (`glm-*`, `ocg/glm-5.3`) | 5 `glm-*` models (relay); `ocg/glm-5.3` | **Unclear**: API customers are pointed to a DPA that was not found; the terms' training line reads like a draft | Announced Sept 2026: a no-retention option, applied for, not a default | Yes, on application (Sept 2026 announcement) | [Privacy policy](https://docs.z.ai/legal-agreement/privacy-policy) |
| Moonshot (Kimi) (`kimi-*`) | 7 `kimi-*` models (relay) | **Conflicting**: help page says no training; OpenPlatform terms (30 Jul 2026) allow improvement unless an enterprise agreement says otherwise | Not stated for the standard route | Enterprise only, on request | [ZDR](https://platform.kimi.ai/docs/guide/zero-data-retention), [Data processing](https://www.kimi.com/help/kimi-api/api-data-security) |
| Alibaba (Qwen) (`qwen3.8-*`) | `qwen3.8-flash`, `qwen3.8-max` (relay) | Not used for training (official FAQ and agreement) | Direct model calls: not stored after inference (official retention page); third-party trackers say 30 days (conflict) | Enterprise, on supported models | [Data retention policy](https://www.alibabacloud.com/help/en/model-studio/data-retention-policy) |
| MiniMax (`minimax-m3.1-flash`) | 1 model (relay) | **Unclear**: sources conflict | Not stated | Not offered on the direct API (one reseller says otherwise) | [Transparency](https://platform.minimax.io/docs/guides/transparency), [Privacy policy](https://www.minimax.io/privacy-policy-v2.html) |
| Xiaomi (MiMo) (`mimo-v2.6-*`, `mmf/mimo-auto` excluded) | 2 models (relay) | Not stated for the API | Not stated; prompts and outputs collected to run requests; two policy versions with different dates | Not stated | [MiMo privacy](https://mimo.xiaomi.com/legal/privacy) |
| DeepSeek (`deepseek-*`) | 6 models (relay), incl. the default `deepseek-v4-flash`; `se-mvp-saver` adds `deepseek-v4.1-flash` | Inputs may be used to train other models; no opt-out stated | No period stated; data stored in the PRC | Not stated | [Privacy policy](https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html), [Open Platform terms](https://cdn.deepseek.com/policies/en-US/deepseek-open-platform-terms-of-service.html) |
| Tencent (`hy4-flash`) | 1 model (relay) | Not researched | Not researched | Not researched | Gap |
| Others with no vendor identified (`muse-spark-1.3`, `muse-wonder-1.0`, `atria-dawn`, `step-5-preview`, `gemini-4-carbon`, `ocg/grok-4.7`, `ocg/`, `ag/`) | see table | Not researched | Not researched | Not researched | Gap: identify the vendor first |

**What this means.** Only Alibaba and Anthropic have a clear "not used for training" statement for API data, and even those depend on the relay passing the traffic through unchanged. For Moonshot, Zhipu, MiniMax and DeepSeek the training position is unclear or permits training. Her consent text cannot name a retention period for the relay until its terms are known. Gate row 3 stays open.

**Gaps to close before real use:** (1) the relay's written terms (retention, logging, training, location, and whether it forwards to the vendor); (2) the vendor for each unlisted model; (3) the owner's choice under section 5 (A, B or C).

## 8. Owner direction: no local model (2026-12-07)

The owner withdrew option A. Ollama is not to be used in this project. The chat model stays on
9router, using the paid model the owner selects there (decision 9). No routing has changed.

Still open for gate row 3: the terms of the paid model's provider (the relay, or a provider the owner
picks under option B or C). The owner has not yet said which model or which terms path to take.

## 9. Option B: the relay's published terms (read 2026-12-07)

Earlier searches found no relay terms. The relay's own pages are at `https://kelontongai.id/privacy` and `https://kelontongai.id/terms` (privacy policy last updated 24 July 2026, in Indonesian). What they say about her lines:

- **Prompts and responses** pass through the relay gateway to its internal services and to "the model provider selected". The relay says it does not sell prompt or response content.
- **Provider processing** "may follow the relevant provider's privacy policy". So the relay defers to the vendor; it gives no commitment of its own on training or retention of prompt content.
- **Operational logs** are kept only as needed for diagnosis and the service's retention policy. Detailed usage logs shown as 24-hour history are deleted automatically after their retention period. No number of days is given for prompt content.
- **Aggregate usage** may be kept longer "without storing prompt and response content". This is a statement about aggregates, not a promise that prompts are never stored.
- **Storage location** and **training use by the relay** are not stated.

Conclusion: the relay's terms do not answer the retention question for her lines. The vendor of the model the owner selects in 9router decides the rest, and that is not yet confirmed. Gate row 3 stays open.

### Written questions for the owner to send (the system does not send them)

To KelontongAI (sales or support):
1. Does the gateway store prompt and response content, and for how long? Is any of it stored after the response is returned?
2. Is any prompt or response content used to train or improve models, by KelontongAI or by any provider it routes to?
3. In which country are prompts, responses and logs stored, and which provider receives each request?
4. For the model I select in 9Router, which provider serves it, and what are that provider's retention and training terms for API traffic? Can you confirm them in writing?
5. Is there a zero data retention option, and does it apply to this model?

To DeepSeek (only if the selected model is DeepSeek's, routed directly or through a relay): whether API inputs are excluded from training, and their retention period for API traffic.

## 10. Owner rule: the model choice is the owner's (2026-12-07)

The owner chooses the model inside 9router, and that choice is the owner's responsibility. The owner has stated the paid model in 9router is safe. The system does not re-open the model or provider question, and does not send provider questions unless the owner asks. Sections 1 to 9 remain the record of what was checked.
