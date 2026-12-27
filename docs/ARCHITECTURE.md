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
  EMA --> FSM[Starting zone → target zone → starting zone]
  FSM --> Session[Session, sets, scores, rest timer]
  Session --> Feedback[Feedback and speech synthesis]
  Session -->|Explicit Save; JSON results| API[FastAPI]
  API --> DB[(SQLite)]
  DB --> API
  API --> History[History charts and bests]
```

## Data flow

The frontend requests camera video without microphone audio. MediaPipe detects up to one pose at a time; inference stays client-side, using a local WASM runtime and downloaded model. The pose helper selects the side with better landmark visibility (or both sides for bilateral movements) and uses the actual video aspect ratio to correct normalized 2D coordinates. A small downsampled luminance calculation and landmark visibility check pause tracking if quality is inadequate.

The state machine waits for the configured starting zone, requires three consecutive smoothed frames in the target zone, then returns to the starting zone before counting. Each exercise defines its own low/high thresholds and starting direction. A side change invalidates a partial rep. The backend migrates the original exercise constraint to support all fifteen IDs transactionally. It uses a minimum contracted dwell and cooldown. Missing data invalidates the current phase so an occluded movement is not counted on recovery. The form score is heuristic and applies to measured posture, not injury risk.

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


## Advanced pipeline

- **Temporal recognition:** client-only rolling window of 2D joint features, with movement-template comparisons and an ambiguity margin. Three consistent decisions are required before an idle session is automatically selected. No exercise is switched during an active workout or routine. These are heuristic rules, not a trained classifier.
- **Gesture latch:** opt-in cross-arm pose held for 1.3 s. Release and cooldown prevent repeated triggers.
- **Tempo:** the rep counter timestamps first departure from the starting zone, target crossing, and return. The reported times are smoothed threshold timings, not physiological measurements.
- **Symmetry:** when both landmarks are visible, report the corresponding projected left and right angles. Unilateral exercises are not scored for angle similarity.
- **Routines:** templates stay in browser localStorage; a run ID and step context associate individual saved workouts.
- **Reports:** the browser creates PDF bytes from persisted metrics without an external rendering API.
- **Offline:** both model and WASM files are required locally before starting camera inference; no external fallback request is made.
- **Schema upgrade:** the backend transactionally adds optional analytics and routine columns; original workout rows are retained. Store only numerical metrics and routine context.
