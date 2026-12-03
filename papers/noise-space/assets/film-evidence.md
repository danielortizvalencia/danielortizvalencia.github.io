# Noise-Space Research — a robot-led introduction

This 79-second film introduces a research question through recorded simulation:
what reproducible relationships connect a frozen policy's random input to motion?
It shows a forecast before execution, a genuine repeat, a matched-state contrast,
local perturbations, and eight predetermined fresh-noise examples. It is a
communication artifact built from earlier validated studies, not a new experiment.

## How to read the film

Noise means the random numbers supplied to the learned controller. The small
input signatures in the Lift comparisons show the actual 28 recorded coordinates
using the same visual scale. These are recorded inputs, not decorative animation or a learned representation.
The policy and its weights remain fixed.

In the LIBERO scenes, **blue is the frozen prediction, white is measured motion,
and gray is the source-mean prediction that ignores this candidate's noise**.
The policy itself still receives noise in every episode. The blue curve is
revealed before playing the recorded movement; it was computed from a model
frozen before these fresh-noise outcomes. It is not a curve fitted to the video.

Robot movement plays at its recorded rate of 20 Hz. Static endpoints and the
camera-only orbit are labeled. There is no slow-motion claim, interpolated
physics, new policy query, or footage from the active 840-task experiment.
Music, if enabled, is an original synthetic editorial score, not recorded robot
or contact audio. All robot images are simulator re-renders, not physical-camera
footage and not AI-generated robot imagery.

## What each part establishes

| Film time | Evidence shown | Scope |
| --- | --- | --- |
| 0–3 s | A forecast is displayed before a measured LIBERO movement | Cold-open preview; one of the eight fixed-index examples |
| 3–6 s | Close-up Lift grasp; definition of noise | An explicitly success-selected illustration, not a success-rate result |
| 6–9 s | Separately recorded repeat, matched-camera wipe | Source measurements agree exactly; compressed render pixels need not |
| 9–15 s | Same noise, different saved initial states | Illustrative state dependence; left endpoint is held after its record ends |
| 15–30 s | Anchor versus two local inputs and one independent input | Fixed family/state, first five seconds, actual input signatures and paths |
| 30–36 s | Camera orbit around seven recorded motion paths | Robot held; first-100-action paths, no fabricated dynamics |
| 36–42 s | Later anchor/local movement | A visual limit, not proof of chaos or a causal contact explanation |
| 42–66 s | All eight fixed-index fresh-noise examples and visible residuals | Two task-specific frozen models; first second only |
| 66–74 s | Aggregate RMS error, integrated over robot replays | Whole validated fresh-noise panel, not the displayed examples alone |
| 74–79 s | Bounded conclusion | Structure exists under tested conditions; universal transfer is not established |

## Verified results behind the film

### Repeatability and local relationships: RoboMimic local-contact V2

[Validated source report](https://app.notion.com/p/402578d580f68105a219cd016b932d9a).
The study contains 6,120 complete valid records and no numerical policy
divergences or infrastructure-invalid records. All 72 designated repeat/base
pairs matched all 85 saved arrays exactly. The comparison checks shapes, data types and
array bytes, including preserved NaN placeholders where applicable.

Each task has 48 anchor families × six matched states × seven members, plus
repeat controls. Four local members use the frozen correlated-Gaussian rule at
rho = .99; two references are independent draws. This is one tested local radius,
not a complete map of the latent space or proof of a connected basin.

The frozen contact contrast measures disagreement with the anchor: local perturbations minus independent references.

| Task | Contact-disagreement contrast | Whole-family 95% CI |
| --- | ---: | --- |
| Lift | −0.34028 | −0.42193 to −0.25863 |
| Square | −0.24132 | −0.30558 to −0.17706 |
| Transport | −0.04340 | −0.08956 to +0.00275 |

Contact is not success. The film does not place these numbers over its motion
fan because every displayed member at state 01 has no recorded target contact; those
paths illustrate motion, not an observed contact flip. The aggregate contact
finding belongs to the full study and this evidence note.

**Editorial selection:** the matched motion panel is the first anchor family,
state 01, with all seven original members available. The successful opening is
`lc2_lift_f000_a_s03`, the first Lift anchor in lexicographic order with recorded native
success; selection stopped at the fourth anchor. Its actual independent repeat
is `lc2_lift_f000_repeat_a_s03`. Both have 60 actions and 61 states; success appears at
action 56. This is deliberately outcome-selected for an intelligible task
illustration and must not be presented as typical performance. The same anchor
noise at state 01 supplies the matched-state contrast.

### Fresh-noise early-path prediction: LIBERO

[Validated source evidence](https://app.notion.com/p/414578d580f68131a4c0e29081a30b1d)
and [full report](https://drive.google.com/file/d/1CdU5OSOnAEYv2Mk_933SR-i8iMwEyt9U/view).

| Endpoint | Task 0 | Task 1 |
| --- | ---: | ---: |
| Mean squared 20-action 3D path error reduction | 75.653% | 84.260% |
| Nominal approximate whole-profile 95% interval | 72.582–78.401% | 81.501–86.876% |
| Source-mean → noise-aware RMS path error | 37.627 → 18.566 mm | 19.493 → 7.733 mm |

The prespecified panel contains 96 fresh independent Gaussian noise profiles ×
four fixed states × two tasks = 768 primary paths, plus 16 repeat controls. The
task-specific linear map fitted only to source data uses seven noise coordinates and was
trained on 640 historical paths, 320 per task. No model is fitted for this film.
The 95% intervals use 20,000 paired whole-profile bootstrap draws. Independent
scalar recomputation of the reported statistics matched within 1e−12.

The eight displayed examples are z000–003 at task 0, state 15 and task 1, state 13,
chosen by index, not prediction quality. Every example is retained. A separate
film audit recomputed the predictions through the unchanged source analysis
helper. The maximum difference was 2.22e−16 m; the source-mean baselines matched exactly.

**Limits:** outcomes at the evaluation states had previously been viewed, although these states were excluded
from source fitting. These are not untouched-state or cross-checkpoint results.
Twenty actions at 20 Hz cover only one second. MSE reduction is not RMS reduction,
success improvement, failure calibration, or a safety guarantee. The soundtrack
and edit do not change those denominators or limits.

## The wider research story, not additional film evidence

The visual introduction sits within a longer investigation. The film does not
pretend to show every historical experiment.

| Prior track | Measured result | What it does not establish |
| --- | --- | --- |
| [Franka CONF_LOCAL_01](https://app.notion.com/p/3f6578d580f68128b1d7d9d1aba7a8ea) | Primary panel: 74/3,072 numerical divergences; 2.4089%, whole-noise 95% CI 1.1719–3.8411%. 18/192 noises diverged somewhere; none at every state. | These results do not establish a universally bad noise. Targeted local samples do not estimate population prevalence. Numerical divergence is not ordinary task failure. |
| [RoboMimic Can PERSISTENCE-02](https://app.notion.com/p/3ff578d580f681d087b3e57238eb6f90) | Locked 100-action test: median path error 53.324 vs 77.240 mm; 30.963% gain, whole-noise 95% CI 23.908–39.920%. At 300 actions the same model's gain was −24.1%, 95% CI −42.6 to −8.1%. Physical separation persisted. | Loss of a simple predictor's advantage does not prove physical convergence or chaos. |
| LIBERO fresh-noise panel | Early path prediction improves with known noise, as above. | No universal semantic noise coordinates or zero-calibration transfer to another policy. |

These endpoints are different. Do not combine Franka rank correlation, Can
median-error gain, contact disagreement and LIBERO MSE gain into one score.

## Rendering and preservation

Raw data and frozen code remain unchanged. The selected Lift model geometry
matches all three recorded construction fingerprints exactly. A presentation
renderer restores saved states and performs forward kinematics without stepping
the environment. Checked TCP reconstruction differences are submillimeter for
the central examples; the largest peripheral independent-reference check is
1.602 mm. These are derived-cache timing differences, disclosed in the manifests.

The flattened LIBERO joint state alone does not restore randomized fixed fixtures.
The final renderer uses the recorded body poses and unchanged model-local mesh
geometry, with the separately recorded sensor TCP overlay. The remaining
difference between the recorded sensor TCP and rendered grip site is 0.395–0.595 mm. Predictions are never
translated to hide residuals. Camera projection was independently checked at 480
points from the actual, predicted and baseline paths. Cameras are upright, and overlays transform
with the same cropping and resizing as the robot image.
Trails are projected annotations drawn over the image, not depth-occluded
geometry; they should not be used to infer contacts or collisions.

Source identifiers, per-file hashes, camera paths, frame ranges, renderer hashes
and final-video hash are in `FILM_PROVENANCE.json` and the linked verification
receipts. Source raw data is intentionally not committed to this media package.

## Production approach

Scientific editor, visual engineer, story director and independent audience
reviewer worked in separate files. The director drew presentation lessons from
the official [Diffusion Policy](https://diffusion-policy.cs.columbia.edu/),
[ACT/ALOHA](https://tonyzhaozh.github.io/aloha/) and
[pi0](https://www.pi.website/blog/pi0) project pages: concrete behaviors, real
timing, visible limitations. No third-party footage or music is used.

Earlier text-heavy and two-noise drafts have been superseded and are retained only as
production history. The current film is a narrower truthful introduction,
not a claim that the entire research program or active run is finished.
