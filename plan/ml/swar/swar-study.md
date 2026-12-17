# Swar: our own Nepali speech to text and text to speech (study, parked)

| | |
|---|---|
| **App / module** | `ml/swar` |
| **Status** | Parked |
| **Opened** | 2026-12-17 |
| **Last updated** | 2026-12-17 |
| **Files** | `ml/` (bench scripts, to come), `docs/recording/` (recording desk), earlier spike `plan/repo/ml/model-spike.md` |

## What was asked

Niraj, 2026-12-17, after the Caramel-2 post (cloudy.so, an open 1.1B English text to speech on MLX): "can we not
study this and then create our own as well please from scratch and we will do the things properly on small level and
take any model which is good and then do this in nepali as well ... and in the side we will test this as well". Then,
after the explanation in chat (four parts: ears, brain, mouth, manners; from scratch vs fine-tune vs use as is):
"Let's park this for now" - Relay into Jawaf voice and Kura tools come first. Pick this up after that is done.

## What "done" looks like

- An honest bench: Nepali speech to text models scored on NepTel and FLEURS test (share of words wrong), Nepali voices
  scored by Nepali listeners on the same sentences, Caramel-2 included as a candidate.
- The best open ears and mouth served on the Mac behind the same shape as Sarvam, plugged into the Jawaf Practice
  call as a second option beside Sarvam.
- One tiny voice trained from scratch (learning), then the best open models fine-tuned on our own consented recordings.

## Decisions so far

- Products use open models as they are first, then fine-tuned on our recordings; "from scratch" is for learning, small.
- Caramel-2 is English only and only a mouth: it goes into the voice bench as a candidate, not a Sarvam replacement.
- Sarvam carries Jawaf voice until each of our parts matches it on Nepali; parts swap one at a time.

---

## Tasks (parked - nothing starts until the Jawaf voice + Kura tools plans are done)

- [ ] **S1. Speech to text bench** - Kriti, NepaliConformer, Sarvam Saaras (`ne-IN`) on NepTel + FLEURS test.
  - Verified:
- [ ] **S2. Voice bench** - Kala, Matcha-TTS Nepali, sanoTTS, Sarvam Bulbul (Hindi voice reading Nepali), Caramel-2
  (English and Romanized Nepali) on the same 30 sentences; timed on the Mac; rated by Nepali listeners.
  - Verified:
- [ ] **S3. Serve the best ears and mouth on the Mac** behind a Sarvam-shaped API, streaming.
  - Verified:
- [ ] **S4. Practice call option** - "Boli voice (test)" beside Sarvam in the Jawaf Playground.
  - Verified:
- [ ] **S5. A tiny Nepali voice from scratch** (a few hours of one consenting speaker) - learning, end to end.
  - Verified:
- [ ] **S6. Fine-tune** the best open models on our recordings (`docs/recording/`), train and test sets kept apart.
  - Verified:
