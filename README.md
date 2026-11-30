# ECHOX · Kural Desk

**Speak the order.** ECHOX is a voice-first order desk for small shops and workshops in Tamil Nadu: tailors, repair shops, grocery shops and other small trades. Customers, staff and owners talk in Tamil, English or a mix of both. No typing, no forms.

Built for the Scaler x Wispr "India Runs on Voice" hackathon.

> Status: working prototype. Payment is simulated.

## The problem
Small shop owners work with their hands full, can't answer every call, and don't use typed English apps. Orders live in notebooks and phone calls. "Is my order ready?" calls interrupt the work, and missed calls become lost customers.

## What it does
1. **Customer speaks the order**, even in a rambling Tanglish sentence. Small talk is ignored.
2. **A local LLM (Qwen via Ollama) captures only the keywords:** person, item, quantity, place and time. Anything missing becomes one short follow-up question, never a guess.
3. **The customer confirms an editable card.** Nothing is placed automatically.
4. **A receipt number is generated** and the order appears in the customer dashboard and the owner database.
5. **Staff open the order by receipt number** and set Started, Ongoing, Finish.
6. **The customer sees progress** (Started, Ongoing) with voice-note notifications.
7. **The owner reviews the finished order and requests payment approval.** The customer approves, and only then does the customer dashboard show **Finished**.
8. **The owner has full control:** all orders, weekly record, progress and live view.

## Key features
- Tamil and English throughout. Language is chosen at registration and changed in Settings.
- Mixed-language speech: the app can be in Tamil while the customer speaks English.
- Keyword capture from rambling speech with a local LLM, so order text stays on the shop's own machine.
- Voice failure handling: speech-to-text fallback chain (Sarvam Saaras, then Gemini, then browser recognition, then typing), plus tap-to-pick chips. An order never blocks on voice.
- Role-based dashboards for customer, staff and owner.
- Voice-note notifications in the user's language, played on tap.

## How it works
```
mic -> speech-to-text -> local Qwen (Ollama) -> JSON -> confirm card
   -> receipt no. -> owner database -> staff status -> customer progress
   -> owner update -> payment approval -> Finished
```
The design follows a plan-first, pilot-fast workflow: parse the order, set a limit, build the smallest working version, test on real speech, then lock it in.

## Tech
- Frontend: built in Google AI Studio (React, TypeScript)
- Local LLM: Qwen via Ollama (structured JSON output)
- Speech-to-text: Sarvam Saaras v3, with Gemini and browser fallbacks
- Voice output: browser speech synthesis
- Open-source references for the production path: Pipecat (voice pipeline), AI4Bharat IndicConformer (Tamil speech-to-text), Indic Parler-TTS (Tamil text-to-speech), Memos (notes)

## Run locally
```bash
# 1. Local LLM
ollama pull qwen3:8b
# Windows: setx OLLAMA_ORIGINS "*" then restart Ollama
# Mac/Linux: OLLAMA_ORIGINS="*" ollama serve

# 2. App  (adjust to your project setup)
npm install
npm run dev
```
Set these environment variables: `SARVAM_API_KEY`, `GEMINI_API_KEY`. Keep keys out of the repository.

## Limitations
- Payment approval is simulated, with no real gateway.
- Voice accuracy depends on the speech-to-text engine and the speaker. The confirm card exists because recognition makes mistakes.
- Small local models are weaker at romanized Tamil than at English.
- Updates check for new orders on a timer. There are no push notifications when the app is closed.

## Roadmap
Real phone-call answering, real payments (UPI), push notifications, multiple shops per owner, and a fully local Tamil speech stack.

## Team
Add your name and teammates' names here.
