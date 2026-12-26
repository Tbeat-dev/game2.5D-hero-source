# NHẬT KÝ QUYẾT ĐỊNH TỰ CHỦ (DECISIONS)

1. **Khôi phục nhóm (c) từ commit `aa972bc` thay vì `origin/main` (`69a9237`)**
   - Lý do: Commit `69a9237` (đầu `origin/main`) chứa bản dựng lại từ suy luận của 11 file bị mất sau reset `2026-12-20 08:18 UTC`, dẫn đến xung đột export với `atlasFx.test.ts` và `directionBarAtlas.test.ts` (vốn chưa đổi từ `aa972bc`).
   - Quyết định: Sao lưu bản dựng lại vào `docs/rewritten_backup/` rồi `git checkout aa972bc -- <11 file + 8 file test>`. Kết quả đạt 170 test (168 pass / 2 Luffy fail cũ) và 0 lỗi `tsc`.

2. **Giữ nguyên 3 tinh chỉnh nhỏ Luffy Gear 5 trong `src/render3d/WorldRenderer.ts` (dòng ~6410–6511)**
   - Lý do: Quy tắc cấm sửa code Luffy; đồng thời không ảnh hưởng `'pve'`/`'pvp'` logic hay unit test.

3. **Giữ nguyên `src/index.css` và `src/render3d/UnitBars.ts` từ `69a9237`**
   - Lý do: `src/index.css` chứa animation cho `GoldScoreboard` và layout responsive mới. `src/render3d/UnitBars.ts` chứa triển khai 2D và toàn bộ `src/render3d/unitBars.test.ts` gốc đều PASS.

4. **Thêm `"docs"` vào `exclude` trong `tsconfig.json`**
   - Lý do: Các bản sao lưu `.ts` trong `docs/rewritten_backup/` dùng đường dẫn tương đối gốc nên gây lỗi TS2307 giả nếu `tsc` quét `docs/`.

5. **Các quyết định triển khai cho PHA 2E / 3 / 4 / 2C / Dọn chữ**
   - `hpRegen`: giữ gốc = 0, chỉ thêm chú thích trong `balance.config.ts`.
   - `attackSpeed` Đường 2: tách hằng `BASIC_ATTACK_BUFF_ASPD_MULT = 1.4` trong `src/game/basicAttack.ts`.
   - Không sửa 2 test Luffy cũ (`comboEngine.test.ts:147`, `rules.test.ts:960`), không sửa `createTrainingDummy`, không sửa `rules.test.ts:1394-1434`.

6. **A0 (2026-12-22): Gom tài liệu và ngừng theo dõi `.aistudio/artifacts/`**
   - Tạo 3 tag trên `main` (`8ca854f`): `pre-arch-v2`, `archive/docs-2026-12`, `archive/rewritten-backup`.
   - Xóa khỏi nhánh làm việc `refactor/arch-v2`: `FINAL_REPORT.md`, `HANDOFF_PROGRESS.md`, `CHANGE_MANIFEST.md`, `GIT_SYNC_REPORT.md`, `3D_SKILL_VFX_GUIDE.md` (đã tóm tắt 5 lớp VFX vào `docs/ARCHITECTURE.md`), `docs/rewritten_backup/`, `docs/leveling-training.patch`, `docs/test_baseline_2a.txt`, `docs/test_baseline_v3.txt`.
   - Bỏ `"docs"` khỏi `exclude` trong `tsconfig.json` vì không còn file `.ts` backup nào trong `docs/`.
   - Giữ lại `docs/3D_SKILL_VFX_GUIDE.md` (không xóa) vì `src/game/rules.test.ts:500` kiểm tra sự tồn tại của file này; nội dung 5 lớp VFX cũng được tóm tắt trong `docs/ARCHITECTURE.md`.
   - Thêm `.aistudio/artifacts/` và `assets_src/` vào `.gitignore` và chạy `git rm -r --cached .aistudio/artifacts` (không viết lại lịch sử git).
   - Khi cài dependencies bằng `npm install` trên Windows gặp peerOptional conflict `vite@8.4.5` vs `esbuild@0.25.12`, dùng `npm install --legacy-peer-deps` (giữ nguyên `package.json` và `bun.lock`).

7. **A1 (2026-12-22): Engine headless & xác định (RNG, đồng hồ, PlatformAdapter)**
   - **Phân loại toàn bộ `Math.random()` trong `src/game/`**:
     - *Mô phỏng (`this.rng`)*: `src/game/rules.ts:2086` (`stepPvpBotDecision` `strafeSwitchTimer`), `src/game/basicAttack.ts:314` (`rollBasicAttackDamage`, gọi từ `engine.ts:7661, 7782, 7826`). Cả hai đều nhận RNG tùy chọn (mặc định `Math.random` chỉ cho caller trực tiếp cũ); `GameEngine` luôn truyền `this.rng.next()`.
     - *Thị giác / âm thanh (`this.vfxRng` tách biệt khỏi `this.rng`)*: Toàn bộ 103 chỗ `Math.random()` trong `src/game/engine.ts` (hạt `spawnBurst`, `spawnThorLightningArc`, lệch `spawnFloatingText`, hạt Gear 5 / windup / forced motion / zone / projectile / aura, `ringOffset` sprite trang trí, rung camera `renderFrame`, và `nextIdleVoiceDelay`). Dùng `vfxRng` riêng để không làm lệch chuỗi RNG mô phỏng.
     - *Âm thanh thuần (`audio.ts`)*: 3 chỗ (`pitch` jitter và noise buffer Web Audio) không ảnh hưởng mô phỏng.
   - **Đồng hồ**: Thay `performance.now()` trong `beginSkillAim` / `releaseTouchSkillAim` / `handleKeyUp` bằng `this.simTime * 1000`. Chỉ giữ `performance.now()` trong vòng lặp `startLoop()` phía trình duyệt (ngoài bước mô phỏng `tick(dt)`).
   - **So sánh hành vi**: Không đổi API công khai của `GameEngine` đối với `App.tsx`. Vì nguồn RNG đã chuyển từ `Math.random()` sang `mulberry32` có seed, chuỗi crit và thời gian đổi hướng strafe của bot sẽ khác ngẫu nhiên cũ nhưng cùng phân bố xác suất và xác định 100% theo seed.
   - Thêm `src/game/rng.ts`, `src/game/platform.ts`, `createHeadlessEngine()` và `src/game/headless.test.ts` (4/4 pass).

8. **A3 (2026-12-22): Điều tra & cập nhật 2 test Luffy cũ (+ 1 test Doraemon sẵn có trên `main`)**
   - `src/game/combos/comboEngine.test.ts:147`: **Test lỗi thời**. `git log -p src/game/combos/combo_luffy.ts` cho thấy commit `aa972bc` ("update doraemon") cố ý điều chỉnh offset forward của Luffy step 1 từ `4.5m` → `2.9m` (và step 3 → `3.0m`) để khớp với sprite `grid:luffy_basic_atlas`. Cập nhật ngưỡng `minConeForward = 2.9` riêng cho Luffy step 1 và step 3; giữ nguyên `3.8m` cho mọi step khác.
   - `src/game/rules.test.ts:960`: **Test lỗi thời**. `git log -S "rMaxCd = 10" -p src/game/rules.ts` cho thấy commit `d310363` ("update skill lufy") cố ý đổi chiêu R Luffy: `rMaxCd` `25` → `10`, MP cost `55` → `40`, và ưu tiên AI PvP `R (<=420) → E → Q` (cũng khớp `balance.config.ts`). Cập nhật kỳ vọng test tương ứng.
   - `src/game/rules.test.ts:885` (Doraemon PvP bot AI): **Test lỗi thời**. `git log -L 2235,2255:src/game/rules.ts` cho thấy commit `440d76b` ("nang cap he thong") cố ý tăng tầm đánh thường của tướng đánh xa (gồm Doraemon) từ `105` → `210`. Ở `dist = 190`, `rDec.wantsBasic` đúng là `true`. Cập nhật kỳ vọng test sang `true`.
   - Không sửa bất kỳ dòng gameplay code nào ở A3. Kết quả: **191/191 PASS**.

9. **A2 (2026-12-22): Golden-master test (10 tướng × 3 chế độ)**
   - Tạo `src/game/golden/goldenRunner.ts`, `src/game/golden/golden.test.ts`, `src/game/golden/update.ts` và 30 file `tests/golden/<mode>_<hero>.json` với seed cố định `20261222`, `dt = 1/60`.
   - Tổng thời gian sinh 30 file: `1.75s`; thời gian chạy kiểm thử 3 lần liên tiếp: `2.22s`, `2.25s`, `2.38s` (≤ 60s), đều **30/30 PASS**.
   - Kiểm chứng mutation: sửa tạm `qDmg = Math.round(power * 2.07)` → `2.5` tại `engine.ts:4257` làm `pve_zoro`, `pvp_zoro`, `training_zoro` FAIL với diff rõ ràng (ví dụ `damageDealtProxy: expected=201 actual=212`), sau đó hoàn tác về `2.07`.
   - Quy tắc cập nhật: chỉ chạy `npm run golden:update` khi có chủ đích thay đổi hành vi và phải ghi rõ lý do tại `docs/DECISIONS.md`.
   - Khôi phục script `"test": "tsx --test src/**/*.test.ts"` và thêm `"golden:update"` trong `package.json`.

10. **A4 (2026-12-22): Mô hình đa tướng (N actors, team, controllerKind, BotController)**
    - Tạo `src/game/units.ts` (`UnitTeam`, `ControllerKind`, `teamOf`, `isHostile`, `controllerOf`). Giữ tương thích ngược với `Player.team` cũ (`'player' → 'blue'`, `'bot' → 'red'`).
    - Tạo `src/game/ai/botController.ts` (`BotController`, `DefaultBotController` dùng `Map<actorId, PvpBotBrainState>`), dùng chung cho 1 bot PvP và N bot trong `sandbox5` / MOBA sau này.
    - `GameEngine`: lưu danh sách `this.actors: Player[]`, giữ `this.player`/`this.bot`/`this.botBrain` làm getter/setter tương thích ngược. Bổ sung `getHeroes()`, `getActorById()`, `getHumanActor()`, `isMultiHeroMode()`, `hostilesNear()`, `nearestHostile()`, `primaryOpponent()`, `configureSandboxActors()`, `castActorSkill()`.
    - Snapshot `GameWorldSnapshot` bổ sung `heroes: ActorSnapshot[]` (kèm `team`, `controllerKind`) ngoài `player` và `bot` cũ.
    - Chặn bắn nhầm đồng đội ngay trong `damageFighter(victim, attacker, ...)` qua `isHostile(attacker, victim)`.
    - Khi `isMultiHeroMode()` (`actors.length > 2`), `updateZones` (`thorStrikeCue`, `thorField`, `narutoVortex`, `sasukeIndraCue`, `sasukeDecoy`) và `updateProjectiles` truy vấn toàn bộ địch trong tầm bằng `ownerActorId` + `isHostile`; `updateBot` cập nhật mọi actor không phải `human` (gồm cả `controllerKind === 'none'` để windup/cooldown vẫn chạy).
    - Test `src/game/multiHero.test.ts`: 2 tướng xanh + 3 tướng đỏ (`sandbox5`), kiểm chứng Thor R gây sát thương cho cả 3 địch đỏ và 0 sát thương lên đồng đội xanh, mô phỏng 30s (1800 frame) xác định 100%. Toàn bộ 30 golden cũ vẫn xanh.

11. **A5 (2026-12-22): `GameModeRules`, `CameraController`, `MapRenderer`**
    - Tạo `src/game/modes/types.ts` và `src/game/modes/index.ts` định nghĩa `GameModeRules`, `MODE_RULES`, `registerModeRules`, `unregisterModeRules`, `getModeRules`, `getWorldBounds`; đăng ký 3 luật `'pve'`, `'pvp'`, `'training'` với đúng hành vi cũ.
    - Thay toàn bộ 73 chỗ `this.mode === '...'` / `this.mode !== '...'` trong `src/game/engine.ts` (`53` pvpEq, `2` pvpNe, `7` trEq, `11` trNe) bằng getter tính năng `this.isPvpCombat` / `this.isTrainingMode` (ủy quyền sang `getModeRules(this.mode).features.*`); thay `mode === 'pvp'` trong `src/game/rules.ts` bằng `getModeRules(mode).hpMultiplier` / `.features.pvpCombat`.
    - Thay các truy cập runtime `WORLD_WIDTH`/`WORLD_HEIGHT` trong `engine.ts` (minimap, `stepTrainingDummy`, `computeBlinkDestination`, `resolveCircleObstacles`) bằng `this.getArenaBounds()`; giữ hằng `WORLD_WIDTH`/`WORLD_HEIGHT` trong `rules.ts` làm giá trị mặc định.
    - Tách `src/render3d/CameraController.ts` và `src/render3d/MapRenderer.ts` (`GridArenaMapRenderer` bọc `gridArena.ts`) khỏi `src/render3d/WorldRenderer.ts`, giữ nguyên API công khai (`CAMERA_PRESETS`, `CameraPresetId`, `setCameraPreset`, `getCameraPreset`, ...).
    - Thêm `src/game/modes/modes.test.ts` (2 test, gồm đăng ký rule giả `fake_moba_test`) và `src/render3d/cameraController.test.ts` (4 test, khớp chính xác toán học rig camera cũ cho `hd2d`/`close`/`iso` sau 120 frame và kẹp zoom `[0.65, 1.65]`).

12. **P1–P4 (2026-12-22): Tối ưu drop FPS lần đầu & pipeline nạp tài nguyên theo trận (`docs/PERF.md`)**
    - **Đồng bộ Git**: Sao lưu workspace tại `/tmp/workspace_perf_backup.tgz`. So sánh `diff -rq` với `/tmp/ref` xác nhận gốc chính xác là **`origin/main` (`5638fff`)** (0 file mã nguồn khác ngoài các file P1–P4). Tạo nhánh `perf/match-loader` từ `origin/main`, commit tách pha P1→P4, gắn tag `perf-p1..perf-p4` (không push `main`).
    - **Warmup theo biến thể shader duy nhất (`src/render3d/shaderWarmupRegistry.ts`) + hoàn thiện P2 (10/10 tướng đạt 0 delta)**:
      - Pre-allocate `floatingTextFreePool(48)` kích thước cố định `360×44` thay cho tạo `CanvasTexture` theo từng chuỗi sát thương (`ctexCast = 0` trên 10/10 tướng).
      - Pre-size toàn bộ pool VFX/rig (+25% dự phòng) + pass `1×1` offscreen `WebGLRenderTarget` trong `warmupShaderVariants()` + rải đủ 12 biến thể `SkillRangeRing3D` (`Δgeometries = 0`, `Δprograms = 0` trên 10/10 tướng).
      - Sửa 2 lỗi thiếu preload trong `src/game/heroVfxManifest.ts`: bỏ `return urls;` sớm của `zoro` (để nạp 4 sheet từ `getTankCatalog('zoro')`) và nạp thêm đúng các animation/bullet chiêu E mà `kakashi` Q có thể sao chép trong PvE/Trường luyện (`apocalypse`, `chopper`, `zoro`). Kết quả: **10/10 tướng đạt `Δprograms = 0`, `Δgeometries = 0`, `Δtextures = 0`, `ΔCanvasTexture = 0`, `decodeAudioDataDuringCast = 0`**.
    - **Âm thanh theo trận (`src/game/audioDecodeQueue.ts`)**: Hàng đợi ưu tiên (`PLAYER_CORE → PLAYER_VOICE → OTHER_SFX → OTHER_VOICE`) giải mã rảnh từng nhịp; không burst-decode trong lúc cast.
    - **`MatchResourceLoader` (`src/game/matchResourceLoader.ts`)**: Màn Boot chỉ nạp font + UI/icons; nạp trận tuần tự `images → rigs → shaders (time-sliced ~6 ms/nhịp) → audio`; hỗ trợ nạp thêm khi đổi tướng Trường luyện; giữ trần VRAM `350 MB` ở Thấp/Vừa (`selectHeroAtlasesWithinBudget`).
    - **Gỡ `backdrop-blur` phủ WebGL**: Bỏ `backdrop-filter` trên `.ui-panel`, `.ui-panel-brass`, `MobaDebugOverlay`, `TrainingDebugPanel`, thanh tab debug.
    - **Golden & `npm test`**: Xác minh `arch-a5` (`8b3905c`) **30/30 PASS**, còn `origin/main` (`5638fff`) đã có sẵn **4/30 PASS, 26/30 FAIL** do thay đổi upstream trong `5638fff` (`balance.config.ts`, `mobaAutoAttack.ts`, `damageHitLogic.ts`, `engine.ts` +1431 dòng). Không chạy `golden:update`. Đã sửa `package.json` `"test"` thành `tsx --test "src/**/*.test.ts"` để luôn chạy cả golden (tổng **260 test**: 234 pass, 26 fail golden có sẵn).
    - **HOÃN (chưa làm)**: P5 nén/đóng gói VRAM atlas (`vfxAtlas` chiếm 896.76 MB / 90.5% vs `heroSprite2D` 27.02 MB / 2.7%), hợp nhất quad VFX + UV uniform, tái dùng `BufferGeometry` vùng đánh, và shadow camera bám người chơi.

13. **U0–U6 (2026-12-22): Kiểm thử UI, sửa lỗi tối thiểu & bảo toàn hành vi mô phỏng**
    - **Runner E2E (`playwright-cli`)**: Container có sẵn `playwright-cli` toàn cục và Chromium headless SwiftShader, không có `@playwright/test`. Theo quy tắc không cài thêm thư viện nặng, triển khai `tests/e2e/runner.mjs` dùng `playwright-cli` và giữ `playwright.config.ts` + `tests/e2e/*.spec.ts` làm cấu hình/kịch bản chuẩn khi chạy ngoài container.
    - **`UI-003` (`btn-return-lobby`)**: Đổi `onReturnTitle` của `StateModals.tsx` từ `handleReturnToSelect` (`select`) sang `handleReturnToLobby` (`lobby`) + blur phần tử focus để khớp nhãn `"Màn Hình Chính"` và đồ thị `docs/UI_FLOW.md`.
    - **`UI-001`, `UI-002`, `UI-004`, `UI-005`, `UI-006`, `UI-008`**: Chỉ sửa giao diện/xử lý lỗi UI tối thiểu (bắt Promise reject clipboard, Escape đóng modal Lobby, sửa căn flex `PartyRoomScreen` ở `844x390`, bỏ trùng `data-testid`, đồng bộ `document.body.dataset.state` ngoài trận, và nâng toast lên `bottom-16 sm:bottom-20` với `pointer-events-none` khung ngoài). Không đổi logic gameplay hay RNG.
    - **`UI-010` (`visibilitychange`)**: Giữ nguyên `engine.ts:1813` (`handleVisibility()` chỉ `clearInputs()`, không tự `togglePause`) để tránh thay đổi hành vi mô phỏng/engine trong phạm vi UI; ghi nhận cho backlog engine.
    - **Golden baseline**: Không chạy `golden:update` và không sửa `tests/golden/*.json`. Xác minh cả tại `ui-baseline` (`b41808f`) và sau U5 đều giữ nguyên **4/30 PASS, 26/30 FAIL** (0 hồi quy mới).

14. **U7 (2026-12-22): Build E2E tách biệt, kiểm thử kết thúc trận & chọn tướng, sửa `UI-012`→`UI-019`**
    - **Tách bản build E2E**: Thêm script `"build:e2e": "VITE_E2E=1 vite build --outDir dist-e2e"`, giữ nguyên `"build": "vite build"` (`dist/`). Kiểm chứng live bằng Chromium: `dist/` **`hasHook: false`**, `dist-e2e/` **`hasHook: true`** (đủ 8 phương thức).
    - **Quy tắc trùng tướng PvP 1v1 (`UI-014`)**: Giữ nguyên thiết kế của engine (`createConfiguredBot()` cho phép mirror match và tự đổi skin Bot Zoro `'593'` → `'10642'`). Không thay đổi luật chơi.
    - **Giới hạn pha `'draw'` (`UI-016`)**: `GamePhase` hiện không có trạng thái `'draw'` riêng; `forceMatchEndForTest('draw')` tiếp tục ánh xạ sang `'gameover'` (`outcome = 'lose'`). Không thêm pha mô phỏng mới để giữ nguyên hành vi engine và golden baseline (`4/30 PASS, 26/30 FAIL`).
    - **Nguồn chỉ số hiển thị modal Chi tiết (`UI-019`)**: Giữ nguyên `src/catalog/tanks/registry.ts` (vì `mobaProfile.ts` và `uiFlow.ts` dùng `spec.baseHp` cho biểu đồ radar/phân vai), nhưng sửa `UI/screens/HeroSelectScreen.tsx` đọc `DEFAULT_BALANCE_CONFIG.heroes[selectedHero].maxHp * getModeRules(selectedMode).hpMultiplier` và `.maxMana` để số liệu HP/MP hiển thị khớp 100% với trận thực tế (VD Zoro: PvE/Training `120/120`, PvP `480/120`).


