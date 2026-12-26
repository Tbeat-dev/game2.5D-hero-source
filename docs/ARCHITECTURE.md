# KIẾN TRÚC HỆ THỐNG (ARCHITECTURE)

Tài liệu này mô tả kiến trúc hiện tại và kiến trúc đích (lộ trình A0→A5 hướng tới MOBA 5v5) cho `2.5DGame` (Sylvan Sanctum).

## 1. Kiến trúc hiện tại (Mốc `pre-arch-v2` / `8ca854f`)

- **Lõi mô phỏng (`src/game/engine.ts`)**: ~12.736 dòng (435 KB), kiêm cả input trình duyệt, audio, đồng hồ (`performance.now`/`Date.now`), RNG (`Math.random` 103 chỗ), logic PvE/PvP/Training (`mode ===` ~78 chỗ), AI bot đơn (`this.bot` + `botBrain`), kỹ năng, đạn, vùng hiệu ứng và xuất snapshot.
- **Mô hình đấu sĩ**: đang giả định cặp `this.player` và `this.bot` (`isBot`), chưa có `actors[]`, `team`, `controllerKind` dùng chung.
- **Module đã tách tốt làm mẫu**:
  - `src/game/balance.config.ts` (nguồn số liệu đóng băng, override an toàn)
  - `src/game/leveling.ts`, `src/game/stats.ts`, `src/game/trainingDummies.ts`, `src/game/trainingDebug.ts`
  - `src/game/combos/`, `src/game/basicAutoAttack/`
  - `src/game/rules.ts` (các hàm quy tắc thuần)
- **Render 3D (`src/render3d/`)**:
  - `WorldRenderer.ts` (~6.951 dòng): renderer Three.js + camera controller + map arena + VFX 5 lớp.
  - Kiến trúc VFX 5 lớp (từ mẫu Thor E/R, trước đây lưu ở `archive/docs-2026-12:docs/3D_SKILL_VFX_GUIDE.md`):
    1. Vòng 3D đa tầng bám mặt đất (`RingGeometry` + `CircleGeometry` + pulse `RingGeometry`, `AdditiveBlending`, `depthWrite: false`).
    2. Tách sprite nằm bẹt theo mặt đất (`GROUND_SKILL_ANIMS`) và sprite billboard dựng đứng neo đất (`groundY + 0.25`).
    3. Hạt `InstancedMesh` 2 tầng màu (lớp ngoài + lõi sáng).
    4. Hitstop, camera shake và status VFX trên mục tiêu.
    5. Multi-atlas theo frame + âm thanh 2 pha (cast / nổ).
  - `UnitBars.ts` (~1.886 dòng): thanh HP/MP/XP 2D/overlay.
  - `gridArena.ts`, `SkillIndicator3D.ts`, `SkillRangeRing3D.ts`, `ornateRingAtlas.ts`, `sakugaVfx.ts`, `atlasFx.ts`, `luffyGear5Model.ts`, `narutoVfx.ts`.
- **UI (`src/components/`, `src/App.tsx`)**: HUD, Title/Lobby, `GraphicsSettingsModal`, `TrainingDebugPanel`, `MobaDebugOverlay`, `GoldScoreboard`.

## 2. Kiến trúc đích (Sau A0→A5)

### A1 — Engine headless & xác định
- `src/game/rng.ts`: RNG `mulberry32` có seed (`getState`/`setState`). Mô phỏng dùng `this.rng` (hoặc tham số `rng`); hiệu ứng thuần thị giác dùng `this.vfxRng` tách biệt để không làm lệch mô phỏng.
- Đồng hồ: thời gian trận do engine tự tích lũy qua `dt` truyền từ ngoài (không đọc `performance.now`/`Date.now` trong bước mô phỏng).
- `PlatformAdapter` & `InputSource`: tách canvas/DOM/input/audio khỏi vòng lặp mô phỏng. Có `createHeadlessEngine({ seed, mode, hero, botHero })` dùng `ScriptedInputSource` và stub rỗng.

### A2 — Golden-master test
- Bộ kịch bản xác định trong `tests/golden/<mode>_<hero>.json` cho 10 tướng × 3 chế độ (`pve`, `pvp`, `training`).
- Lệnh cập nhật có chủ đích: `npm run golden:update` (phải kèm ghi chú trong `docs/DECISIONS.md`).

### A3 — Đồng bộ 2 test Luffy cũ
- Điều tra gốc bằng `git log`/`git blame` và đưa toàn bộ test suite về xanh 100%.

### A4 — Mô hình đa tướng (N actors)
- `UnitTeam = 'blue' | 'red' | 'neutral'`, `ControllerKind = 'human' | 'bot' | 'none'`.
- Helper `isHostile(a, b)`, `teamOf(a)`.
- `this.actors: Player[]` là danh sách chính; `this.player` và `this.bot` giữ làm getter/setter tương thích ngược.
- Thay khái niệm "đối thủ duy nhất" (`opp`) bằng truy vấn: `hostilesNear(p, radius)`, `nearestHostile(p, filter)`, `primaryOpponent(p)`.
- `BotController` và `botBrains: Map<id, BotBrain>` dùng chung cho cả PvP 1v1 lẫn N bot.
- Snapshot bổ sung `heroes: ActorSnapshot[]` (giữ nguyên `player` và `bot`).

### A5 — `GameModeRules`, `CameraController`, `MapRenderer`
- `src/game/modes/`: interface `GameModeRules` và registry `MODE_RULES` cho `'pve' | 'pvp' | 'training'` (và chế độ test `'sandbox5'`).
- Truy vấn `rules.features.*`, `rules.hpMultiplier`, `rules.worldBounds()` thay cho nhánh `mode === '...'` và hằng `WORLD_WIDTH`/`WORLD_HEIGHT` cứng.
- `src/render3d/CameraController.ts`: tách điều khiển camera (`hd2d`/`close`/`iso`, damp, zoom, kéo, kẹp biên) khỏi `WorldRenderer.ts`.
- `src/render3d/MapRenderer.ts`: giao diện `{ load(), dispose(), groundHeightAt(), setVisibleRegion() }` và `GridArenaMapRenderer` bọc `gridArena.ts`.

## 3. Các chỗ `mode === '...'` chưa thể thay bằng `GameModeRules` (cập nhật ở A5)
- Trong `src/game/engine.ts` và `src/game/rules.ts`: **0** chỗ `this.mode === '...'` / `mode === '...'` theo chế độ chơi còn sót lại (chỉ còn 3 biến cục bộ `mode` của đòn đánh thường `'normal' | 'narutoQ' | 'kakashiEmpower'` tại `engine.ts:7636, 7742, 7835`).
- Các chỗ ngoài `engine.ts` / `rules.ts` được giữ nguyên vì là cấu hình/UI/nhãn riêng biệt:
  - `src/game/leveling.ts` (2 chỗ): kiểm tra `enabledModes` theo `balance.config.ts`.
  - `src/game/screenState.ts` (2 chỗ): nhãn hiển thị trạng thái màn hình.
  - `src/game/combos/comboEngine.ts` (1 chỗ): nhánh chế độ nội bộ của combo.
  - `src/game/heroVfxManifest.ts` (1 chỗ): lọc asset VFX cần tải trước theo chế độ.
- `WORLD_WIDTH` / `WORLD_HEIGHT` trong `engine.ts`: toàn bộ truy cập runtime (minimap, dummy tuần tra, blink destination, resolveCircleObstacles) đã chuyển sang `this.getArenaBounds()` (`getWorldBounds(this.mode)`); `WORLD_WIDTH`/`WORLD_HEIGHT` trong `rules.ts` giữ làm giá trị mặc định cho 3 chế độ arena hiện có.
- `MapRenderer` (`src/render3d/MapRenderer.ts`) và `CameraController` (`src/render3d/CameraController.ts`) đã sẵn sàng cho `MobaMapRenderer` và preset camera `'moba'` ở các pha A6–A9.
