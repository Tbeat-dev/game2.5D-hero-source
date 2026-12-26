# KIỂM KÊ GIAO DIỆN & ĐỒ THỊ CHUYỂN MÀN HÌNH (UI_FLOW)

> Mô hình kỳ vọng cho U0→U6. Đối chiếu tự động trong `src/game/uiFlow.ts` và `tests/e2e/monkey.spec.ts`.

## 1. Quy ước `data-testid`
- Màn hình chính: `screen-<tên>` (gắn trên `<main data-screen="..." data-testid="screen-...">`) kèm testid thành phần cũ (`lobby-screen`, `title-overlay`, `bag-screen`, `profile-screen`, `ranked-screen`, `party-screen`, `shop-screen`, `world-load-overlay`, `prematch-vs-screen`).
- Nút hành động: `btn-<hành động>` (`btn-mute`, `btn-pause`, `btn-restart`, `btn-resume`, `btn-return-lobby`, `btn-close-settings`, `btn-done-settings`, `btn-copy-ui-log`, giữ nguyên các testid cũ như `open-graphics-settings`, `lobby-play-btn`, `detail-start-match-btn`).
- Thẻ tướng: `hero-card-<id>`.
- Chỉ số HUD/kết quả: `hud-<trường>` (`hud-fps`, `hud-match-bar`, `hud-match-timer`, `hud-bot-hp`, `hud-result-heading`, `hud-result-mode`, `hud-result-opponent`, `hud-result-time`).
- Hộp thoại/modal: `modal-<tên>` (`modal-paused`, `modal-victory`, `modal-gameover`, `graphics-settings-modal`, `lobby-settings-panel`, `moba-debug-overlay`, `training-debug-panel`, `chunk-debug-hud`).

## 2. Danh sách màn hình, modal & overlay

| Màn hình / Modal | File thực thi | Điều kiện hiển thị | State liên quan | Nút / hành động chính |
| --- | --- | --- | --- | --- |
| `boot` | `src/components/WorldLoadOverlay.tsx` | `screen === 'boot'` | `bootProgress` | Thử lại (`onRetry`), bấm đổi mẹo chiến đấu |
| `lobby` | `UI/screens/LobbyScreen.tsx` | `screen === 'lobby'` | `lobbyPrefs`, `mobaProfile`, `settingsOpen`, `mailOpen` | Vào trận (`lobby-play-btn`), Đổi chế độ (`lobby-mode-toggle`), Dock (`select`, `profile`, `shop`, `ranked`, `party`, `bag`), Hồ sơ (`lobby-profile-btn`), Hộp thư, Cài đặt nhanh (`lobby-settings-btn`), Toàn màn hình (`lobby-fullscreen-button`) |
| `select` | `UI/screens/HeroSelectScreen.tsx` | `screen === 'select'` | `selectedHero`, `selectedSkin`, `selectedMode`, `selectedBotHero`, `keyBindings` | 10 thẻ tướng (`hero-card-<id>`), Chế độ (`mode-training-btn`, `mode-pve-btn`, `mode-pvp-btn`, `mode-pvp3v3-btn`), Vào trận (`detail-start-match-btn`), Quay lại (`select-back-lobby-btn`, `detail-back-list-btn`) |
| `shop` | `UI/screens/ShopScreen.tsx` | `screen === 'shop'` | `mobaProfile` | Lọc danh mục (`shop-cat-*`), Mua vật phẩm (`shop-item-*`), Quay lại (`page-back-btn`) |
| `profile` | `UI/screens/ProfileScreen.tsx` | `screen === 'profile'` | `mobaProfile`, `lobbyPrefs.playerName`, `drawerOpen` | Tab hồ sơ (`profile-tab-*`), sửa bio/danh hiệu, mở Cửa hàng, Quay lại (`page-back-btn`) |
| `ranked` | `UI/screens/RankedScreen.tsx` | `screen === 'ranked'` | `mobaProfile`, `modalView` | Mốc thưởng (`ranked-open-milestones-btn`, `milestone-*`), Vào trận (`ranked-start-btn`), Tổ đội, Cửa hàng, Quay lại (`page-back-btn`) |
| `party` | `UI/screens/PartyRoomScreen.tsx` | `screen === 'party'` | `mobaProfile`, `selectedHero` | Mời ô tổ đội (`party-invite-slot-*`), Vào trận (`party-start-btn`), Cửa hàng, Quay lại |
| `bag` | `UI/screens/BagScreen.tsx` | `screen === 'bag'` | `mobaProfile` | Lọc loại (`bag-cat-*`), Dùng thử vật phẩm (`bag-use-sample-btn`), Cửa hàng, Quay lại (`page-back-btn`) |
| `loading` | `src/components/celestial/PreMatchVsScreen.tsx` | `screen === 'loading'` | `loadProgress`, `worldReady`, `world3dError` | Khi lỗi: Thử lại (`onRetry`), Về Sảnh (`onCancel`) |
| `ingame` (HUD) | `src/components/GameHud.tsx` | `screen === 'ingame' && hud.phase !== 'title'` | `hud`, `keyBindings`, `selectedMode` | Âm thanh (`btn-mute`), Tạm dừng (`btn-pause`), Chơi lại (`btn-restart`), Cài đặt (`open-graphics-settings`), Kỹ năng Q/E/R (`skill-slot-*`), Phép (`summoner-heal-slot`, `summoner-flash-slot`), Đánh thường (`mobile-basic-attack-btn`), Đổi tướng (`squad-hero-*`) |
| Modal Tạm dừng / Kết quả | `src/components/StateModals.tsx` | `screen === 'ingame' && hud.phase in ['paused','victory','gameover']` | `hud.phase`, `hud.mode`, `hud.elapsedSeconds` | Tiếp tục (`btn-resume`), Chơi lại (`btn-restart`), Màn hình chính (`btn-return-lobby`) |
| Modal Cài đặt nâng cao | `src/components/GraphicsSettingsModal.tsx` | `graphicsOpen === true` | `graphicsSettings`, `keyBindings`, `cameraPreset` | Tab đồ họa/phím tắt, Preset (`gfx-preset-*`), Tầm nhìn, Rung màn hình, Trục Y camera, Toàn màn hình, Rebind (`rebind-*`), Đặt lại (`reset-keybindings`), Sao chép nhật ký lỗi (`btn-copy-ui-log`, phím `F8`), Đóng/Xong (`btn-close-settings`, `btn-done-settings`) |
| Modal Cài đặt nhanh / Hộp thư | `UI/screens/LobbyScreen.tsx` | `settingsOpen` / `mailOpen` (chỉ ở `lobby`) | local state trong `LobbyScreen` | Tên người chơi, Chất lượng, FPS, VFX, Rung, Link mở cài đặt nâng cao, Nhận quà thư, Đóng |
| Debug MOBA / Luyện tập | `src/components/MobaDebugOverlay.tsx`, `src/components/TrainingDebugPanel.tsx` | `mobaDebugOpen && screen === 'ingame'` (phím `B`) | `mobaDebugSnap`, `trainingDebugSnap`, `debugTab` | Ghi đè tốc đánh, tăng/reset cấp, spawn bù nhìn, hồi đầy, reset hồi chiêu, đóng (`✕`) |
| Chunk Debug HUD | `src/App.tsx` | `chunkDebugOpen && chunkDebugStats` (phím `F3`) | `chunkDebugStats` | Chỉ hiển thị chỉ số (không chặn thao tác), bấm `F3` để ẩn |
| Radar Minimap Luyện tập | `src/components/TrainingRadarMinimap.tsx` | `selectedMode === 'training' && screen === 'ingame'` | renderer3d training map | Tạo hố, bật debug map, nhảy khu vực, reset seed map |

## 3. Đồ thị chuyển màn hình kỳ vọng

| Từ | Sự kiện | Đến | Ghi chú / Ngoại lệ |
| --- | --- | --- | --- |
| `boot` | `boot_complete` | `lobby` | Mặc định sau khi nạp UI & biểu tượng |
| `boot` | `autostart` | `loading` | Khi URL có `?autostart=1` |
| `lobby` | `open_select` | `select` | Nút Anh Hùng / Spotlight |
| `lobby` | `open_shop` | `shop` | Nút Cửa Hàng / nút `+` tiền tệ / banner |
| `lobby` | `open_profile` | `profile` | Nút Hồ Sơ / avatar góc trái |
| `lobby` | `open_ranked` | `ranked` | Nút Xếp Hạng / banner mùa 4 |
| `lobby` | `open_party` | `party` | Nút Tổ Đội / thanh chat |
| `lobby` | `open_bag` | `bag` | Nút Túi đồ (nếu mở từ dock) |
| `lobby` | `start_match` | `loading` | Nút `lobby-play-btn` |
| `select` | `back_to_lobby` | `lobby` | `select-back-lobby-btn` |
| `select` | `open_shop` | `shop` | Nút `+` tiền tệ |
| `select` | `start_match` | `loading` | `detail-start-match-btn` |
| `shop` | `back_to_lobby` | `lobby` | `page-back-btn` |
| `profile` | `back_to_lobby` | `lobby` | `page-back-btn` |
| `profile` | `open_shop` | `shop` | Nút `+` tiền tệ |
| `ranked` | `back_to_lobby` | `lobby` | `page-back-btn` |
| `ranked` | `open_party` | `party` | Nút Tổ đội |
| `ranked` | `open_shop` | `shop` | Nút `+` tiền tệ |
| `ranked` | `start_match` | `loading` | `ranked-start-btn` (đặt chế độ `pvp`) |
| `party` | `back_to_lobby` | `lobby` | Nút quay lại |
| `party` | `open_shop` | `shop` | Nút `+` tiền tệ |
| `party` | `start_match` | `loading` | `party-start-btn` (đặt chế độ `pvp`) |
| `bag` | `back_to_lobby` | `lobby` | `page-back-btn` |
| `bag` | `open_shop` | `shop` | Nút `+` tiền tệ |
| `loading` | `world_ready` | `ingame` | Sau khi `MatchResourceLoader` hoàn tất |
| `loading` | `cancel_loading` | `lobby` | Khi có lỗi nạp 3D (`world3dError`) và bấm Về Sảnh |
| `loading` | `retry_loading` | `loading` | Tăng `loadAttempt` khi lỗi nạp |
| `ingame` | `restart_match` | `ingame` | `btn-restart` (HUD hoặc `StateModals`) |
| `ingame` | `return_to_select` | `select` | Hiện tại `btn-return-lobby` gọi `handleReturnToSelect()` (ghi nhận lỗi lệch nhãn ở U5!) |
| `ingame` | `return_to_lobby` | `lobby` | Mục tiêu chuẩn sau U5 |

## 4. Hook E2E (`window.__TEST__`) & Nhật ký lỗi UI
- `window.__TEST__` chỉ được gắn khi `(VITE_E2E === '1' || VITE_E2E === 'true' || MODE === 'test')` và (`?e2e=1` hoặc `MODE === 'test'`). Bản build production mặc định **không** lộ hook.
- Nhật ký UI (`src/game/uiLog.ts`): vòng đệm 200 mục (`screen_change`, `console.error`, `console.warn`, `window.error`, `unhandledrejection`). Sao chép qua nút **Sao chép nhật ký lỗi (F8)** trong `GraphicsSettingsModal` hoặc phím `F8`. Không gửi dữ liệu ra ngoài.
