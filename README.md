ECHOX · Kural Desk
Speak the order. ECHOX is a voice-first order desk for small shops and workshops in Tamil Nadu: tailors, repair shops, grocery shops and other small trades. Customers, staff and owners talk in Tamil, English or a mix of both, with no typing and no forms.
Built for the Scaler x Wispr "India Runs on Voice" hackathon.
> Status: working prototype. Payment is simulated.
The problem
Small shop owners work with their hands full, can't answer every call, and don't use typed English apps. Orders live in notebooks and phone calls. "Is my order ready?" calls interrupt the work, and missed calls become lost customers.
What it does
Customer speaks the order, even in a rambling Tanglish sentence. Small talk is ignored.
AI captures only the keywords: person, item, quantity, place and time. Anything missing becomes one short follow-up question, never a guess.
The customer confirms an editable card. Nothing is placed automatically.
A receipt number is generated (format `ECX-YYMMDD-001`) and the order appears in the customer dashboard and the owner database.
Staff open the order by receipt number and set Started, Ongoing, Finish.
The customer sees progress (Started, Ongoing) with voice-note notifications.
The owner reviews the finished order, updates the data and requests payment approval. The customer approves, and only then does the customer dashboard show Finished.
The owner has full control: all orders, weekly record, progress, live view and an AI usage panel.
Key features
Tamil and English throughout. Language is chosen at registration and changed in Settings.
Mixed-language speech: the app can be in Tamil while the customer speaks English.
Keyword capture from rambling speech, with an editable confirm card so a wrong guess never becomes an order.
Voice failure handling: provider fallbacks, a typing box and tap-to-pick chips. An order never blocks on voice.
Voice-note notifications in each user's own language, played on tap.
Role-based dashboards for customer, staff and owner.
On-demand AI calls only, with rate limits, caching and a circuit breaker.
How it works
```
mic -> speech-to-text (Sarvam) -> keyword capture (NVIDIA NIM) -> JSON -> confirm card
   -> receipt no. -> owner database -> staff status -> customer progress
   -> owner update -> payment approval -> Finished -> voice note (Sarvam)
```
Each AI job has one provider and a fallback, and every call is made from the server, never from the browser.
Job	Provider	Fallback
Speech-to-text	Sarvam Saaras	Gemini, then browser recognition, then typing
Keyword capture	NVIDIA NIM API	Gemini, then the typed confirm card
Voice notes	Sarvam text-to-speech	Browser speech synthesis
Usage control
AI is called only after an explicit action: the user stops recording, taps Capture Keywords, sends an owner or staff voice command, or taps a notification. No calls on page load, timers or dashboard refresh.
Per-user limits per minute and per day, plus global daily caps.
One request at a time per user, short-input checks, a 10-minute cache and a circuit breaker after repeated failures.
When a limit or failure hits, the user still reaches the editable confirm card.
Owners can see calls per provider and pause AI calls in Settings.
Tech
Frontend and server: React, TypeScript and Vite with a `server.ts` server, built in Google AI Studio
Speech-to-text and voice notes: Sarvam AI
Keyword capture: NVIDIA NIM API (OpenAI-compatible chat completions)
Fallback: Gemini API
Fallback voice: browser speech recognition and speech synthesis
Setup
```bash
npm install
cp .env.example .env     # then fill in your keys
npm run dev
```
Required environment variables (names only, never commit real values):
```
SARVAM_API_KEY=
NVIDIA_API_KEY=
GEMINI_API_KEY=
```
In Google AI Studio, add these under Settings, Secrets. `.env` is ignored by git.
Limitations
Payment approval is simulated, with no real gateway.
Voice accuracy depends on the speech engine and the speaker, especially with romanized Tamil. The confirm card exists because recognition makes mistakes.
Needs an internet connection and valid API keys.
Free-tier rate limits apply to every provider.
Updates check for new orders on a timer. There are no push notifications when the app is closed.
Roadmap
Real phone-call answering, real payments (UPI), push notifications and multiple shops per owner.
Team
Add your name and teammates' names here.
=> GOUTHAM T 
=> ARUN J 
