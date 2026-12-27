# FitCoachAI: interview notes

**What problem does it solve?** A private exercise tracking system that gives immediate computer-vision feedback while avoiding cloud video uploads.

**Why MediaPipe?** It provides a pretrained pose model, runs in the browser via WebAssembly and returns landmarks usable for joint geometry. No paid inference API is needed.

**How are joint angles calculated?** For points A, B, C, compute vectors BA and BC; apply arccos of the normalized dot product, clamp it to [-1,1], then convert radians to degrees. Reject zero-length vectors. Correct normalized x positions using the video aspect ratio.

**How is false counting reduced?** Exponential moving average (alpha 0.45), distinct low and high thresholds with an exercise-specific starting zone (hysteresis), a three-frame stability requirement, a minimum duration and cooldown. Missing landmarks invalidate the active cycle.

**What are the thresholds?** The fifteen-exercise catalog defines the measured joint or motion metric, starting zone, and low/high thresholds. Squat knee: 100°/160°; shoulder press elbow: 105°/155°; lateral raise shoulder: 25°/80°; jumping jack additionally checks foot spread. These are tunable engineering heuristics, not medically validated targets.

**Why SQLite and FastAPI?** SQLite stores structured results locally with no cloud infrastructure. FastAPI validates requests and provides a small JSON interface. The API stores only workout metrics, not webcam images or pose landmarks.

**How do you measure accuracy?** Record the real number independently. Compute absolute count error and percentage accuracy against the observed total; use multiple trials per exercise rather than claiming a single number as universal model accuracy.

**How was it tested?** Vitest verifies geometry, state transitions, false-count rejection and count comparison. pytest verifies API validation, CRUD and persistence with a temporary database. A separate manual Safari acceptance checklist is required for the hardware-dependent functionality.

**What would you improve next?** Collect consented human-labelled validation trials; calibrate by camera perspective and user mobility; explore world-landmark geometry, accessibility improvements, and performance profiling on older Macs.


**How does automatic exercise recognition work?** A rolling feature window measures joint ranges, orientation, bilateral differences and normalized displacement. Rules compare that window to supported movement patterns. An ambiguity margin and repeated agreement prevent uncertain assignments; detection runs only before starting a workout.

**How are tempo and symmetry measured?** The timed state machine measures outward, return and total rep duration. Visible corresponding 2D joint angles are compared; the difference is a projected estimate and unilateral movements are excluded from symmetry scoring.

**How do hands-free controls avoid repeated triggers?** A deliberate cross-arm pose must hold for 0.45 seconds, then release before a second trigger; a cooldown adds protection. The feature is opt-in.

**How are routines and reports handled?** Browser localStorage retains routine templates; one run identifier associates separately saved exercise rows. Report generation constructs local PDF pages using actual stored data.
