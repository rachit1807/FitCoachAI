# FitCoachAI

**Private, real-time exercise coaching on your Mac.**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-black?logo=vercel&logoColor=white)](https://fitcoachai-one.vercel.app)

**Live application:** [fitcoachai-one.vercel.app](https://fitcoachai-one.vercel.app)

> 15 tracked exercises · hands-free gestures · local pose estimation · workout analytics · PDF reports

![Tests](https://img.shields.io/badge/Automated%20tests-129%20passed-2da44e)
![Exercises](https://img.shields.io/badge/Exercises-15-ff9b72)
![Privacy](https://img.shields.io/badge/Privacy-On%20device-5555aa)

## Highlights

- **15 exercise-specific state machines:** smoothed joint geometry, complete-cycle counting, visibility gates and form cues.
- **Automatic recognition:** temporal rule-based motion recognition with an ambiguity rejection threshold. No custom classifier training or fabricated camera accuracy.
- **Hands-free training:** 10-second countdown, automatic pose-loss pause/resume, optional deliberate cross-arm gesture.
- **Performance insights:** per-rep timing, left/right projected angle comparison, actual workout-history charts and PDF export.
- **Custom routines:** build, save and edit ordered exercises; save each exercise and advance to the next.
- **Movement demonstrations:** animated, original schematic poses with start/target controls for all 15 exercises.
- **Offline after setup:** MediaPipe model and WASM are loaded only from the local server, including when Wi-Fi is disabled. No webcam frames leave the browser.

FitCoachAI uses a browser-based MediaPipe Pose Landmarker to draw a live skeleton, estimate joint angles, count complete movements, and provide real-time guidance. It records workout summaries in a local SQLite database, never video or landmarks.

## Technology

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![MediaPipe](https://img.shields.io/badge/MediaPipe-Pose-00A98F?logo=google&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-Local_API-009688?logo=fastapi&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-Local_storage-003B57?logo=sqlite&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-Tests-729B1B?logo=vitest&logoColor=white)
![pytest](https://img.shields.io/badge/pytest-Tests-0A9EDC?logo=pytest&logoColor=white)

## Hosted edition

[Open FitCoachAI online](https://fitcoachai-one.vercel.app). The hosted web build runs completely client-side after the model assets load. It stores workout history in the visitor’s own browser storage, not a shared public server. Camera footage never leaves the device. Browser storage is specific to that device, browser profile and site; separate visitors cannot see each other’s workout records. People sharing the same browser profile share that profile’s history, and clearing site data removes hosted workout history. No account or cross-device history sync is provided. Export a PDF to keep a copy. Allow camera access over HTTPS and keep Voice on for spoken feedback.

The local edition still uses FastAPI and SQLite. Build the hosted edition with `npm run build:hosted`; Vercel uses the included configuration, which prepares the official model and WASM assets at build time. The first visit requires a connection to load the web app.

## Run locally on macOS

Open the project folder in VS Code. Use its integrated terminal (`Control + backtick`).

Prerequisites: Node.js 20+ (24 tested), Python 3.11, Git. All are free.

For a fresh project install:

```bash
npm ci
python3.11 -m venv .venv
.venv/bin/pip install -r backend/requirements.txt
npm run assets
```

The asset command copies the MediaPipe WASM runtime into the project's public folder and downloads the official Lite pose model. Internet is needed on first setup; no camera frames are sent to Google or any other service. Run the asset setup successfully before relying on offline inference. The app intentionally does not fall back to an external model URL. If assets are missing, run the asset command again before using the camera.

Start both the frontend and backend:

```bash
./scripts/start.sh
```

Open **http://localhost:5173** in Safari. Both services bind only to loopback by default. Press Ctrl+C in the terminal to stop them.

If Safari asks for camera access, choose Allow. If access was previously denied, open Safari Settings → Websites → Camera, allow localhost, and try again. Close other apps that are using the camera.

## How to use

1. Choose an exercise from the 15-exercise library. Filter by upper body, lower body, core, or cardio.
2. Configure sets, repetitions and rest time.
3. Enable the camera; follow the selected exercise’s front-view or side-view setup guide and keep your entire body visible.
4. Click Start Workout while near your Mac, then move into the starting position during the 10-second countdown. The app starts automatically once the countdown ends and a stable body pose is visible. Cancel at any time. Tracking automatically pauses for missing landmarks and resumes from a valid starting zone when you return. The app counts a complete cycle only after crossing both thresholds in the correct direction.
5. Listen for cues or toggle voice guidance off. Each completed rep receives a heuristic form score.
6. Pause or reset a session as desired. Save completed or partial workouts explicitly.
7. Optionally enable Auto-detect and perform a slow practice movement before starting. There is no initial exercise selection. The selected exercise and spoken announcement update when consistent new motion is detected before a session; manual selection disables recognition.
8. Optional gestures: face the camera and cross wrists near opposite shoulders for 0.45 seconds, then release. The gesture toggles start, pause and resume; it is disabled during the countdown. Gesture start skips the manual 10-second countdown but waits for a stable valid pose. The gesture is detected from upper-body landmarks even if legs are outside the frame. This feature is opt-in.
9. Use Workout routines to create ordered exercise steps, then save and advance after each completed exercise.
10. Review per-rep tempo, projected left/right angles, form trends and personal bests. Download a PDF from History, or compare detected counts with your manual count in Accuracy Lab.

## Exercise library

| Category | Exercises |
| --- | --- |
| Upper body | Push-up, bicep curl, pull-up, shoulder press, lateral raise, front raise, overhead triceps extension |
| Lower body | Squat, lunge, glute bridge, calf raise, deadlift |
| Core | Sit-up, standing knee raise |
| Cardio | Jumping jack |

Each exercise uses individual geometric thresholds, starting positions, visibility checks and form cues. Pull-ups, shoulder presses, lateral raises and jumping jacks use both sides when available; jumping jacks require synchronized arm and foot positions. Calf raises require foot landmarks. Single-side exercises hold the tracked side when visible and invalidate a partial rep if the side changes. The SQLite schema upgrades transactionally on the first API startup, preserving prior sessions.

**Validation limitation:** these are geometric heuristics, not a clinically validated form classifier. Physical-camera accuracy for each exercise must be measured with real movement trials before relying on the app. For strength exercises, use controlled, unloaded movements for initial testing wherever possible.

## Architecture

```mermaid
flowchart LR
    A[Mac camera] --> B[Browser video]
    B --> C[MediaPipe Pose Landmarker / WASM]
    C --> D[Joint angles and visibility]
    C --> J[Temporal motion recognition]
    C --> K[Opt-in gesture state machine]
    D --> E[EMA and rep state machine]
    D --> T[Tempo and bilateral angles]
    E --> F[Live UI, form score, voice]
    J --> F
    K --> F
    T --> F
    R[Local routine library] --> F
    F -->|Workout result only| G[FastAPI on localhost]
    G --> H[(SQLite)]
    H --> G --> I[History, progress and PDF export]
```

See [Architecture](docs/ARCHITECTURE.md) and [Interview notes](docs/INTERVIEW.md).

## Tests

```bash
npm test
.venv/bin/python -m pytest backend/tests -q
npm run build
```

Verification completed in the development environment: **98 Vitest tests, 31 pytest tests and successful Vite production build**. API tests use temporary SQLite databases. GitHub Actions configuration is included; remote CI has not been run yet.

```mermaid
pie showData
    title Automated tests executed (129 passed)
    "Frontend / Vitest" : 98
    "Backend / pytest" : 31
```

The following chart shows **actual automated test counts**, not physical-camera recognition accuracy.

| Suite | Passed |
| --- | ---: |
| Frontend | 98 |
| Backend | 31 |
| Total | 129 |

### Manual acceptance

See [Safari and physical-camera acceptance checklist](docs/ACCEPTANCE.md). Synthetic tests cover logic, including all fifteen exercise recognition templates; real-world recognition and technique feedback remain estimates requiring physical validation. A separate local QA instance successfully served the frontend, local model, both WASM assets and proxied API; a synthetic workout was saved, queried and deleted in an isolated database. Safari automation timed out, so physical-camera and interface acceptance remain pending.

## Release workflow

After applying the update, run tests and the acceptance checklist on your Mac. Do not commit the local SQLite database, camera data, Python environment, Node dependencies or generated model assets. The model is obtained using the included asset script. The hosted edition uses private browser storage; the local edition continues using SQLite.

## Privacy and safety

No frames, audio, landmark arrays or biometric identifiers are sent to the backend. Aggregate rep timing and paired angle differences are stored alongside workout results; routine templates are stored in browser local storage. Only exercise type, counts, elapsed seconds and heuristic per-rep scores are saved, in `backend/fitcoach.sqlite3`. Delete workouts from History to remove their individual records. The app does not capture microphone audio. Voice guidance uses the browser's available text-to-speech voices. Model and runtime downloads are the only external resource access required for first-time setup; all inference and reports work against the local services afterward.

The automatic recognition rules, projected angle differences, thresholds and scoring rules are engineering heuristics, not clinically validated evaluations or personalized training recommendations. Lighting and camera angle affect accuracy. Use good lighting and the recommended front or side view. Stop if you feel pain. This is not medical advice.

---

Built by Rachit Tripathi · FitCoachAI
