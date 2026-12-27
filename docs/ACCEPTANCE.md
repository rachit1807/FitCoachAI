# Physical-camera and Safari acceptance

Automated tests validate software logic; physical movement classification and form feedback require actual camera trials. Do not report a measured accuracy until the following checks have been performed. Use a comfortable, unloaded movement where possible and stop if pain occurs.

## Setup
1. Run `npm run assets` if local assets are missing.
2. Start `./scripts/start.sh`, open http://localhost:5173 in Safari and allow camera permission.
3. Confirm the local model is ready, the skeleton appears, and camera-off releases the webcam.
4. Disconnect Wi-Fi after setup, keep both local servers running, reload and verify pose tracking.
5. Verify denied camera permission and recovery; try low lighting and missing body landmarks.

## Hands-free controls
- Click Start Workout near your Mac. Move into view during the ten-second countdown.
- Remain out of view until the timer ends: detection must wait and counting must stay at zero.
- Enable gestures, face the camera, cross wrists near opposite shoulders for at least 0.45 seconds. Verify start, pause and resume; release between commands.
- During a workout, step out of frame and return; verify partial motions are discarded.
- Verify opt-out prevents gesture activation.

## Exercise trials
For each exercise, use appropriate camera view, perform 5 comfortable complete reps and enter the actual count in Accuracy Lab. Repeat at least twice with independent manual counts. Record each result rather than assuming equal accuracy. Automatic recognition is optional; try a slow practice cycle and observe whether it selects the correct exercise or abstains. When ambiguous, select manually. Confirm incomplete movement does not count and check per-rep timing.

| Exercise | Manual count | Detected count | Count accuracy | Recognition result |
| --- | --- | --- | --- | --- |
| Squat | | | | |
| Push-up | | | | |
| Bicep curl | | | | |
| Pull-up | | | | |
| Shoulder press | | | | |
| Lunge | | | | |
| Lateral raise | | | | |
| Front raise | | | | |
| Jumping jack | | | | |
| Sit-up | | | | |
| Glute bridge | | | | |
| Calf raise | | | | |
| Deadlift | | | | |
| Overhead triceps extension | | | | |
| Standing knee raise | | | | |

## Reports and routines
- Create a two-exercise routine with small rep targets; save, reload and edit the routine.
- Finish the first exercise and use Save & next exercise. Confirm the next exercise and targets load automatically.
- Finish the routine; verify history contains both rows with the same routine name and ordered step numbers.
- Check tempo and form trend chart values against saved results. Verify angle gap remains unavailable when either side is not visible or exercise is unilateral.
- Download the workout PDF and open it in Preview. Verify the page header, saved counts, date, score, tempo and routine name.
- Verify narrow screen layouts, demonstration animation controls and reduced-motion preference.
- Confirm no webcam images, voice recordings or pose coordinates appear in API request payloads.
