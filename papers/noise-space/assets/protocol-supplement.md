# Protocol supplement: what was held fixed and what was measured

This supplement accompanies [manuscript V2](RESEARCH_MANUSCRIPT_V2_20261112.md). It consolidates the existing protocols; it does not change them or add an experiment. The studies share a question about initial noise and executed motion, not a common controller, noise dimension, endpoint or sampling population. A reader should reproduce each study independently before comparing its conclusions.

## 1. Evidence authority

We distinguish three kinds of identity evidence:

- **Exact bytes checked:** a bundled file was SHA256-checked, or a file was read as bytes from the named immutable Git commit. This supports that file's identity.
- **Bound identity:** an exact config, lock or worker records the hash of a checkpoint, normalization file, state bank or external runtime dependency. It does not mean this documentation pass independently loaded or rehashed that large dependency.
- **Report-supported / unresolved:** a preserved analysis report or prior protocol audit records a fact, but its original defining file is not bundled here. Unresolved values are not filled from current software defaults.

The [protocol bundle manifest](../evidence_bundle/protocol/PROTOCOL_MANIFEST.json) records direct source/destination hashes for seven Can/cross-task protocol files. Their config and lock hashes were rechecked while preparing this supplement. LIBERO config, state manifest, worker, analysis contract and lock were independently hashed directly from local Git objects at `7c91051b0b21e45c5dad537de9b396cdf552be92`. No checkpoint or raw trajectory was reread for this supplement. Franka identities below are supported by the bundled original [analysis provenance](../evidence_bundle/franka/ANALYSIS_PROVENANCE.json) and [scientific report](../evidence_bundle/franka/SCIENTIFIC_ANALYSIS_REPORT.md).

## 2. Policy and execution contracts

| Study | Policy/noise interface | Sampler and execution | Controller evidence and limits |
| --- | --- | --- | --- |
| Franka `CONF_LOCAL_01` | Flow-style checkpoint `1002`; `PandaPickCubeRealisticControl-v0`; 32D float32 Gaussian `(1,32)` reused at every generated chunk. Primary CPU Torch seed `2026102001`. | Ten midpoint flow steps; eight-action chunks. Complete runs generate 38 chunks / 304 actions but execute 300 actions, at 0.1 s per control step. | Custom Cartesian/gripper control with directly logged requested/applied targets and clipping. Exact gain/bound values and checkpoint-file bytes are not recovered in this compact protocol bundle; the historical report supplies the named environment and inference contract. The recorded checkpoint digest is distinguished below from direct verification. Do not substitute generic Panda defaults. |
| RoboMimic Can `PERSISTENCE-02` | Golden Ticket pretrained Can/PickPlaceCan Panda policy. CPU `torch.randn((192,4,7), generator=manual_seed(2026102002), dtype=float32)`; reshaped `(1,4,7)` and reused each chunk. | Eight DDIM steps; four-action chunks; 20 Hz; maximum 300 executed actions. Exact config records Python 3.11.16 / Torch 2.4.0+cu121 for its generation/runtime contract. | Checkpoint and action-normalization hashes are bound below. The compact config specifies control rate but not the complete controller JSON/gains; these must accompany a full simulator reproduction. |
| RoboMimic Lift / Square / Transport | Distinct Golden Ticket pretrained checkpoints. Reviewed source shape: Lift/Square `(1,4,7)` (28D), Transport `(1,8,14)` (112D). CPU float32 Gaussian pool seeds `2026102101/2026102102/2026102103`; same tensor reused each chunk. | Eight-step deterministic DDIM; four/four/eight-action chunks; 20 Hz; maximum 300/400/800 actions respectively. | Frozen source commit `8845558399e6ef3b6246132bd56bc1ff0ef5fb89`; distinct normalization hashes. Shape details are source-review supported as documented in the [exact-path audit](PROVENANCE_GAP_AUDIT_20261112.md), not inferred from one common action space. Complete controller parameters are not bundled. |
| LIBERO `UNTOUCHED_STATE_01` | Pinned SmolVLA checkpoint. Full float32 Gaussian `(1,50,32)`, reused unchanged on every inference call; primary pool seed `2026111002`. Only the forecast model, not the policy, uses the first seven coordinates of slot zero. | Frozen worker enforces `(chunk_size,max_action_dim,n_action_steps,num_steps)=(50,32,1,10)`. Each inference generates the padded chunk and selects its first seven-dimensional action; it does **not** execute a 50-action open-loop chunk. At most 20 actions execute per task. | Worker uses LIBERO-Spatial, 360×360 image observations, `pixels_agent_pos`, and ten reset-wait steps through its pinned `BoundedEnv` reference. Exact controller implementation and gains are inherited external runtime inputs; no physical-duration conversion or controller-default claim is made from the 20-action horizon alone. |

Gaussian reference vectors were not clipped, normalized, ranked or chosen by their test outcome. Fixing initial noise only controls that input; repeatability also depends on the pinned sampler, reset, rendering, controller and runtime. The studies do not identify a shared raw-coordinate system across checkpoints.

### Checkpoint and normalization identities

These are **bound identities**, not newly rehashed model files. Can/cross-task fields come from the exact bundled locks; LIBERO is recorded in the exact config and worker.

| Policy | Checkpoint SHA256 | Action-normalization SHA256 |
| --- | --- | --- |
| Can | `61851045e6b516807826e3bda4270c9e4a086023f2dd85af00eadb59d9b98a1b` | `a4bb04c498625bfad0ee6faae21674c0a06879cd9f9614bbd2da41a7d0dc1c1a` |
| Lift | `019af475a958577d51fb59350598740606404832fabbc92745473e3dd414efd1` | `efb4f8faf17849b24ffc6a9e375370a7429346d92fc28494680623e77298984c` |
| Square | `e4b391aedc33e8a94bb5cbe25fc737159b64963f51bec22c5e3e104dc1e32373` | `68ec0abfd989d5f0121f0e9a1dd074b49f859c167ff941c70d2eff8006074ff3` |
| Transport | `ec2a415590f88bf636981cfbddc6fc8249746d9d3638ea8e2057dba272a9ea33` | `f6b893bdee28ab798c1d4293d7de565db61680c57d8909d5c046771a027e5296` |
| SmolVLA | `71d9563c8295284acba8fc2d5c19de000d6fe9ba58a406832af7ef3d221ed52f` | Separate preprocessing/postprocessing loaded from pinned checkpoint/runtime; no independent normalization-file digest supplied here. |

Franka checkpoint `1002` has recorded SHA256 `cbc4a2c0b6a5651abbabc1a99431dd86f5aab8e0e002ca90da62c6efd7145112` in the [scoped checkpoint inventory](../CHECKPOINT_PAIR_SCOPED_INVENTORY_20261112.md). This identity is historical registry-supported, not a direct model-file rehash or a newly inspected frozen-lock field in this package. Model bytes remain external.

## 3. State panels, sampling and splits

**Franka.** The reference panel is 192 new Gaussian profiles crossed with 16 interpolation states: `x={0.34,0.38,0.42,0.46}` m and `y={−0.09,−0.03,0.03,0.09}` m. These are fixed states, not a random sample of reachable positions. The complete 4,752-attempt design contains 3,072 primary, 1,152 local OU, 16 anchor, 96 nuisance, 128 random-search, 128 CEM, 64 extrapolation and 96 tangent attempts. Targeted arms are not Gaussian-population prevalence samples. The [original report's state table](../evidence_bundle/franka/SCIENTIFIC_ANALYSIS_REPORT.md) retains coordinates, reset seeds and nuanced anchor realizations; notably the fourth anchor's distant state does not receive the same xy offset as every other matched state. Do not simplify this into identical nuisances everywhere.

**Can.** The 192-profile × 32-state grid contains 6,144 primary cells plus 32 repeat checks. State coordinates cross Can `x={0.07,0.11,0.16,0.19}` m, `y={−0.28,−0.24,−0.20,−0.16}` m and whole-robot reset templates `60100/60104`. Development uses 128 noise profiles and 24 states. The locked cell uses 64 disjoint profiles and eight `x=0.16` states: `rp_s08..rp_s11` and `rp_s24..rp_s27`. Exact noise membership/order is explicit in the [config](../evidence_bundle/protocol/can/config_draft.json); split seed is `2026102003`, task-order seed `2026102004`. The unmodeled portions of the full crossed grid are not extra locked-test observations.

**Lift / Square / Transport.** There are 96/96/128 profiles crossed with 16 task-specific reset states, producing 1,536/1,536/2,048 primary cells and 24 repeat checks/task (5,192 total). States `s00..s11` are development and `s12..s15` held out; the last 32 persistent profile IDs/task are held out. Thus the principal both-held-out cell is 32×4=128 scheduled episodes/task. These are new reset seeds within the sampled state panels, not a broad extrapolation test. Exact resets, simulator-state hashes and object poses belong to state manifest `c27fd5aef526af112d6ad1c59896793ba140f3862b2ffaa907c1ce0618f4c91c`, directly hashed in the prior protocol audit but not bundled here.

**LIBERO.** The suite is LIBERO-Spatial; task indices are 0 and 1. The candidate builder explicitly uses `task_order_index=0`, while the frozen worker invokes the pinned suite's default constructor. Task labels were resolved by matching the actual BDDL file bytes to the manifest hashes, not by assuming today's benchmark ordering. The exact language fields are task 0, **“Pick the akita black bowl between the plate and the ramekin and place it on the plate”**; task 1, **“Pick the akita black bowl next to the ramekin and place it on the plate.”** The [identity receipt](protocol_inputs/libero/TASK_IDENTITY_RECEIPT.json) records the scoped read-only verification; the exact [state manifest](protocol_inputs/libero/state_manifest.json) records:

| Task | Selected saved-state indices | Reset seeds in the same order | BDDL SHA256 |
| --- | --- | --- | --- |
| 0 | 21, 22, 23, 30, 33, 35, 39, 40 | 2026111121, 2026111122, 2026111123, 2026111130, 2026111133, 2026111135, 2026111139, 2026111140 | `9b59eb1287802868ad9bc78d58e6d36d4ba31134e679cfdbdf4b0feb660c959b` |
| 1 | 23, 24, 27, 29, 40, 42, 43, 49 | 2026111223, 2026111224, 2026111227, 2026111229, 2026111240, 2026111242, 2026111243, 2026111249 | `53a7516571412a2f46a27cbf8482d3b76dbad4221858c8f6b565d506c274e61d` |

Each task has 36 fresh test profiles × eight states (288 evaluation episodes) and 16 distinct calibration profiles × the same states (128 episodes), with four repeats/task: 840 total. The source model was fixed beforehand from 320 historical trajectories/task in only 20 correlated source families. The selected states passed a bounded historical exposure screen; this is not random-state sampling or proof of absence from all earlier data. Both tasks are bowl-to-plate spatial variants; their comparison does not establish transfer between different manipulation skills.

## 4. Measurement and inference contracts

| Study | Estimand and eligibility | Independence and inference |
| --- | --- | --- |
| Franka primary | Equal-state mean Spearman association between Euclidean noise distance and 301-frame TCP-plus-cube trajectory distance, normalized by 0.1 m. Pairs require both trajectories complete at that state. | Whole-noise-profile multiplier bootstrap (10,000 draws; pair weights and weighted midranks), plus 10,000 joint profile permutations across states. Inference conditions on complete valid trajectories and the fixed state panel. |
| Can primary | Action-100 ratio of median per-episode 3D TCP-path RMSE: `1 − median(state+z)/median(state-only)`. Eligibility requires sufficient finite executed observations. Fixed ridge alpha=100, intercept unpenalized; development scaling and first-order state×noise terms. | Whole test-noise profiles retain their eight-state outcomes; 2,000 bootstrap draws. Horizon-specific fits are separate; the 173-profile survivor dispersion cohort is not the locked forecasting cohort. |
| Cross-task primary | First-100-action ratio of median TCP-path RMSE, state+noise against state-only. Transport's multi-arm coordinate averaging remains task-specific. | Crossed held-out state/noise bootstrap, plus joint profile-label permutation; task-specific development-only penalty selection. All three two-way intervals include zero. |
| LIBERO primary | Per-task pooled first-20-action TCP-path MSE reduction, fixed source noise map versus fixed source-mean path. Both add the observed initial TCP. | 36 complete test profiles, retaining all eight states; 10,000 paired profile bootstrap draws and 10,000 joint-label permutations; Holm over two task tests. Source fit and selected states are fixed in the reported interval. |
| LIBERO secondary | Target-only seven-feature ridge at nested 4/8/16 calibration profiles, evaluated on unchanged test profiles. This costs 32/64/128 target episodes/task. | Penalty chosen by calibration-only leave-one-profile-out CV with larger-penalty tie-break. Later paired source-minus-target intervals are exploratory and conditional on fixed fits/calibration draws. |

Numerical divergence consumes a scheduled attempt and retains its observed prefix; it is not ordinary task failure. Unobserved future physical fields remain missing. Huge finite actions, controller clipping, contact, physical hold and native success are distinct measurements. Franka's reconstructed final physical hold requires sampled bilateral finger contact above 0.0001 N, cube rise above 0.02 m and a final uninterrupted duration of at least 1 s, using the existing numerical comparison epsilon 1e-8; the historical metadata alias `final_hold` instead equaled terminal native success and must not be used as that physical-hold endpoint. There is no common cross-policy success/hold estimand.

The [current numerical ledger](NUMERICAL_CLAIM_LEDGER_V2_20261112.json) links exact result support. The [recovered Can execution](../can_recovery/README.md) supersedes older Methods text saying its server result is unavailable; the separate [fixed-cohort/contact reproduction](../can_reproduction/README.md) reproduces point estimates, not the missing original robustness intervals. Neither documentation nor figure placement recomputes scientific uncertainty.

## 5. Frozen identities and retrieval

| Study | Scientific / authorization identity | Config / lock SHA256 | Authority in this package |
| --- | --- | --- | --- |
| Franka | Scientific `f825c6e09d703e5c1294d9c2b6df90245732d7a3`; authorized `f0cbd4c380f31d004af03a8a32eeebe01835d4a6`; parent `9f66f228ddc7605bc85332f205445b5c8f9854cb` | Config `158d849d35635f3f1cf883dd9aad774b241ba1ded363bf8e08623627fc43374d`; active lock `33dd4e5da9abc36092a4ed6d5d4b2e0b8366b266a725cce0a90038af5eb3d5fc` | Recorded by original analysis provenance; original config/lock bytes not newly read here. |
| Can | Source HEAD reported in exact-path audit `e5baae2c624b0cbffc79681a37a05221c62c291c`; reviewed parent `d6ddf9abc8ed0233618e97885000478015c086f4` | Config `557169c53cdb6df94d421b47d032fbc25b22f8b9b60f70aacab46d27d6a03506`; lock `639b8e34933b6e0014c744758ea0991253b8ff6ec9c59755790a763f016ed872` | [Config](../evidence_bundle/protocol/can/config_draft.json) and [lock](../evidence_bundle/protocol/can/freeze_lock.json) exact bundled bytes; later authorization artifact not recovered by the scoped audit. |
| Cross-task | Support/authorization `0616f33f539c9c543637ff8043bf4b589db92d3a`; reviewed `5980ad592a5073bd4b21794ad8f9ddf969197d42` | Config `6741c01cba1ed95e4d971bacd2032ab91cc07c7003fef3178749728d54885e5f`; lock `88ede4f2bbae07e1de591c4afcf558fec45d5f835aa6c9ac42dca50d79b5d090` | Exact bundled [config](../evidence_bundle/protocol/cross_task/config.json), [lock](../evidence_bundle/protocol/cross_task/freeze_lock.json) and [authorization](../evidence_bundle/protocol/cross_task/run_authorization.json). |
| LIBERO | Frozen `acb96764a00847d621762cf29bfccd8add9f45ef`; authorized `7c91051b0b21e45c5dad537de9b396cdf552be92` | Config `b242a01a9a5056927d6f29cd5cac3bbb0ec93b51b4e704bfc6bb6b5587578561`; lock `af454f3c30308d9c5ab10d35673b0cbbac8722a8fe4d5cbda88afd5794467b6d` | Exact Git objects at the authorization commit; [config](protocol_inputs/libero/config.json), [worker](protocol_inputs/libero/untouched_worker.py), [analysis contract](protocol_inputs/libero/analysis_contract.json). |

LIBERO worker SHA256 is `973d704099c128de1b4d56803ef56e196e86c3d413728e027677572bef79a35b`; state manifest `3a0df4a246adc16b0fc21f2fd796c3269b6bfdd98412fe4a07cfd7dccee7c951`; analysis contract `5b494683a83d9519aeb8fb932764fabd09cbfe8b444879005d2cfaf7bb053942`; source predictor `91d63d9aa9f4b419dbb359f27b535bfa039dcb3c133dd60e005ff6905a607093`. The worker also checks external reference `smoke_contact.py` SHA256 `054bed5701e3ab37d3afeda515d95529fbfd5136e70d858f87225198f5ceaa16`. That hash is a binding, not a copy of the external reference code in this supplement.

Historical config status fields can say `DRAFT` or `run_authorized=false` even when separate freeze/authorization records govern execution. Do not infer current execution status from those scientific files alone. Likewise, a hash in a table identifies a required asset; it does not make a private or externally stored asset publicly available.

## 6. Reproduction boundary and remaining publication dependencies

The compact repository supports verification of included result/protocol bytes and selected stored-result arithmetic. It is not a self-contained raw-to-simulation reproduction package. The copied LIBERO worker is provided for source inspection; it is not a standalone runnable environment or a collection entry point in this support tree. Full reproduction still needs the named frozen repositories, exact models/normalization, controller/runtime inputs, reset/state banks, vector manifests and preserved raw trajectories. Acquisition, calibration and evaluation costs must remain separate.

From the repository root, the following commands verify the compact historical bundles. They do not launch a robot simulation or repeat full raw semantic QC:

```text
python postrun_qc/evidence_bundle/verify_bundle.py
python postrun_qc/can_recovery/verify_can_recovery.py
python postrun_qc/can_reproduction/verify_reproduction.py
```

Before claiming complete reproduction, establish independent byte verification/access to the recorded Franka model and expose the exact controller and environment dependency manifests for each policy. LIBERO's human task-label gap is now closed through the BDDL hash match above. Confirm public access and licenses separately. Missing original Can robustness output and its intervals remain disclosed. These are documentation/access gaps, not evidence that validated outcomes are corrupt and not authorization to recollect them.
