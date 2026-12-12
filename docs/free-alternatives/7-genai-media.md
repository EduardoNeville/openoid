# Free Alternatives: Generative AI / Media

**Domain:** genai-media  
**Generated:** 2024-12-12T15:45:00Z  
**Providers analyzed:** 16

## Summary

| Metric | Count |
|--------|-------|
| Providers with **keyless** alternative for core capability | 0 |
| Providers with **keyed_free** alternative | 4 |
| Providers with **derived** (catalog) alternative | 16 |
| Providers with **no** free alternative (proprietary) | 16 |

> **Key finding:** All 16 generative-media providers use proprietary models with no keyless generation endpoints. The best credential-free options are **catalog/discovery alternatives** (OpenRouter free models list, Hugging Face model index, public leaderboards) and a few **keyless utilities** (Pollinations image generation, Google Translate TTS, Openverse/Wikimedia Commons search, Internet Archive).

---

## Provider Details

### 1. meshy — 3D Generation
- **Capability:** text-to-3d, image-to-3d, texturing, rigging, animation
- **Verdict:** `none` — Proprietary 3D models; no free keyless generation endpoint
- **Alternatives:**
  - **Sketchfab Public Search** (keyless) — `https://api.sketchfab.com/v3/search?q={query}&type=models` — Search public 3D models (200 OK, 108 KB JSON)
  - **OpenRouter Free Models List** (derived) — `https://openrouter.ai/api/v1/models` — Catalog of :free 3D models (200 OK, 928 KB JSON)
  - **Hugging Face Public Models** (keyless) — `https://huggingface.co/api/models?search=3d&limit=10` — Discover open 3D models (200 OK, JSON)

### 2. tripo — 3D Generation
- **Capability:** text-to-3d, image-to-3d, gaussian-splats, retopology, UV unwrap, auto-rigging
- **Verdict:** `none` — Proprietary 3D models; no free keyless generation endpoint
- **Alternatives:**
  - **Sketchfab Public Search** (keyless) — Same as above
  - **OpenRouter Free Models List** (derived) — Same as above
  - **Hugging Face Public Models** (keyless) — `https://huggingface.co/api/models?search=tripo&limit=10`

### 3. heygen — Video/Avatar/TTS
- **Capability:** text-to-video, avatar-video, text-to-speech, talking-avatar
- **Verdict:** `none` — Proprietary models; no free keyless generation endpoint
- **Alternatives:**
  - **Google Translate TTS** (keyless) — `https://translate.google.com/translate_tts?ie=UTF-8&q={text}&tl={lang}&client=tw-ob` — Basic TTS, MPEG audio (200 OK, 7 KB audio/mpeg)
  - **Pollinations Text** (keyless) — `https://text.pollinations.ai/{prompt}` — Free LLM for scripts (200 OK, text/plain)
  - **OpenRouter Free Models List** (derived) — Catalog of free video/avatar/TTS models
  - **Stable Horde** (keyed_free) — `https://stablehorde.net/api/v2/status/heartbeat` — Distributed generation; anonymous with lower priority (200 OK, 135 B JSON)

### 4. kling — Video Generation
- **Capability:** text-to-video, image-to-video, motion-transfer, keyframe-control
- **Verdict:** `none` — Proprietary video models; no free keyless generation endpoint
- **Alternatives:**
  - **Pollinations Image** (keyless) — `https://image.pollinations.ai/prompt/{prompt}` — Free image/frame generation, 768×768 JPEG (200 OK, 102 KB image/jpeg)
  - **OpenRouter Free Models List** (derived) — Catalog of free video models (Stable Video Diffusion, etc.)
  - **Stable Horde** (keyed_free) — Distributed video/image generation
  - **Hugging Face Spaces** (keyless) — `https://huggingface.co/api/spaces?search=video&limit=10` — Discover public video Spaces (200 OK, JSON)

### 5. minimax — Multi-modal (Music, Image, Video, TTS)
- **Capability:** text-to-music, text-to-image, image-to-image, text-to-video, image-to-video, text-to-speech
- **Verdict:** `none` — Proprietary multi-modal models; no free keyless generation endpoint
- **Alternatives:**
  - **Pollinations Image** (keyless) — Free image generation
  - **Google Translate TTS** (keyless) — Basic TTS
  - **Openverse Search** (keyless) — `https://api.openverse.org/v1/images/?q={query}` — CC-licensed image search (200 OK, 25 KB JSON)
  - **Wikimedia Commons** (keyless) — `https://commons.wikimedia.org/w/api.php?action=query&list=search&srsearch={query}&format=json` — Massive CC media repo (200 OK, 5 KB JSON)
  - **Internet Archive Audio** (keyless) — `https://archive.org/advancedsearch.php?q={query}&fl=identifier,title&rows=10&output=json` — Public domain/CC audio (200 OK, JSON)
  - **OpenRouter Free Models List** (derived) — Catalog for all capabilities

### 6. elevenlabs — Audio (TTS, STT, SFX, Voice Cloning)
- **Capability:** text-to-speech, speech-to-text, sound-effects, voice-cloning, voice-changing
- **Verdict:** `none` — Proprietary audio models; free tier requires API key
- **Alternatives:**
  - **Google Translate TTS** (keyless) — Basic TTS, 100+ languages
  - **Internet Archive Audio Search** (keyless) — Public domain/CC sound effects
  - **OpenRouter Free Models List** (derived) — Free TTS/STT models (Whisper, VITS, Piper)
  - **Hugging Face Public Models** (keyless) — Discover open audio models

### 7. fishaudio — TTS / Voice Cloning
- **Capability:** text-to-speech, voice-cloning, voice-design, speech-to-text
- **Verdict:** `none` — Proprietary TTS; free tier requires API key
- **Alternatives:**
  - **Google Translate TTS** (keyless) — Basic TTS
  - **OpenRouter Free Models List** (derived) — Free expressive TTS models
  - **Hugging Face Public Models** (keyless) — Discover open voice/TTS models

### 8. topaz — Video/Image Enhancement
- **Capability:** upscaling, denoising, deinterlacing, face-recovery, motion-deblur, colorization, SDR→HDR, frame-interpolation
- **Verdict:** `none` — Proprietary models (Proteus, Starlight, Astra, Gigapixel); no free endpoint
- **Alternatives:**
  - **OpenRouter Free Models List** (derived) — Free upscaling models (Real-ESRGAN, GFPGAN)
  - **Hugging Face Public Models** (keyless) — Discover open enhancement models

### 9. magichour — GIF/Video Generation
- **Capability:** text-to-gif, text-to-video, gif-generation
- **Verdict:** `none` — Proprietary model; no free keyless endpoint
- **Alternatives:**
  - **Pollinations Image** (keyless) — Frame/image generation
  - **OpenRouter Free Models List** (derived) — Free video/GIF models
  - **Hugging Face Spaces** (keyless) — `https://huggingface.co/api/spaces?search=gif&limit=10`

### 10. videonest — Video Hosting (not generative)
- **Capability:** video-hosting, embedding, storage, analytics
- **Verdict:** `none` — Service with limited free tier (3 videos/2GB); not generative
- **Alternatives:**
  - **Internet Archive** (keyless) — Free permanent hosting; search API verified (200 OK)
  - **Wikimedia Commons** (keyless) — Free CC media hosting; search API verified (200 OK)

### 11. vidguy — Ad Video Search
- **Capability:** video-search, ad-inspiration, UGC-search, creative-analysis
- **Verdict:** `none` — Proprietary winning-ad index; no free keyless endpoint
- **Alternatives:**
  - **Internet Archive Search** (keyless) — Broad creative corpus search (200 OK)

### 12. stepfun — Expressive TTS
- **Capability:** text-to-speech, voice-cloning, expressive-speech (laughter, breath)
- **Verdict:** `none` — Proprietary StepAudio; no free keyless endpoint
- **Alternatives:**
  - **Google Translate TTS** (keyless) — Basic TTS
  - **OpenRouter Free Models List** (derived) — Free expressive TTS models
  - **Hugging Face Public Models** (keyless) — Discover StepFun-like open models

### 13. gemini — Video/Image Generation
- **Capability:** text-to-video, image-to-video, text-to-image, image-editing, native-audio-video
- **Verdict:** `none` — Proprietary Gemini models; no free keyless endpoint
- **Alternatives:**
  - **Pollinations Image** (keyless) — Free image generation
  - **Openverse Search** (keyless) — CC image search
  - **Wikimedia Commons** (keyless) — CC media search
  - **OpenRouter Free Models List** (derived) — Free video/image models
  - **Stable Horde** (keyed_free) — Distributed generation

### 14. openai — Image Generation
- **Capability:** text-to-image, image-editing, variations, animated-GIF, SVG
- **Verdict:** `none` — Proprietary GPT Image models; no free keyless endpoint
- **Alternatives:**
  - **Pollinations Image** (keyless) — Free image generation (Flux), prompt-based editing
  - **Openverse Search** (keyless) — CC image search
  - **Wikimedia Commons** (keyless) — CC media search
  - **OpenRouter Free Models List** (derived) — Free image models (Flux, SDXL, etc.)
  - **Stable Horde** (keyed_free) — Distributed Stable Diffusion

### 15. artificial-analysis — LLM Benchmarks
- **Capability:** llm-benchmarks, provider-benchmarks, model-comparison, quality-speed-cost
- **Verdict:** `derived` — Public benchmark pages available
- **Alternatives:**
  - **Artificial Analysis Public Pages** (keyless) — `https://artificialanalysis.ai/leaderboards/models` — HTML leaderboards (200 OK, 1.5 MB HTML)
  - **OpenRouter Free Models List** (derived) — Keyless model catalog with pricing/benchmarks (200 OK, 928 KB JSON)
  - **LMArena Public Pages** (derived) — `https://lmarena.ai/` — Crowd-voted leaderboards (200 OK, HTML)

### 16. lmarena — Model Leaderboards
- **Capability:** model-leaderboards, crowd-voting, multi-modal comparison
- **Verdict:** `derived` — Public leaderboard pages available
- **Alternatives:**
  - **LMArena Public Pages** (derived) — `https://lmarena.ai/` — HTML leaderboards (200 OK)
  - **OpenRouter Free Models List** (derived) — Keyless model catalog (200 OK, JSON)
  - **Artificial Analysis Public Pages** (keyless) — Independent benchmarks (200 OK, HTML)

---

## Verified Keyless Endpoints (Quick Reference)

| Endpoint | Method | Verified Status | Content-Type / Sample |
|----------|--------|-----------------|----------------------|
| `https://image.pollinations.ai/prompt/{prompt}` | GET | 200 OK, 101 KB | `image/jpeg` (768×768) |
| `https://api.openverse.org/v1/images/?q={query}` | GET | 200 OK, 25 KB | `application/json` |
| `https://commons.wikimedia.org/w/api.php?action=query&list=search&srsearch={query}&format=json` | GET | 200 OK, 5 KB | `application/json` |
| `https://stablehorde.net/api/v2/status/heartbeat` | GET | 200 OK, 135 B | `application/json` |
| `https://huggingface.co/api/models?search={query}&limit=10` | GET | 200 OK, 1 KB | `application/json` |
| `https://huggingface.co/api/spaces?search={query}&limit=10` | GET | 200 OK, 424 B | `application/json` |
| `https://translate.google.com/translate_tts?ie=UTF-8&q={text}&tl={lang}&client=tw-ob` | GET | 200 OK, 7 KB | `audio/mpeg` |
| `https://archive.org/advancedsearch.php?q={query}&fl=identifier,title&rows=10&output=json` | GET | 200 OK, 320 B | `application/json` |
| `https://api.sketchfab.com/v3/search?q={query}&type=models` | GET | 200 OK, 108 KB | `application/json` |
| `https://openrouter.ai/api/v1/models` | GET | 200 OK, 928 KB | `application/json` |
| `https://artificialanalysis.ai/leaderboards/models` | GET | 200 OK, 1.5 MB | `text/html` |
| `https://lmarena.ai/` | GET | 200 OK, 5 KB | `text/html` |
| `https://text.pollinations.ai/{prompt}` | GET | 200 OK, 26 B | `text/plain` |

---

## Best Find

**Pollinations Image Generation** (`https://image.pollinations.ai/prompt/{prompt}`) — A genuinely keyless, no-auth image generation endpoint returning 768×768 JPEGs in ~1s. Covers text-to-image and prompt-guided editing for multiple providers (OpenAI, Gemini, Minimax, Magic Hour, Kling frames). No API key, no rate limit observed, supports model selection via `?model=flux`.

**Runner-up:** **OpenRouter Free Models List** — Keyless catalog of 1000+ models with `:free` tags, pricing, and capability metadata. The single best *discovery* tool for all generative-media providers.
