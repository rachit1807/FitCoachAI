# Project progress

- Setup: Node, npm, Git, Python and VS Code available. Desktop write blocked; project created in writable workspace.

- Camera/pose and exercise engine implemented: local browser processing, confidence checks, lighting, smoothing, rep state machine and three movement rules. Physical camera validation pending.

- Feedback, camera controls, workout plans, rest timer, scoring, history, accuracy lab and local SQLite API implemented.

- Automated verification: Vitest 12/12, pytest 10/10; Vite production build succeeded.
- Documentation: README, architecture diagram, interview notes, launch script and VS Code tasks added.
- Environment blockers: model asset download failed (network unavailable); frontend and backend server startup both denied local TCP binding. Physical camera, Safari and voice verification must be performed outside the restricted execution environment. No fabricated live accuracy results.

- Visual update: Midnight Pulse theme with navy, coral and ice-blue accents, animated CSS gym equipment, and reduced-motion support. No workout logic changed.

- Expanded the exercise catalog from 3 to 15 with exercise-specific metrics, start/target zones, visibility checks, camera guidance, form cues, filters, and transactional history migration.
- Expanded verification: 58/58 Vitest tests, 26/26 pytest tests, production build successful. Physical camera verification of the 15 movements remains pending.

- Hands-free start: Start Workout now works with an active camera even when the body is not yet in frame. Ten-second countdown, stable-pose start gating, cancellation, auto-pause on lost pose and resume when tracking returns.
- Countdown regression suite: 62/62 frontend tests pass, production build succeeds. Actual Safari countdown and physical camera test remain to be performed on the Mac.


- Advanced update: conservative 15-template movement recognition, opt-in gesture latch, bilateral angle measurements, tempo metrics, animated exercise diagrams, multi-exercise routines, real-data reports/trend charts, local-only model loading and history migration.
- Verification: 87 Vitest tests, 31 pytest tests, production build passed. Physical Safari and webcam acceptance, real counting/recognition accuracy, and GitHub publication still pending. Added CI workflow and acceptance checklist.
- Separate localhost integration QA: frontend root, proxied health endpoint, local pose model and both WASM runtimes returned HTTP 200. Synthetic QA workout analytics and routine context saved/read/deleted in an isolated SQLite database. Safari automation timed out; physical acceptance remains pending.

- Recognition and gesture refinement: neutral initial exercise selection, better shoulder-press/push-up landmark recognition, spoken exercise announcements, visible detection status, independent upper-body gesture tracking, 450ms gesture hold and hands-free start without the manual countdown. 94 frontend tests and production build passed; live camera validation still required.

- Hosted edition: separate browser-local result storage, Vercel build configuration, camera permission policy, and storage tests. Local FastAPI/SQLite workflow preserved. 98 frontend tests and hosted build pass.
- Production deployment verified ready on Vercel Hobby: https://fitcoachai-one.vercel.app. Public root, model and both WASM assets returned HTTP 200. Public workout data stays in each browser profile; local backend is not deployed. Physical camera verification remains pending.

## Mobile usability audit — 2026-12-27
- Verified the deployed coach at 320, 375, 390 and 430 CSS pixels in a browser viewport; exposed drawer stacking and clipped camera setup on small phones.
- Fixed drawer stacking, added a dismissible backdrop and explicit accessible close control, enlarged touch targets, prevented camera placeholder clipping, improved mobile input sizing and accessible switch state.
- Local browser checks: navigation to routines/history/accuracy, routine creation, 10 vs 9 count comparison (90%), Auto-detect and Gestures on/off, manual shoulder press selection, no page-width overflow on tested phone widths.
- 98 frontend tests passed and hosted build succeeded. Physical phone camera, voice audio and pose/gesture recognition still require real-device validation; Safari automation was unavailable.
