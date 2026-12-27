# System architecture

```mermaid
flowchart TD
  Camera[Local webcam] --> Video[HTML video frame]
  Video --> Pose[MediaPipe Pose Landmarker CPU / WASM]
  Pose --> Canvas[Mirrored skeleton canvas]
  Pose --> Gate[Visibility and lighting gate]
  Gate --> Angle[Aspect-corrected 2D joint angle]
  Gate -->|Not ready| Reset[Invalidate phase; suppress counting]
  Angle --> EMA[Exponential moving average]
  EMA --> FSM[Extended → contracted → extended]
  FSM --> Session[Session, sets, scores, rest timer]
  Session --> Feedback[Feedback and speech synthesis]
  Session -->|Explicit Save; JSON results| API[FastAPI]
  API --> DB[(SQLite)]
  DB --> API
  API --> History[History charts and bests]
```

## Data flow

The frontend requests camera video without microphone audio. MediaPipe detects up to one pose at a time; inference stays client-side, using a local WASM runtime and downloaded model. The pose helper selects the side with better landmark visibility and uses the actual video aspect ratio to correct normalized 2D coordinates. A small downsampled luminance calculation and landmark visibility check pause tracking if quality is inadequate.

The state machine waits for extension, requires 3 consecutive smoothed frames in the contracted zone, then returns to extension before counting. It uses a minimum contracted dwell and cooldown. Missing data invalidates the current phase so an occluded movement is not counted on recovery. The form score is heuristic and applies to measured posture, not injury risk.

The browser holds the active workout in memory; saving sends only exercise, repetitions, sets, elapsed seconds and per-rep scores to the backend. FastAPI validates the payload, and SQLite uses parameterized statements. The frontend queries saved records for progress summaries and personal bests.

## API

| Method | Path | Operation |
| --- | --- | --- |
| GET | /api/health | Check API availability |
| GET | /api/workouts | List persisted summaries |
| POST | /api/workouts | Validate and store a summary |
| DELETE | /api/workouts/{id} | Remove one saved summary |

No remote database, authentication or cloud hosting is required for single-user loopback use. Do not expose the dev server to public networks. No camera data is stored.

## Limitations

The pose angle is 2D, so an oblique perspective or self-occlusion can distort measurements. Technique cues use thresholds rather than a trained form classifier. Accurate physical validation requires repeated human-labelled trials under realistic lighting, camera angles and movement ranges. The app deliberately avoids displaying invented measured accuracy.
