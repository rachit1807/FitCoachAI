# FitCoachAI: interview notes

**What problem does it solve?** A private exercise tracking system that gives immediate computer-vision feedback while avoiding cloud video uploads.

**Why MediaPipe?** It provides a pretrained pose model, runs in the browser via WebAssembly and returns landmarks usable for joint geometry. No paid inference API is needed.

**How are joint angles calculated?** For points A, B, C, compute vectors BA and BC; apply arccos of the normalized dot product, clamp it to [-1,1], then convert radians to degrees. Reject zero-length vectors. Correct normalized x positions using the video aspect ratio.

**How is false counting reduced?** Exponential moving average (alpha 0.45), distinct contracted and extended thresholds (hysteresis), a three-frame stability requirement, a minimum duration and cooldown. Missing landmarks invalidate the active cycle.

**What are the thresholds?** Squat knee: 100°/160°. Push-up elbow: 95°/155°. Curl elbow: 65°/150°. These values are tunable heuristics, not medically validated targets.

**Why SQLite and FastAPI?** SQLite stores structured results locally with no cloud infrastructure. FastAPI validates requests and provides a small JSON interface. The API stores only workout metrics, not webcam images or pose landmarks.

**How do you measure accuracy?** Record the real number independently. Compute absolute count error and percentage accuracy against the observed total; use multiple trials per exercise rather than claiming a single number as universal model accuracy.

**How was it tested?** Vitest verifies geometry, state transitions, false-count rejection and count comparison. pytest verifies API validation, CRUD and persistence with a temporary database. A separate manual Safari acceptance checklist is required for the hardware-dependent functionality.

**What would you improve next?** Collect consented human-labelled validation trials; calibrate by camera perspective and user mobility; explore world-landmark geometry, accessibility improvements, and performance profiling on older Macs.
