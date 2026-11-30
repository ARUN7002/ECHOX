# ECHOX · Kural Desk: Architecture (source of truth)

Use this file for the **Architecture** and **Stack** tabs. If it conflicts with anything else, this file wins.

## 1. Product in one paragraph
ECHOX is a voice-first order desk for Tamil Nadu tailors, repair shops, grocery shops and small workshops. A customer speaks an order, the owner accepts it and sets a time limit, staff do the job, and the customer gets a voice-note notification. The app works fully in Tamil or English. The language is chosen at registration and changed in Settings.

## 2. Build law (from the Soviet–Chinese architecture PDF)
Plan the boundary, experiment inside it, decide the verdict, lock the result. Never leave a task half-finished.

| Layer | Owns | In ECHOX |
|---|---|---|
| Soviet (Constitution) | Input, output, constraints, failure modes | The voice parser and the order contract |
| Alpha gate | "Is the plan minimal and buildable?" | Owner sets the time limit before work starts |
| Chinese (Execution) | Build smallest v1, break it on real data | Staff do the job, late or failed orders are logged |
| Beta gate | "Did it survive real data?" | On-time rate verdict |
| Python (Lock-in) | Schedule, log, ledger | Ledger entry and daily summary |

Defaults from the PDF (calibrate; they are not laws): v1 scope fits a 2-hour box, 90%+ success locks in, 50–90% iterates on the top two causes, under 50% re-decomposes, at most two rework cycles.

## 3. Order lifecycle (state machine)
Every order is in exactly one state. No state can be skipped.

| State | PDF stage | What happens |
|---|---|---|
| SPOKEN | Soviet parser | Speech is converted to text and parsed into customer, item, due date. If item or date is missing, the assistant asks ONE short follow-up and does not guess. |
| PLANNED | Alpha gate | Owner accepts and sets minutes. Gate: is there a time limit? Is it realistic for this item? |
| IN_WORK | Chinese builder | Staff see the job and do it. |
| READY | Break list | Staff mark done. Customer is notified and can tap to hear a voice note. |
| VERDICT | Beta gate | Collected on time, late, or not collected. |
| LOCKED | Python lock-in | Ledger entry written: order, minutes promised, minutes taken, on time or late. |
| CLOSED | Extinct | Terminal state. Only CLOSED is finished work. |

Rework counter: if an order is rejected and re-planned, allow at most two rework cycles, then flag for the owner to review.

## 4. Verdict rubric (shop health, shown in the Notes tab)
Success rate = orders ready within the promised time / eligible orders. Distinguish it from break rate.
- 90% or more on time: healthy. Keep the current time estimates.
- 50–90%: iterate. Fix the top two causes (for example: estimates too short, one item type always late).
- Under 50%: re-decompose. The time estimates or the order intake are wrong.
- The PDF leaves 30–50% break rate unassigned. Local rule: treat as iterate.

## 5. Roles and permissions
- Customer: places orders (voice or text), sees own orders, hears notifications.
- Owner: creates the shop at registration, sees all shop orders, accepts and sets minutes, can mark done.
- Staff: joins an existing shop, sees accepted jobs, marks done.

## 6. Data model
- Shop: id, name, type (tailor, repair, grocery, other), keyword (only when other)
- User: id, name, phone, role, language (en or ta), shop_id
- Order: id, shop_id, customer_id, spoken_language, text_en, text_ta, status, minutes, due_at, created_at, ready_at, collected_at
- LedgerEntry: order_id, minutes_promised, minutes_taken, on_time (boolean)

## 7. Notification messages (voice notes)
| Event | English | Tamil |
|---|---|---|
| Accepted (customer) | Your order is accepted. It will be ready in {m} minutes. | உங்கள் ஆர்டர் ஏற்கப்பட்டது. {m} நிமிடங்களில் தயாராகும். |
| Ready (customer) | Your order is ready. Please collect it. | உங்கள் ஆர்டர் தயார். வந்து பெற்றுக்கொள்ளுங்கள். |
| New order (owner) | New order: {text} | புதிய ஆர்டர்: {text} |
| Task (staff) | Order to do: {text} | செய்ய வேண்டிய ஆர்டர்: {text} |

A notification is shown as a banner. Tapping it plays the voice note. Browsers need a tap before they allow speech, so the tap is part of the design.

## 8. Language rules
- UI language comes from the user's setting only. Never mix languages in the UI.
- Spoken language can differ from UI language (for example Tamil app, English speech).
- Each order stores text in both languages. Translate with the Gemini API. Keep names, numbers and dates unchanged.
- If translation fails, show the original text and mark it as original.

## 9. Demo stack vs production stack
The AI Studio demo uses browser speech and Gemini. The repos below are the production swap-ins and must be shown on the Stack tab.

| Job | Demo (in AI Studio) | Production swap-in |
|---|---|---|
| Voice pipeline | Browser audio and app logic | pipecat-ai/pipecat (open-source Python framework for real-time voice agents): https://github.com/pipecat-ai/pipecat |
| Tamil speech-to-text | Browser SpeechRecognition (ta-IN, en-IN) | AI4Bharat IndicConformer (MIT, 22 Indian languages): https://github.com/AI4Bharat/IndicConformerASR . The Tamil model takes 16 kHz mono audio and needs AI4Bharat's NeMo fork. |
| Tamil text-to-speech | Browser speechSynthesis | ai4bharat/indic-parler-tts (Tamil and 19 other Indic languages plus English): https://huggingface.co/ai4bharat/indic-parler-tts , library: https://github.com/huggingface/parler-tts |
| Translation | Gemini API | Same, or an LLM of your choice |
| Notes and job log | In-app Notes tab | usememos/memos (self-hosted, Markdown, MIT, REST and gRPC APIs): https://github.com/usememos/memos |

## 10. Kill-mode and known breaks
Kill-mode (handle first): voice input failing. Always provide a typing fallback.
Top 3 likely breaks:
1. Tamil recognition errors or code-switching. Detect: the parsed item or date looks wrong. Fix: ask a one-line confirmation before saving.
2. No Tamil voice installed on the device. Detect: speech output is silent or in the wrong language. Fix: show the message text and warn the user.
3. Owner time estimates too short. Detect: on-time rate under 90%. Fix: show the average real time per item type and suggest a better estimate.

## 11. Out of scope for v1
Real phone lines, payments, push notifications when the app is closed, multiple shops per owner.
