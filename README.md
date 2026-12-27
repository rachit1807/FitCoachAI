# FitCoachAI

**Private, real-time exercise coaching on your Mac.**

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

The asset command copies the MediaPipe WASM runtime into the project's public folder and downloads the official Lite pose model. Internet is needed on first setup; no camera frames are sent to Google or any other service. Run the asset setup successfully before relying on offline inference. If the model file cannot be downloaded, the app attempts the official model URL when you enable the camera.

Start both the frontend and backend:

```bash
./scripts/start.sh
```

Open **http://localhost:5173** in Safari. Both services bind only to loopback by default. Press Ctrl+C in the terminal to stop them.

If Safari asks for camera access, choose Allow. If access was previously denied, open Safari Settings → Websites → Camera, allow localhost, and try again. Close other apps that are using the camera.

## How to use

1. Choose Squat, Push-up, or Bicep curl.
2. Configure sets, repetitions and rest time.
3. Enable the camera; place it so your entire body is visible from the side.
4. Start the workout from the fully extended starting position. The app counts a full down/up or curl/extend movement only after crossing both thresholds.
5. Listen for cues or toggle voice guidance off. Each completed rep receives a heuristic form score.
6. Pause or reset a session as desired. Save completed or partial workouts explicitly.
7. Review real results, recent rep totals and personal bests in History. To compare count accuracy, enter your manually counted repetitions in the Accuracy Lab.

## Architecture

```mermaid
flowchart LR
    A[Mac camera] --> B[Browser video]
    B --> C[MediaPipe Pose Landmarker / WASM]
    C --> D[Joint angles and visibility]
    D --> E[EMA and rep state machine]
    E --> F[Live UI, form score, voice]
    F -->|Workout result only| G[FastAPI on localhost]
    G --> H[(SQLite)]
    H --> G --> I[History and progress]
```

See [Architecture](docs/ARCHITECTURE.md) and [Interview notes](docs/INTERVIEW.md).

## Tests

```bash
npm test
.venv/bin/python -m pytest backend/tests -q
npm run build
```

Verification completed in the development environment: 12 Vitest tests, 10 pytest tests and successful Vite production build. The API tests use a temporary SQLite database. No actual user exercise accuracy has been measured.

### Manual acceptance checklist

- Start both servers and open localhost in Safari.
- Deny permission and confirm the message, then allow permission and retry.
- Allow camera, verify skeleton follows pose and camera-off releases the camera.
- Test poor lighting and partial body visibility; counts should pause.
- Perform five slow complete reps for each exercise and manually compare counts.
- Perform incomplete reps; no count should be added.
- Finish a two-set plan and check rest countdown, scores, voice cues.
- Save a workout, reload history and verify persistence.
- Test progress chart, personal bests and accuracy lab with a real count.
- Verify narrow-window layout and voice toggle.
- Confirm no video or landmarks are posted in the Safari network inspector.

The current development environment cannot bind local ports or download the model. Live Safari, camera access, actual movement, voice output and real counting accuracy remain unverified. Run the above checks on the Mac outside that restricted environment.

## Privacy and safety

No frames, audio, landmark arrays or biometric identifiers are sent to the backend. Only exercise type, counts, elapsed seconds and heuristic per-rep scores are saved, in `backend/fitcoach.sqlite3`. Delete workouts from History to remove their individual records. The app does not capture microphone audio. Voice guidance uses the browser's available text-to-speech voices. Model and runtime downloads are the only external resource access required for first-time setup.

The angle thresholds and scoring rules are engineering heuristics, not clinically validated evaluations or personalized training recommendations. Lighting and camera angle affect accuracy. Use good lighting and side-on positioning. Stop if you feel pain. This is not medical advice.

---

Built by Rachit Tripathi · FitCoachAI
