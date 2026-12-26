# TIẾN ĐỘ TÁI CẤU TRÚC (PROGRESS)

> Nguồn sự thật duy nhất về tiến độ tái cấu trúc A0→A5 trên nhánh `refactor/arch-v2` (tách từ `main` tại tag `pre-arch-v2`).

## 1. Bảng trạng thái các pha

| Pha | Mô tả | Tag | Trạng thái |
| --- | --- | --- | --- |
| A0 | Vệ sinh repo (gom docs, archive tags, `.gitignore`, bỏ `docs` khỏi `tsconfig`, đo mốc) | `arch-a0` | **Xong** (`c154055`) |
| A1 | Engine headless & xác định (`rng.ts`, đồng hồ `dt`, `PlatformAdapter`, `InputSource`) | `arch-a1` | **Xong** (`9728779`) |
| A3 | Điều tra & xử lý 2 test Luffy cũ (+1 test Doraemon) | `arch-a3` | **Xong** (`a3b8db1`) |
| A2 | Golden-master test (`tests/golden/*.json`, `npm run golden:update`) | `arch-a2` | **Xong** (`3e8a25d`) |
| A4 | Mô hình đa tướng (`actors[]`, `team`, `controllerKind`, truy vấn mục tiêu, `BotController`) | `arch-a4` | **Xong** (`665c027`) |
| A5 | `GameModeRules`, `CameraController`, `MapRenderer` | `arch-a5` | **Xong** |
| P1 | Đo mốc trước tối ưu (`perfMetrics.ts`, `scripts/perf-first-cast.mjs`, `docs/PERF.md`) | `perf-p1` | **Xong** |
| P2 | Warmup shader + pool pre-size + `floatingTextFreePool(48)` + manifest Zoro/Kakashi + `AudioDecodeQueue` | `perf-p2` | **Xong** (10/10 tướng `Δ=0`) |
| P3 | Boot gọn + `MatchResourceLoader` + time-sliced upload (~6 ms) + trần VRAM 350 MB | `perf-p3` | **Xong** |
| P4 | Gỡ `backdrop-filter` trên mọi lớp phủ WebGL + cập nhật docs | `perf-p4` | **Xong** |
| U0 | Kiểm kê UI (`docs/UI_FLOW.md`), `data-testid`, hook `window.__TEST__` khóa cờ, nhật ký UI 200 sự kiện (`F8`) | `ui-u0` | **Xong** (`4bb4fad`) |
| U1 | Hạ tầng E2E (`playwright.config.ts`, `tests/e2e/helpers.ts`, `tests/e2e/runner.mjs`, 8 bất biến) | `ui-u1` | **Xong** (`e17e8d9`) |
| U2 | Unit test logic UI thuần (`node:test`, 20/20 PASS) | `ui-u2` | **Xong** (`d9d4e55`) |
| U3 | Kịch bản E2E & chạy live (`boot`, `hero-select`, `nav-screens`, `modals-stack`, `settings-keybinds`, `responsive`) | `ui-u3` | **Xong** (`eb43a53`) |
| U4 | Monkey exploration xác định (`seed=101`, `seed=202`, `docs/UI_MONKEY_REPORT.md`, `docs/UI_BUGS.md`) | `ui-u4` | **Xong** (`4587c0f`) |
| U5 | Sửa lỗi UI theo mức độ (7/11 đã sửa, 0 hồi quy golden) & xác minh lại E2E + monkey | `ui-u5` | **Xong** |
| U6 | Kế hoạch kiểm thử `docs/UI_TEST_PLAN.md`, cập nhật `PROGRESS.md`/`DECISIONS.md`, xuất patch | `ui-u6` | **Xong** (`43eb73f`) |
| U7 | Kiểm toán & E2E trúng đích (kết thúc trận × 3 chế độ, vòng lặp 20×, chọn 10 tướng, `build:e2e`, `UI-012`→`UI-019`) | `ui-u7` | **Xong** |

## 2. Mốc hiện tại
- Nhánh làm việc trong container: `main` (gốc baseline UI tại commit `b41808f`, tag `ui-baseline`, đồng bộ từ `origin/main` `5638fff`).
- Archive tags: `archive/docs-2026-12`, `archive/rewritten-backup` (đều trỏ tới `8ca854f`).
- Đã giữ lại `docs/3D_SKILL_VFX_GUIDE.md` vì `src/game/rules.test.ts:500` kiểm tra sự tồn tại của file này.
- Kiểm tra sau hoàn thiện P1–P4:
  - `npx tsc --noEmit`: **0 lỗi**
  - `npm test` (`tsx --test "src/**/*.test.ts"`): **260 test** (**234 pass**, **26 fail** golden có sẵn trên `origin/main` `5638fff`)
  - Golden trên cây sạch `arch-a5` (`8b3905c`): **30/30 PASS**; trên cây sạch `origin/main` (`5638fff`): **4/30 PASS, 26/30 FAIL** (không chạy `golden:update`)
  - `npm run build`: **PASS**
- Kiểm tra sau hoàn thiện U0–U6:
  - `npx tsc --noEmit`: **0 lỗi**
  - `npm run build` / `compile_applet`: **PASS**
  - `npm run test:ui:logic`: **20/20 PASS** (~2.5s)
  - `src/game/golden/golden.test.ts`: **4/30 PASS, 26/30 FAIL** (giống hệt `ui-baseline`, 0 hồi quy mới)
  - `npm run test:e2e:smoke`: **3/3 `RUN_OK`** (~137s SwiftShader: `boot`, `modals-stack`, `settings-keybinds`)
  - `node tests/e2e/runner.mjs --suite=nav-screens --seed=12345`: **6/6 màn `RUN_OK`** (~32s, 0 console error, 0 violation)
  - `node tests/e2e/runner.mjs --suite=monkey --seed=101 --actions=100`: **0 consoleErrors, 0 overlap** (chỉ 1 cảnh báo giả `POTENTIAL_SOFT_LOCK|bag`)
- Kiểm tra sau hoàn thiện U7:
  - `compile_applet` & `lint_applet` (`tsc --noEmit`): **0 lỗi / Build succeeded**
  - `npm run test:ui:logic`: **20/20 PASS**
  - `npx tsx --test src/game/u7MatchAndHero.test.ts`: **9/9 PASS** (kết thúc trận, reset, vòng lặp 20×, 10 tướng × 3 chế độ, 30/30 skill MP/CD, 4 skin Zoro, PvP mirror, training switch)
  - `src/game/golden/golden.test.ts`: **4/30 PASS, 26/30 FAIL** (giữ nguyên baseline `b41808f`, 0 hồi quy mới)
  - `npm run build` (`dist/`): **`hasHook: false`**; `npm run build:e2e` (`dist-e2e/`): **`hasHook: true`** (8/8 hàm)
  - `tests/e2e/u7-runner.mjs`: `--suite=hero` **PASS**, `--suite=match` PvE/PvP/Training **PASS**, vòng lặp 20× PvP **`domNodes: 293→293`, `raf: 2→2`, `heapMB: 22→22`, `activeVoicesCount: 0`**
  - Ảnh kiểm chứng U7: `tests/e2e/__screens__/u7-result-pve-win.png`, `u7-result-pve-lose.png`, `u7-result-pvp-win.png`, `u7-result-training-win.png`

## 3. Xuất patch & lệnh áp dụng (container không push được)
Các file patch đã xuất theo pha tại `docs/patches/`:
- `docs/patches/ui-u0.patch` (`ui-baseline..ui-u0`)
- `docs/patches/ui-u1.patch` (`ui-u0..ui-u1`)
- `docs/patches/ui-u2.patch` (`ui-u1..ui-u2`)
- `docs/patches/ui-u3.patch` (`ui-u2..ui-u3`)
- `docs/patches/ui-u4.patch` (`ui-u3..ui-u4`)
- `docs/patches/ui-u5.patch` (`ui-u4..ui-u5`)
- `docs/patches/ui-u6.patch` (`ui-u5..ui-u6`)
- `docs/patches/ui-u7.patch` (`ui-u6..ui-u7`)

Lệnh áp dụng trên máy đích từ cùng gốc baseline:
```bash
git apply docs/patches/ui-u0.patch \
  docs/patches/ui-u1.patch \
  docs/patches/ui-u2.patch \
  docs/patches/ui-u3.patch \
  docs/patches/ui-u4.patch \
  docs/patches/ui-u5.patch \
  docs/patches/ui-u6.patch \
  docs/patches/ui-u7.patch
```

## 4. Lỗi tồn đọng / Giới hạn đã ghi nhận
- `firstCast p99 / secondCast p99 ≤ 1.5` **chưa thể kết luận** trên SwiftShader CPU WebGL — cần chạy hướng dẫn 5 dòng trong `docs/PERF.md` trên PC iGPU / điện thoại.
- Golden test 26/30 mismatch có sẵn từ upstream commit `5638fff` (không sửa gameplay hay `tests/golden/*.json`).
- `UI-007` (2 chuỗi rAF song song khi `externalRenderActive=true`), `UI-009` (`390x844` `TEXT_OVERFLOW 24>15` khi resize từ ngang sang dọc), `UI-010` (`visibilitychange` chưa tự pause) đã ghi nhận trong `docs/UI_BUGS.md`.
- Cần kiểm chứng thêm trên phần cứng thật: 10 seed × 300 actions monkey, cảm ứng/safe-area iOS/Android, quyền Clipboard & Audio autoplay trên mobile.

## 5. Bước tiếp theo
- Đã hoàn tất chuỗi **U0→U7**. Còn kiểm chứng trên thiết bị thật (cảm ứng/safe-area iOS/Android, âm thanh loa thật, `UI-009` `390x844`, trận `moba-flow` dài) và các mục **HOÃN** P5.
