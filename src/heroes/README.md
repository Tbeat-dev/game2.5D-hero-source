# Thư mục Tướng (`src/heroes/`)

Đây là bản đồ trung tâm cho toàn bộ **13 tướng** trong dự án. Mở bất kỳ thư mục `src/heroes/<tên_tướng>/index.ts` nào bạn sẽ thấy ngay:

- **Chỉ số & kỹ năng (`spec`)**: lấy từ `src/catalog/tanks/registry.ts`
- **Script action chạy trong game (`runtimeActionScript`)**: logic Q / E / R / nội tại (nằm trong `src/game/engine.ts`)
- **Combo cận chiến (`comboScript`)**: nằm trong `src/game/combos/combo_*.ts` (nếu có)
- **Đánh thường riêng (`basicAttackScript`)**: nằm trong `src/game/basicAutoAttack/basic_*.ts` (nếu có)
- **Script tham khảo gốc (`referenceActionScript`)**: file `*_actions.py` trong `public/heroes/<tướng>/code/` (chỉ để đối chiếu cơ chế, không chạy trực tiếp trên trình duyệt)
- **Sprite / Atlas VFX / Icon / Audio**: đường dẫn chính xác trong `public/heroes/<tướng>/`

## Quy ước chung

| Thành phần | Vị trí |
| --- | --- |
| Bản đồ từng tướng | `src/heroes/<heroId>/index.ts` |
| Chỉ số & mô tả chiêu | `src/catalog/tanks/registry.ts` |
| Dữ liệu frame/atlas VFX | `src/catalog/tanks/catalogData.ts`, `src/catalog/tanks/extraTankAnims.ts` |
| Dữ liệu đạn & âm thanh | `src/catalog/tanks/catalog.ts`, `src/catalog/tanks/extraTankCatalog.ts` |
| Cấu hình sprite 8 hướng | `src/game/tankSpriteCatalog.ts`, `src/render3d/heroSpriteScale.ts`, `src/game/heroCharacters.ts` |
| File ảnh / sprite / VFX / âm thanh | `public/heroes/<tên_tướng>/` |
| Chế độ chơi (chỉ PvP & Tập luyện rỗng) | `src/game/modes/index.ts` |

## Lưu ý đặt tên riêng đã được ghi chú rõ trong từng file

- **Thạch Sanh (`thanhgiong`)**: sprite & icon ở `public/heroes/thanhgiong/`, còn atlas VFX gốc, âm thanh và script `.py` ở `public/heroes/thach_sanh/`.
- **Panda (`panda`)**: combo & basic attack dùng tên gốc `combo_po.ts` / `basic_po.ts`.
- **Doraemon**: thư mục sprite viết hoa chữ S (`public/heroes/doraemon/Sprites/`).
- **Sasuke**: thư mục sprite số ít (`public/heroes/sasuke/sprite/`).
