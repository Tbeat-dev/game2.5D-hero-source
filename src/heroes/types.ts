import type { HeroId, TankId } from '../catalog/tanks/catalog';
import type { HeroSpec } from '../catalog/tanks/registry';

export interface HeroFolderPaths {
  /** Thư mục tài nguyên gốc trong public/ */
  assetsDir: string;
  /** Thư mục chứa sprite 8 hướng (Idle / Running / Attack) */
  spritesDir: string;
  /** Thư mục chứa atlas VFX chiêu thức / hiệu ứng */
  vfxDir: string;
  /** Thư mục chứa icon tướng & kỹ năng */
  iconsDir: string;
  /** Thư mục chứa âm thanh kỹ năng / hiệu ứng */
  audioDir: string;
  /** Thư mục lồng tiếng (nếu có) */
  voiceDir?: string;
  /** Script action Python tham khảo gốc (chỉ dùng đối chiếu, không chạy trực tiếp) */
  referenceActionScript?: string;
  /** File TypeScript thực thi logic Q/E/R/nội tại chính trong game */
  runtimeActionScript: string;
  /** File combo cận chiến riêng (nếu có) */
  comboScript?: string;
  /** File đánh thường riêng (nếu có) */
  basicAttackScript?: string;
  /** File manifest/atlas bổ sung (nếu có) */
  manifestFile?: string;
}

export interface HeroFolderEntry {
  id: HeroId;
  tankId: TankId;
  spec: HeroSpec;
  paths: HeroFolderPaths;
}
