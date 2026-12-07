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
