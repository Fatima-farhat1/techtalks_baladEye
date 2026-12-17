# Recording review

Final video: `videos/baladeye-full-demo.mp4` — 104.87 s, 1920x1080, 30 fps, H.264 High, yuv420p,
12.9 MB, no audio, single video stream. Decoded end to end with ffmpeg without errors.

## How it was made
- Real Chrome, real app build (production `next start`), three separate signed-in browser contexts
  (resident, administrator, municipality), one Playwright video per scene (`recordVideo` 1920x1080).
- Sign-in uses the app's real Auth.js session cookie, obtained through the e2e suite's fake Google
  provider, so scenes start already signed in.
- A recording-only cursor and click ring are injected by an init script (headless video has no
  pointer). The app's source and styling are untouched. Typing is ~11 ms/char, mouse moves ease in/out.
- The map is the live Geoapify map; the pin was placed with the form's own search ("Hamra, Beirut").
- Post-production (ffmpeg): trimmed idle lead-in and the trailing reload check, normalised to 30 fps,
  chapter cards (1.8 s, 1.2 s) as PNG-to-video with 0.3 s fades. Nothing sped up; no action cut.

## Duration against the budget (content = scene without its chapter card)
| Scene | Budget | Actual content | With card |
|---|---|---|---|
| 1 Resident submits | 35 s | 32.7 s | 34.5 s |
| 2 Administrator approves | 20 s | 20.0 s | 21.8 s |
| 3 Municipality + admin verification | 30 s | 32.9 s | 35.9 s |
| 4 Resident follow-up | 20 s | 10.9 s | 12.7 s |
| Chapter cards | 10 s | 8.4 s | |
| **Total** | **≤120 s** | | **104.9 s** |

Scene 3 is about 3 s over its own budget because it has to include the administrator's evidence
confirmation (see workflow-verification.md); the total is 15 s under the hard 120 s limit.

## Review notes
- All mandatory actions are visible: submit, pending, approve click + dialog + toast, assignment,
  municipality action, admin verification, resident seeing Resolved (timestamps in workflow-verification.md).
- No credentials, tokens or connection strings appear. Accounts are fictional (`*@demo.test`); the
  Geoapify key is only inside tile URLs, never on screen. The in-app username is shown as
  `rana_haddad` (derived from the fictional email).
- Weak points: the municipality's "After" repair photo is a synthetic flat grey asphalt image (no
  real photo of a repaired road is bundled), so the before/after comparison looks plain; the live
  map opens zoomed out on all of Lebanon, so the demo relies on the search box to land on Hamra.
- Stills of every key moment: `screenshots/final-*.png`; `screenshots/contact-sheet.png`.
