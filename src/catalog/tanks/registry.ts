import { DEFAULT_BALANCE_CONFIG } from '../../game/balance.config';
import type { HeroId, TankId } from './catalog';
import { HERO_TO_TANK_ID, TANK_CATALOG } from './catalog';

function skillMpCost(heroId: HeroId, slot: 'q' | 'e' | 'r'): { cost: number; costLabel: string } {
  const cost = DEFAULT_BALANCE_CONFIG.heroes[heroId].skills[slot].manaCost;
  return { cost, costLabel: `${cost} MP` };
}

export type AttackSchool = 'physical' | 'energy';

export interface HeroSkillUiSpec {
  key: 'Q' | 'E' | 'R';
  nativeId?: number;
  name: string;
  shortName: string;
  cooldownLabel: string;
  cost: number;
  costLabel: string;
  color: string;
  iconUrl?: string;
  description: string;
  maxCharges?: number;
}

export interface HeroSpec {
  id: HeroId;
  tankId?: TankId;
  name: string;
  title: string;
  subtitle: string;
  role: 'marksman' | 'fighter' | 'mage';
  roleLabel: string;
  nativeModule: string;
  attackSchool: AttackSchool;
  color: string;
  accent: string;
  avatarUrl?: string;
  baseHp: number;
  baseMana: number;
  baseAd: number;
  baseAp: number;
  speed: number;
  radius: number;
  attackRange: number;
  attackCooldown: number;
  passiveName: string;
  passiveIconUrl?: string;
  passiveSummary: string;
  introBark: string;
  killBark: string;
  skills: {
    q: HeroSkillUiSpec;
    e: HeroSkillUiSpec;
    r: HeroSkillUiSpec;
  };
}

export const HERO_REGISTRY: Record<HeroId, HeroSpec> = {
  zoro: {
    id: 'zoro',
    tankId: '10000077',
    name: 'Zoro',
    title: 'Đệ Nhất Kiếm Hào · Tam Đao Lưu',
    subtitle: 'Tank ID 10000077 · zoro_actions',
    role: 'fighter',
    roleLabel: 'Đấu Sĩ · Vật Lý',
    nativeModule: 'zoro_actions',
    attackSchool: 'physical',
    color: '#2f754d',
    accent: '#4ade80',
    avatarUrl: TANK_CATALOG['10000077'].avatarUrl,
    baseHp: 740,
    baseMana: 420,
    baseAd: 64,
    baseAp: 25,
    speed: 230,
    radius: 22,
    attackRange: 336,
    attackCooldown: 0.8,
    passiveName: 'Dấu Ấn Ác Quỷ (351112)',
    passiveIconUrl: '/heroes/zoro/icons/zoro_passive_onigiri.png',
    passiveSummary:
      'Kỹ năng gắn Dấu Quỷ 3s: đòn chém cận chiến trúng hồi 25% AD và giảm 0.5s hồi chiêu; hạ mục tiêu có dấu hồi ngay Q.',
    introBark: 'Tam Đao Lưu đã xuất kiếm! Không kẻ nào cản bước Đệ Nhất Kiếm Hào.',
    killBark: 'Nhát kiếm này vẫn chưa phải giới hạn của Tam Đao Lưu!',
    skills: {
      q: {
        key: 'Q',
        nativeId: 351201,
        name: 'Nhất Thiểm (351201)',
        shortName: 'Nhất Thiểm',
        cooldownLabel: '10s',
        ...skillMpCost('zoro', 'q'),
        color: '#4ade80',
        iconUrl: '/heroes/zoro/icons/buff_suolong01.jpg',
        description:
          'Trễ 50ms rồi dịch chuyển tối đa 212, chém dải dài 212 gây 207% AD, làm chậm, tăng 40% tốc đánh & cường hóa 3 đòn chém diện rộng.',
      },
      e: {
        key: 'E',
        nativeId: 351301,
        name: 'Tam Thiên Thế Giới (351301)',
        shortName: 'Phiền Não',
        cooldownLabel: '1.5s · 3 lần',
        ...skillMpCost('zoro', 'e'),
        color: '#22d3ee',
        iconUrl: '/heroes/zoro/icons/buff_suolong03.jpg',
        maxCharges: 3,
        description:
          '3 tích trữ (hồi 10s/lần). Bắn kiếm khí xuyên tường tầm 212: 322% AD + 5% HP mất sát thương chuẩn, chậm 50%.',
      },
      r: {
        key: 'R',
        nativeId: 351401,
        iconUrl: '/heroes/zoro/icons/zoro_r_ashura.png',
        name: 'Cửu Thuật Kiếm (351401)',
        shortName: 'Phản Kiếm',
        cooldownLabel: '10s',
        ...skillMpCost('zoro', 'r'),
        color: '#fbbf24',
        description:
          'Vào thế đỡ đạn 2s: chặn đạn địch để tích lượt phản kích (150% AD xuyên tường, ấn R hoặc Chuột Phải để bắn).',
      },
    },
  },
  apocalypse: {
    id: 'apocalypse',
    tankId: '10000072',
    name: 'Apocalypse',
    title: 'Pháo Đài Khải Huyền · Liên Xạ',
    subtitle: 'Tank ID 10000072 · apocalypse_actions',
    role: 'marksman',
    roleLabel: 'Xạ Thủ · Vật Lý',
    nativeModule: 'apocalypse_actions',
    attackSchool: 'physical',
    color: '#376f77',
    accent: '#e58253',
    avatarUrl: TANK_CATALOG['10000072'].avatarUrl,
    baseHp: 680,
    baseMana: 420,
    baseAd: 58,
    baseAp: 20,
    speed: 225,
    radius: 22,
    attackRange: 580,
    attackCooldown: 0.75,
    passiveName: 'Kiên Nghị & Bắn Nhanh',
    passiveIconUrl: '/heroes/apocalypse/icons/apocalypse_passive_rapid.png',
    passiveSummary:
      'Đánh thường 150% AD; mỗi 3s hoặc sau Q/E/R bắn loạt 3 viên. Dưới 50% HP (30s CD): giải khống chế, hồi 10% + 4%/s (5s).',
    introBark: 'Hệ thống nạp đạn Khải Huyền sẵn sàng — quét sạch chiến trường!',
    killBark: 'Mục tiêu đã bị oanh kích tan tác!',
    skills: {
      q: {
        key: 'Q',
        nativeId: 346201,
        iconUrl: '/heroes/apocalypse/icons/buff_tianqi01.jpg',
        name: 'Chấn Động Oanh Kích (346201)',
        shortName: 'Oanh Kích',
        cooldownLabel: '6s',
        ...skillMpCost('apocalypse', 'q'),
        color: '#f97316',
        description:
          'Trễ 0.1s oanh kích đường thẳng 210x72 gây 150% AD, tăng 50% tốc chạy trong 2s & nạp 2 lần Liên Xạ.',
      },
      e: {
        key: 'E',
        nativeId: 346401,
        iconUrl: '/heroes/apocalypse/icons/apocalypse_e_scatter.png',
        name: 'Bách Phát Bách Trúng (346401)',
        shortName: 'Tản Xạ',
        cooldownLabel: '8s',
        ...skillMpCost('apocalypse', 'e'),
        color: '#fbbf24',
        description:
          'Đẩy lùi địch trong quạt 30° tầm 140 ra 120 và bắn 5 đạn tầm 210 (160% AD/viên, tối đa 250% lên 1 mục tiêu), làm chậm 50% 2s.',
      },
      r: {
        key: 'R',
        nativeId: 346301,
        iconUrl: '/heroes/apocalypse/icons/buff_tianqi02.jpg',
        name: 'Phi Đạn Bạo Phá (346301)',
        shortName: 'Phi Đạn',
        cooldownLabel: '25s',
        ...skillMpCost('apocalypse', 'r'),
        color: '#ef4444',
        description:
          'Bắn tên lửa xuyên tường tầm 210: nổ bán kính 120 tại địch đầu tiên gây 203%–518% AD theo quãng bay + choáng 0.5s.',
      },
    },
  },
  chopper: {
    id: 'chopper',
    tankId: '10000029',
    name: 'Chopper',
    title: 'Bác Sĩ Tuần Lộc · Hộ Vệ Năng Lượng',
    subtitle: 'Tank ID 10000029 · chopper_actions',
    role: 'mage',
    roleLabel: 'Hỗ Trợ · Năng Lượng',
    nativeModule: 'chopper_actions',
    attackSchool: 'energy',
    color: '#8a6337',
    accent: '#8bcf76',
    avatarUrl: TANK_CATALOG['10000029'].avatarUrl,
    baseHp: 700,
    baseMana: 460,
    baseAd: 34,
    baseAp: 58,
    speed: 222,
    radius: 22,
    attackRange: 480,
    attackCooldown: 0.8,
    passiveName: 'Khiên Kẹo Bông (304111)',
    passiveIconUrl: '/heroes/chopper/icons/chopper_passive_cotton.png',
    passiveSummary:
      'Vào trận có khiên bằng 25% HP tối đa; khi vỡ, tự phục hồi khiên sau 15 giây.',
    introBark: 'Đừng lo! Ta sẽ chữa trị đồng đội và thổi bay kẻ địch!',
    killBark: 'Lộc Lộc Ba phát huy uy lực tối đa!',
    skills: {
      q: {
        key: 'Q',
        nativeId: 304201,
        iconUrl: '/heroes/chopper/icons/buff_xiaolimao03.jpg',
        name: 'Hồi Phục Đồng Đội (304201)',
        shortName: 'Trị Liệu',
        cooldownLabel: '6s',
        ...skillMpCost('chopper', 'q'),
        color: '#4ade80',
        description:
          'Hồi cho bản thân trong tầm 140 lượng máu 240% AP và tăng 50% tốc chạy 3s.',
      },
      e: {
        key: 'E',
        nativeId: 304401,
        iconUrl: '/heroes/chopper/icons/buff_xiaolimao01.jpg',
        name: 'Lộc Lộc Ba (304401)',
        shortName: 'Sóng Đẩy',
        cooldownLabel: '4s · 2 lần',
        ...skillMpCost('chopper', 'e'),
        color: '#34d399',
        maxCharges: 2,
        description:
          '2 tích trữ (hồi 8s/lần). Sóng năng lượng tầm 210 xuyên mục tiêu gây 226% AP, chậm 40% 2s & đẩy lùi 140.',
      },
      r: {
        key: 'R',
        nativeId: 304301,
        iconUrl: '/heroes/chopper/icons/buff_xiaolimao02.jpg',
        name: 'Hào Quang Bảo Hộ (304301)',
        shortName: 'Hào Quang',
        cooldownLabel: '25s (sau 6s)',
        ...skillMpCost('chopper', 'r'),
        color: '#8bcf76',
        description:
          'Bật hào quang 6s (tầm 210): mỗi 0.5s hồi 70% AP cho đồng minh; bản thân giảm 50% sát thương & tăng 50% tốc chạy.',
      },
    },
  },
  panda: {
    id: 'panda',
    tankId: '10000003',
    name: 'Panda',
    title: 'Kung Fu Gấu Trúc · Đại Hiệp Mê Tung',
    subtitle: 'Tank ID 10000003 · panda_actions',
    role: 'fighter',
    roleLabel: 'Đấu Sĩ · Hút Máu',
    nativeModule: 'panda_actions',
    attackSchool: 'physical',
    color: '#315c86',
    accent: '#e3a85d',
    avatarUrl: TANK_CATALOG['10000003'].avatarUrl,
    baseHp: 780,
    baseMana: 420,
    baseAd: 62,
    baseAp: 20,
    speed: 228,
    radius: 22,
    attackRange: 336,
    attackCooldown: 0.8,
    passiveName: 'Bánh Bao Hồi Phục (301100)',
    passiveIconUrl: '/heroes/panda/icons/panda_passive_paw.png',
    passiveSummary: 'Mỗi đòn cận chiến đánh thường trúng đích hồi 1.5% HP tối đa.',
    introBark: 'Màn thầu nóng hổi và Kung Fu Mê Tung đã sẵn sàng nhập cuộc!',
    killBark: 'Tâm tĩnh như nước, chiêu thức dứt khoát!',
    skills: {
      q: {
        key: 'Q',
        nativeId: 301201,
        iconUrl: '/heroes/panda/icons/buff_xiongmao02.jpg',
        name: 'Tĩnh Tâm Như Nước (301201)',
        shortName: 'Tĩnh Tâm',
        cooldownLabel: '8s',
        ...skillMpCost('panda', 'q'),
        color: '#38bdf8',
        description:
          'Dùng được khi bị choáng! Giải khống chế, nhận khiên 15% HP (4s), kéo địch trong 192 về 72, choáng 0.5s & gây 157% AD.',
      },
      e: {
        key: 'E',
        nativeId: 301401,
        iconUrl: '/heroes/panda/icons/buff_xiongmao04.jpg',
        name: 'Dã Tính Lăn Lộn (301401)',
        shortName: 'Lăn Tròn',
        cooldownLabel: '6s',
        ...skillMpCost('panda', 'e'),
        color: '#fb923c',
        description:
          'Lăn 212 với tốc độ 720 qua địch: gây 171% AD, choáng 1s và làm chậm 50% trong 2s.',
      },
      r: {
        key: 'R',
        nativeId: 301301,
        iconUrl: '/heroes/panda/icons/buff_xiongmao03.jpg',
        name: 'Mê Tung Đại Hiệp (301301)',
        shortName: 'Mê Tung',
        cooldownLabel: '20s (sau 5s)',
        ...skillMpCost('panda', 'r'),
        color: '#f59e0b',
        description:
          'Áp sát địch trong 212 gây 233% AD (100% hút máu), bật hào quang 5s: mỗi 0.25s gây 25% AD + hút máu + chậm 50%; phản 50% AP khi trúng đòn năng lượng.',
      },
    },
  },
  thor: {
    id: 'thor',
    tankId: '10000039',
    name: 'Thor',
    title: 'Lôi Thần Asgard · Sấm Sét Hủy Diệt',
    subtitle: 'Tank ID 10000039 · thor_actions',
    role: 'mage',
    roleLabel: 'Pháp Sư · Năng Lượng',
    nativeModule: 'thor_actions',
    attackSchool: 'energy',
    color: '#315c86',
    accent: '#60a5fa',
    avatarUrl: TANK_CATALOG['10000039'].avatarUrl,
    baseHp: 650,
    baseMana: 480,
    baseAd: 34,
    baseAp: 60,
    speed: 224,
    radius: 22,
    attackRange: 480,
    attackCooldown: 0.8,
    passiveName: 'Dấu Ấn Lôi Thần (313101)',
    passiveIconUrl: '/heroes/thor/icons/thor_passive_mark.png',
    passiveSummary:
      'Kỹ năng Q/E/R trúng máu gây thêm 3% HP tối đa sát thương chuẩn & tích dấu (4s); đủ 3 dấu làm choáng 1.5s và miễn dấu 3s.',
    introBark: 'Sức mạnh Mjolnir hội tụ — cơn thịnh nộ của Lôi Thần giáng xuống!',
    killBark: 'Không kẻ nào chịu nổi ba tầng Lôi Ấn!',
    skills: {
      q: {
        key: 'Q',
        nativeId: 313201,
        iconUrl: '/heroes/thor/icons/buff_leishenb1.jpg',
        name: 'Xích Lôi (313201)',
        shortName: 'Xích Lôi',
        cooldownLabel: '3s · 2 lần',
        ...skillMpCost('thor', 'q'),
        color: '#38bdf8',
        maxCharges: 2,
        description:
          '2 tích trữ (hồi 6s/lần). Tia sét bám mục tiêu tầm 210 gây 193% AP, nảy tối đa 5 địch trong 210 (giảm 25%/lần nảy).',
      },
      e: {
        key: 'E',
        nativeId: 313401,
        iconUrl: '/heroes/thor/icons/buff_leishenr.jpg',
        name: 'Thiên Lôi (313401)',
        shortName: 'Thiên Lôi',
        cooldownLabel: '8s',
        ...skillMpCost('thor', 'e'),
        color: '#fbbf24',
        description:
          'Đánh dấu vị trí trong tầm 210, sau 0.6s sét đánh bán kính 120 gây 229% AP năng lượng + choáng 1s.',
      },
      r: {
        key: 'R',
        nativeId: 313301,
        iconUrl: '/heroes/thor/icons/buff_leishenk.jpg',
        name: 'Búa Sét (313301)',
        shortName: 'Búa Sét',
        cooldownLabel: '25s',
        ...skillMpCost('thor', 'r'),
        color: '#818cf8',
        description:
          'Trễ 0.15s ném búa tầm 210: nổ 170% AP bán kính 192 & để lại trường sét 4s (tồn tại cả khi chết), giật 4 lần x 85% AP + chậm 50%.',
      },
    },
  },
  naruto: {
    id: 'naruto',
    tankId: '10000044',
    name: 'Naruto',
    title: 'Cửu Vĩ Nhẫn Giả · Tiên Nhân Thuật',
    subtitle: 'Tank ID 10000044 · naruto_actions',
    role: 'fighter',
    roleLabel: 'Sát Thủ · Cận Chiến',
    nativeModule: 'naruto_actions',
    attackSchool: 'physical',
    color: '#c2410c',
    accent: '#f97316',
    avatarUrl: TANK_CATALOG['10000044'].avatarUrl,
    baseHp: 625,
    baseMana: 100,
    baseAd: 68,
    baseAp: 20,
    speed: 225,
    radius: 18,
    attackRange: 114,
    attackCooldown: 0.7,
    passiveName: 'Chakra & Cửu Vĩ Cuồng Nộ',
    passiveIconUrl: '/heroes/naruto/icons/naruto_passive_kyuubi.png',
    passiveSummary:
      'Mỗi 3s hồi +10 MP. Đòn thường hút 5 MP, giảm 5% hồi chiêu còn lại và đánh dấu Phân Thân (4 cộng dồn nổ 10% Máu tối đa chuẩn + chậm 50%). Hạ gục hồi +50 MP & kích hoạt Cửu Vĩ 6s (150% sát thương & 50% hút máu).',
    introBark: 'Đừng bao giờ bỏ cuộc! Đó chính là nhẫn đạo của ta — Dattebayo!',
    killBark: 'Rasengan! Sức mạnh của Cửu Vĩ chưa dừng lại đâu!',
    skills: {
      q: {
        key: 'Q',
        nativeId: 318201,
        iconUrl: '/heroes/naruto/icons/buff_xuanwo_e.jpg',
        name: 'Ảnh Phân Thân Chi Thuật (318201)',
        shortName: 'Phân Thân',
        cooldownLabel: '5s',
        cost: 25,
        costLabel: '25 MP',
        color: '#f59e0b',
        description:
          'Tạo ngay 1 Ảnh Phân Thân giống hệt Naruto tại vị trí kích hoạt trong làn khói trắng (tồn tại 5s). Phân thân có thể chịu sát thương và tự động truy đuổi, đánh thường phối hợp cùng Naruto (50% ST).',
      },
      e: {
        key: 'E',
        nativeId: 318401,
        iconUrl: '/heroes/naruto/icons/buff_xuanwo_r.jpg',
        name: 'Loa Toàn Hoàn (318401)',
        shortName: 'Rasengan',
        cooldownLabel: '8s',
        cost: 25,
        costLabel: '25 MP',
        color: '#facc15',
        description:
          'Lao tới 212, chạm địch nổ Rasengan 196% công bán kính 144, kéo vào tâm, choáng 0.6s, hồi 25 MP, +35% tốc 2s & lộn về 106.',
      },
      r: {
        key: 'R',
        nativeId: 318301,
        iconUrl: '/heroes/naruto/icons/buff_xuanwo_k.jpg',
        name: 'Loa Toàn Phong Kiếm (318301)',
        shortName: 'Phong Kiếm',
        cooldownLabel: '25s',
        cost: 50,
        costLabel: '50 MP',
        color: '#fb923c',
        description:
          'Vận 0.5s ném Rasenshuriken xuyên tường (choáng ngắt chiêu hoàn 5s): nổ 350% công & xoáy 4s (8×50% + Ấn 1.5x).',
      },
    },
  },
  kakashi: {
    id: 'kakashi',
    tankId: '10000055',
    name: 'Kakashi',
    title: 'Copy Ninja · Mangekyou Sharingan',
    subtitle: 'Tank ID 10000055 · kakashi_actions',
    role: 'fighter',
    roleLabel: 'Sát Thủ · Cận Chiến',
    nativeModule: 'kakashi_actions',
    attackSchool: 'energy',
    color: '#1e3a8a',
    accent: '#38bdf8',
    avatarUrl: TANK_CATALOG['10000055'].avatarUrl,
    baseHp: 440,
    baseMana: 150,
    baseAd: 24,
    baseAp: 44,
    speed: 228,
    radius: 18,
    attackRange: 114,
    attackCooldown: 0.7,
    passiveName: 'Ấn Ký Thần Uy · Lôi Độn · Thế Thân',
    passiveIconUrl: '/heroes/kakashi/icons/kakashi_passive_kamui.png',
    passiveSummary:
      'Dùng Chakra tối đa 150, hồi +5/giây. Skill trúng đích gây thêm (50%×Công) ST Thực, hồi +10 Chakra & cộng 1 tầng Ấn Ký Thần Uy (+5% Công/tầng trong 5s, tối đa 5 tầng). Sau mỗi skill, đòn thường hóa Lôi Độn Thuật: dịch chuyển đến điểm chỉ định, giáng sét gây (100%×Công) ST Thực & tê liệt 0.25s. Nhận đòn chí tử (hồi 30s): Thế Thân giữ 1 HP, để cọc gỗ, ẩn thân 2.5s (0.5s đầu vô địch) & +50% tốc chạy.',
    introBark: 'Ta là Copy Ninja Hatake Kakashi — ngàn nhẫn thuật đều nằm trong con mắt này!',
    killBark: 'Raikiri! Đừng bao giờ xem thường sức mạnh của Sharingan.',
    skills: {
      q: {
        key: 'Q',
        nativeId: 330201,
        iconUrl: '/heroes/kakashi/icons/kakashi_q_copy.png',
        name: 'Bí Nhẫn Đồng Thuật (330201)',
        shortName: 'Đồng Thuật',
        cooldownLabel: '7s',
        cost: 10,
        costLabel: '10 MP',
        color: '#ef4444',
        description:
          'Dùng mắt sao chép skill E của mục tiêu ở gần (tầm 212) làm skill của mình; khi Bí Nhẫn Đồng Thuật đang CD vẫn có thể tung skill đã sao chép (0 MP). Phải có mục tiêu trong tầm mới sao chép được; nếu chưa dùng, skill sao chép tồn tại đến khi thi triển mới quay về Bí Nhẫn Đồng Thuật.',
      },
      e: {
        key: 'E',
        nativeId: 330401,
        iconUrl: '/heroes/kakashi/icons/buff_leiqie.jpg',
        name: 'Lôi Thiết Đao (330401)',
        shortName: 'Lôi Thiết Đao',
        cooldownLabel: '8s',
        cost: 25,
        costLabel: '25 MP',
        color: '#38bdf8',
        description:
          'Lao tới điểm chỉ định (212), chạm địch đầu tiên nổ gây (175%×Công) ST Năng Lượng lên mục tiêu & địch quanh đó (bán kính 144), đẩy lùi và giảm 50% tốc chạy trong 2s.',
      },
      r: {
        key: 'R',
        nativeId: 330301,
        iconUrl: '/heroes/kakashi/icons/buff_fuzhirenzhe_k.jpg',
        name: 'Không Gian Thần Uy (330301)',
        shortName: 'Kamui',
        cooldownLabel: '30s',
        cost: 75,
        costLabel: '75 MP',
        color: '#818cf8',
        description:
          'Sau trễ ngắn tạo không gian Kamui quanh bản thân bán kính 192 trong 3s: mọi mục tiêu bên trong (cả phe ta) bị ngưng đọng, gần như miễn dịch ST Vật Lý & Năng Lượng; Kakashi hồi (75%×Công) HP/giây. Hết 3s nổ gây (339%×Công) ST Năng Lượng, hoặc bấm R lần nữa để hủy sớm (không nổ ST).',
      },
    },
  },
  doraemon: {
    id: 'doraemon',
    tankId: '10000080',
    name: 'Doraemon',
    title: 'Mèo Máy Tương Lai · Bảo Bối Thần Kỳ',
    subtitle: 'Tank ID 10000080 · doraemon_actions',
    role: 'mage',
    roleLabel: 'Pháp Sư · Kiểm Soát',
    nativeModule: 'doraemon_actions',
    attackSchool: 'energy',
    color: '#0284c7',
    accent: '#38bdf8',
    avatarUrl: TANK_CATALOG['10000080'].avatarUrl,
    baseHp: 640,
    baseMana: 150,
    baseAd: 22,
    baseAp: 44,
    speed: 226,
    radius: 20,
    attackRange: 480,
    attackCooldown: 0.75,
    passiveName: 'Chong Chóng Tre & Phản Ứng Cặp Đôi',
    passiveIconUrl: '/heroes/doraemon/icons/doraemon_passive_copter.png',
    passiveSummary:
      'Nhận sát thương tăng 25% tốc chạy trong 2s. HP dưới 30% (hồi 30s): kích hoạt Chong Chóng Tre 4s miễn khống chế & chọn mục tiêu, +50% tốc chạy (khi bay không vào cửa được; dùng Q/E/R sẽ hủy bay). Trúng đồng thời Bẫy Điện (Q) & Máy Tạo Lốc (R) nổ 10% HP tối đa ST Thực & định thân 2s.',
    introBark: 'Túi thần kỳ sẵn sàng! Cùng xem bảo bối thế kỷ 22 lợi hại thế nào nhé!',
    killBark: 'Haha! Không gì thoát nổi sức mạnh của Bảo Bối Thần Kỳ!',
    skills: {
      q: {
        key: 'Q',
        nativeId: 354201,
        iconUrl: '/heroes/doraemon/icons/buff_lanpangzi02.jpg',
        name: 'Bẫy Quái Đản Tự Động (354201)',
        shortName: 'Bẫy Quái Đản',
        cooldownLabel: '8s',
        cost: 25,
        costLabel: '25 MP',
        color: '#38bdf8',
        description:
          '0.5s đặt bẫy 3s: đồng minh xóa xấu, hồi 209% Công + 30 MP; địch câm lặng & -30% tốc (+1.5s khi rời), 50% ST/0.5s.',
      },
      e: {
        key: 'E',
        nativeId: 354401,
        iconUrl: '/heroes/doraemon/icons/buff_lanpangzi01.jpg',
        name: 'Cánh Cửa Thần Kỳ (354401)',
        shortName: 'Cánh Cửa',
        cooldownLabel: '8s',
        cost: 35,
        costLabel: '35 MP',
        color: '#f472b6',
        description:
          'Đặt cửa 4s: đồng minh vào ẩn 1s, chuyển tới Doraemon, hồi 213% Công HP; bất tử khi vào, trong cửa & 0.5s sau ra.',
      },
      r: {
        key: 'R',
        nativeId: 354301,
        iconUrl: '/heroes/doraemon/icons/buff_lanpangzi03.jpg',
        name: 'Máy Tạo Lốc (354301)',
        shortName: 'Máy Tạo Lốc',
        cooldownLabel: '25s',
        cost: 60,
        costLabel: '60 MP',
        color: '#818cf8',
        description:
          'Ném lốc xuyên tường: nổ 335% ST Năng Lượng, hút địch vào tâm & suy yếu 3s (kèm Q nổ 10% HP ST Thực & định thân 2s).',
      },
    },
  },
  luffy: {
    id: 'luffy',
    tankId: '10000046',
    name: 'Luffy',
    title: 'Mũ Rơm Vua Hải Tặc · Gear Chiến Đấu',
    subtitle: 'Tank ID 10000046 · luffy_actions',
    role: 'fighter',
    roleLabel: 'Đấu Sĩ · Đẩy Lùi',
    nativeModule: 'luffy_actions',
    attackSchool: 'physical',
    color: '#dc2626',
    accent: '#facc15',
    avatarUrl: TANK_CATALOG['10000046'].avatarUrl,
    baseHp: 640,
    baseMana: 120,
    baseAd: 46,
    baseAp: 25,
    speed: 230,
    radius: 22,
    attackRange: 109,
    attackCooldown: 0.75,
    passiveName: 'Mình Đồng Da Sắt & Bất Khuất',
    passiveIconUrl: '/heroes/luffy/icons/luffy_passive_iron.png',
    passiveSummary:
      'Giảm 18% sát thương đòn đánh thường. Bất Khuất (30s hồi): khi trúng đòn làm máu dưới 40%, bất tử 1.5s, xóa mọi khống chế và tăng 35% tốc chạy.',
    introBark: 'Ta sẽ trở thành Vua Hải Tặc! Đấm bay tất cả nào!',
    killBark: 'Gomu Gomu no... Quá yếu so với nắm đấm của ta!',
    skills: {
      q: {
        key: 'Q',
        nativeId: 320101,
        iconUrl: '/heroes/luffy/icons/g5_q_stretch.png',
        name: 'Cao Su Thương (320101)',
        shortName: 'Cao Su Thương',
        cooldownLabel: '8s',
        cost: 25,
        costLabel: '25 MP',
        color: '#f97316',
        description:
          'Vung tay đấm dài 212px (124% Công) đẩy lùi địch 140px. Đẩy trúng tường hoặc kẻ địch khác gây choáng 1s và +5% Máu tối đa sát thương.',
      },
      e: {
        key: 'E',
        nativeId: 320301,
        iconUrl: '/heroes/luffy/icons/g5_e_fist.png',
        name: 'Cự Nhân Chi Thương (320301)',
        shortName: 'Cự Nhân',
        cooldownLabel: '10s',
        cost: 40,
        costLabel: '40 MP',
        color: '#facc15',
        description:
          'Lao tới 212px giáng nắm đấm khổng lồ 160px gây 235% Công, làm choáng 1s và tạo khiên 15% Máu tối đa trong 3s.',
      },
      r: {
        key: 'R',
        nativeId: 320301,
        iconUrl: '/heroes/luffy/icons/g5_r_nika.png',
        name: 'Gear 5 · Bajrang Gun (320301)',
        shortName: 'Gear 5',
        cooldownLabel: '10s',
        cost: 40,
        costLabel: '40 MP',
        color: '#f8fafc',
        description:
          'Hóa Gear 5 trắng phát sáng bật nhảy lên không trung, tụ Haki Bá Vương đỏ đen & sét trắng tạo nắm đấm khổng lồ giáng xuống vùng chỉ định (195px, 255% Công), hất văng mạnh & choáng 1.1s, tạo khiên 15% Máu và lập tức hồi lại chiêu E.',
      },
    },
  },
  sasuke: {
    id: 'sasuke',
    tankId: '10000093',
    name: 'Sasuke',
    title: 'Uchiha · Tả Luân Nhãn & Susanoo',
    subtitle: 'Tank ID 10000093 · sasuke_actions',
    role: 'fighter',
    roleLabel: 'Sát Thủ · Dồn Sát Thương',
    nativeModule: 'sasuke_actions',
    attackSchool: 'energy',
    color: '#4f46e5',
    accent: '#a855f7',
    avatarUrl: TANK_CATALOG['10000093'].avatarUrl,
    baseHp: 620,
    baseMana: 100,
    baseAd: 52,
    baseAp: 52,
    speed: 238,
    radius: 21,
    attackRange: 104,
    attackCooldown: 0.72,
    passiveName: 'Thuấn Thân Thuật · Thiên Chiếu',
    passiveIconUrl: '/heroes/sasuke/icons/sasuke_passive_amaterasu.png',
    passiveSummary:
      'Đánh cận chiến 3 đòn combo kiếm Kusanagi; mọi kỹ năng & đòn Susanoo thiêu đốt Amaterasu 4s (75% Công/giây) và lây lan 144px tối đa 12s; hồi 2 MP mỗi giây.',
    introBark: 'Đôi mắt Tả Luân Nhãn này đã nhìn thấu mọi sơ hở của ngươi.',
    killBark: 'Trước ngọn lửa đen Thiên Chiếu, mọi phòng ngự đều vô nghĩa.',
    skills: {
      q: {
        key: 'Q',
        nativeId: 368201,
        iconUrl: '/heroes/sasuke/icons/buff_zuozhu05.jpg',
        name: 'Lôi Độn · Chidori (368201)',
        shortName: 'Chidori',
        cooldownLabel: '6s',
        cost: 0,
        costLabel: '0 MP',
        color: '#38bdf8',
        description:
          'Sau nhịp tụ lực ngắn, lao về phía trước 212px gây 206% Công + Amaterasu, hồi 100% Công HP và 20 chakra. Nếu mục tiêu đang mang dấu [Susanoo] sẽ bị tê liệt 1s.',
      },
      e: {
        key: 'E',
        nativeId: 368401,
        iconUrl: '/heroes/sasuke/icons/buff_zuozhu03.jpg',
        name: 'Thuấn Thân Thuật (368401)',
        shortName: 'Thuấn Thân',
        cooldownLabel: '8s',
        cost: 0,
        costLabel: '0 MP',
        color: '#c084fc',
        description:
          'Trong 4s miễn nhiễm đòn đánh thường kế tiếp; khi chịu đòn để lại phân thân 3s, tàng hình 3s, giảm 75% hồi [Chidori] & đánh dấu kẻ tấn công. Tái kích hoạt (0 MP): dịch chuyển ra sau lưng mục tiêu gây 200% Công + choáng 1s, nhận khiên chặn 3 đòn (3s), +50% tốc chạy (3s) & hồi 30 chakra.',
      },
      r: {
        key: 'R',
        nativeId: 368301,
        iconUrl: '/heroes/sasuke/icons/buff_zuozhu04.jpg',
        name: 'Susanoo & Mũi Tên Indra (368301)',
        shortName: 'Susanoo',
        cooldownLabel: '20s',
        cost: 100,
        costLabel: '100 MP',
        color: '#a855f7',
        description:
          'Tiêu hao 100 MP vào trạng thái Susanoo 8s: giảm 25% sát thương phải chịu và đòn đánh thường kèm Amaterasu; khi kích hoạt gây 246% Công (192px), giảm 50% tốc độ & đánh dấu 3s. Tái kích hoạt (0 MP): bắn Mũi Tên Indra oanh tạc 387% Công (192px).',
      },
    },
  },
  kurumi: {
    id: 'kurumi',
    name: 'Kurumi',
    title: 'Ác Mộng Thời Gian · Zafkiel',
    subtitle: 'kurumi_actions · 10000095',
    role: 'marksman',
    roleLabel: 'Xạ Thủ · Thời Gian',
    nativeModule: 'kurumi_actions',
    attackSchool: 'physical',
    color: '#991b1b',
    accent: '#f43f5e',
    avatarUrl: '/heroes/kurumi/icons/avatar.png',
    baseHp: 640,
    baseMana: 460,
    baseAd: 56,
    baseAp: 42,
    speed: 228,
    radius: 20,
    attackRange: 560,
    attackCooldown: 0.72,
    passiveName: 'Nhịp Đập Thời Gian',
    passiveIconUrl: '/heroes/kurumi/icons/kurumi_passive.jpg',
    passiveSummary:
      'Đòn đánh thường và phân thân trúng đích giảm 0.5s hồi chiêu Q. Đòn cường hóa tích tầng combo (tối đa 2) để bắn tia bạo kích lần 3 hồi máu.',
    introBark: 'Thời gian của ngươi... thuộc về ta! Khởi động Thiên Sứ Zafkiel!',
    killBark: 'Ki-hi-hi... một giọt thời gian thật ngọt ngào.',
    skills: {
      q: {
        key: 'Q',
        iconUrl: '/heroes/kurumi/icons/kurumi_q_aleph.jpg',
        name: 'Bước Nhảy Thời Gian',
        shortName: 'Aleph',
        cooldownLabel: '6s',
        ...skillMpCost('kurumi', 'q'),
        color: '#f43f5e',
        description:
          'Lướt nhanh về phía trước, đặt lại đòn đánh thường và cường hóa thành tia xuyên (225% Công, giảm 0.5s CD Q). Lần 3 cường hóa bắn tia bạo kích 450% Công và hồi máu 209% Công; đồng thời kích hoạt tia bắn từ phân thân.',
      },
      e: {
        key: 'E',
        iconUrl: '/heroes/kurumi/icons/kurumi_e_zayin.jpg',
        name: 'Phân Thân Bóng Thời',
        shortName: 'Phân Thân',
        cooldownLabel: '8s',
        ...skillMpCost('kurumi', 'e'),
        color: '#c084fc',
        description:
          'Triệu hồi phân thân chụp chỉ số (50% Công, nhận x2 sát thương, tồn tại 8s). Phân thân tự truy kích và bắn địch (giảm 0.5s CD Q cho chủ nhân). Khi tan biến hoặc bị hạ gục phát nổ 207% Công phân thân (bán kính 144).',
      },
      r: {
        key: 'R',
        iconUrl: '/heroes/kurumi/icons/kurumi_r_clock.jpg',
        name: 'Vùng Ngưng Đọng Zafkiel',
        shortName: 'Zafkiel',
        cooldownLabel: '30s',
        ...skillMpCost('kurumi', 'r'),
        color: '#ef4444',
        description:
          'Bắn xuyên tường tạo đại trận thời gian 3s (bán kính 192), mỗi 0.15s gây áp lực làm chậm 60% và ngưng đọng choáng vi nhịp lên toàn bộ kẻ địch bên trong.',
      },
    },
  },
  thanhgiong: {
    id: 'thanhgiong',
    name: 'Thạch Sanh',
    title: 'Thần Tiễn Xuyên Thấu · Cung Thần',
    subtitle: 'thachsanh_actions · 10000063',
    role: 'marksman',
    roleLabel: 'Xạ Thủ · Xuyên Thấu',
    nativeModule: 'thachsanh_actions',
    attackSchool: 'physical',
    color: '#b45309',
    accent: '#fbbf24',
    avatarUrl: '/heroes/thanhgiong/icons/avatar.png',
    baseHp: 710,
    baseMana: 430,
    baseAd: 62,
    baseAp: 24,
    speed: 226,
    radius: 21,
    attackRange: 560,
    attackCooldown: 0.74,
    passiveName: 'Truy Kích Kết Liễu',
    passiveIconUrl: '/heroes/thanhgiong/icons/tg_passive.jpg',
    passiveSummary:
      'Hạ gục kẻ địch tăng tốc truy kích (+35%, 2.5s). Nếu đang trong trạng thái R, kéo dài thêm 5s hiệu lực R và lập tức đặt lại hồi chiêu E.',
    introBark: 'Giương cung thần xé gió — mũi tên xuyên thấu vạn quân!',
    killBark: 'Không ai thoát khỏi mũi tên thần của Thạch Sanh!',
    skills: {
      q: {
        key: 'Q',
        iconUrl: '/heroes/thanhgiong/icons/tg_q_arrow.jpg',
        name: 'Liên Tiễn Rẻ Quạt',
        shortName: 'Liên Tiễn',
        cooldownLabel: '8s',
        ...skillMpCost('thanhgiong', 'q'),
        color: '#f59e0b',
        description:
          'Bắn quạt 5 mũi tên (góc 30°, tầm 210): mỗi mũi gây 150% Công vật lý (chia sẻ trần tối đa 225% Công lên cùng 1 mục tiêu) và làm chậm 40% (1.8s).',
      },
      e: {
        key: 'E',
        iconUrl: '/heroes/thanhgiong/icons/tg_e_volley.jpg',
        name: 'Lộn Nhào Chiến Thuật',
        shortName: 'Lộn Nhào',
        cooldownLabel: '8s',
        ...skillMpCost('thanhgiong', 'e'),
        color: '#f97316',
        description:
          'Có thể thi triển ngay cả khi bị khống chế cứng! Giải trừ toàn bộ choáng/định thân/câm lặng/làm chậm, lập tức đặt lại hồi chiêu Q, lộn nhanh về phía trước và tăng 35% tốc chạy (2s).',
      },
      r: {
        key: 'R',
        iconUrl: '/heroes/thanhgiong/icons/tg_r_horse.jpg',
        name: 'Xuyên Tâm Tiễn',
        shortName: 'Xuyên Tâm',
        cooldownLabel: '30s',
        ...skillMpCost('thanhgiong', 'r'),
        color: '#fbbf24',
        description:
          'Hồi ngay 25% HP và vào trạng thái Cuồng Báo Thù 10s: +25% tốc chạy, +25% công vật lý, -25% ST nhận và bắn tên xuyên mục tiêu (-25% ST mỗi lần xuyên). Diệt địch trong R đặt lại CD E và kéo dài thêm 5s.',
      },
    },
  },
  shadowblade: {
    id: 'shadowblade',
    name: 'Shadowblade',
    title: 'Ảnh Nhẫn · Sát Thủ Bóng Tối',
    subtitle: 'shadowblade_actions · 10000108',
    role: 'mage',
    roleLabel: 'Sát Thủ · Năng Lượng',
    nativeModule: 'shadowblade_actions',
    attackSchool: 'energy',
    color: '#4c1d95',
    accent: '#a78bfa',
    avatarUrl: '/heroes/shadowblade/assets/source/zh_CN/avatar/micro/yingren_small.png',
    baseHp: 640,
    baseMana: 100,
    baseAd: 56,
    baseAp: 64,
    speed: 234,
    radius: 20,
    attackRange: 560,
    attackCooldown: 0.72,
    passiveName: 'Ảnh Năng',
    passiveIconUrl: '/heroes/shadowblade/assets/source/zh_CN/icon/buff/buff_damage.jpg',
    passiveSummary:
      'Tối đa 100 Ảnh Năng (tự giảm 5/s, đánh thường hồi +5). Mỗi 10 Ảnh Năng tăng +5% Công và +5% Tốc chạy (tối đa +50%). Hạ gục hồi 15% HP/MP, giảm 15% CD (hỗ trợ: 5%) và triệu hồi 1 bóng đồng minh chiến đấu (tối đa 3 xác).',
    introBark: 'Lấy bóng làm thân, lấy lưỡi làm tâm — Ảnh Nhẫn xuất kích!',
    killBark: 'Trong bóng tối, ngươi không có cơ hội thứ hai.',
    skills: {
      q: {
        key: 'Q',
        iconUrl: '/heroes/shadowblade/assets/source/zh_CN/icon/buff/buff_yingren_k.jpg',
        name: 'Ảnh·Thuấn (2 Tích Trữ)',
        shortName: 'Ảnh·Thuấn',
        cooldownLabel: '3s · 8s/tầng',
        ...skillMpCost('shadowblade', 'q'),
        color: '#a78bfa',
        description:
          'Cộng dồn tối đa 2 lần (hồi mỗi 8s). Dịch chuyển đến điểm chỉ định, cường hóa Công Thường sau thành Lốc Đao: gây 197% Công năng lượng, làm chậm 75% (1.5s), nảy tối đa 3 lần (-25% ST/lần nảy), hồi +10 MP mỗi lần trúng và chuyển 25% ST thành HP.',
      },
      e: {
        key: 'E',
        iconUrl: '/heroes/shadowblade/assets/source/zh_CN/icon/buff/buff_yingren_e.jpg',
        name: 'Ảnh·Liệm',
        shortName: 'Ảnh·Liệm',
        cooldownLabel: '10s',
        ...skillMpCost('shadowblade', 'e'),
        color: '#7c3aed',
        description:
          'Gây 150% Công năng lượng quanh bản thân. Khi trúng địch sẽ nối sợi dây hút máu 3s (50% Công/s, hồi 30% ST gây ra, địch giảm 25% ST lên Shadowblade). Phạm vi dây ngang vòng chém; vượt quá sẽ đứt, kéo địch và làm chậm 50% (2s). Nếu gây ST, nhận 1.5s khiên hấp thụ Công Thường chuyển thành HP.',
      },
      r: {
        key: 'R',
        iconUrl: '/heroes/shadowblade/assets/source/zh_CN/icon/buff/buff_yingren_r.jpg',
        name: 'Ảnh·Trận',
        shortName: 'Ảnh·Trận',
        cooldownLabel: '25s',
        ...skillMpCost('shadowblade', 'r'),
        color: '#6366f1',
        description:
          'Hóa hắc ảnh xông đến vị trí chỉ định, gây 319% Công năng lượng và tạo Ảnh·Trận 3s: im lặng tất cả địch trong vùng, gây 72% Công/s. Mỗi mục tiêu trúng ST giúp giảm 10% ST nhận (3s). Đứng trong trận hồi MP và nhận khiên hút Công Thường.',
      },
    },
  },
};

export const PLAYABLE_HERO_ORDER: HeroId[] = [
  'zoro',
  'apocalypse',
  'chopper',
  'panda',
  'thor',
  'naruto',
  'kakashi',
  'doraemon',
  'luffy',
  'sasuke',
  'kurumi',
  'thanhgiong',
  'shadowblade',
];

export const FIVE_TANK_IDS: HeroId[] = ['zoro', 'apocalypse', 'chopper', 'panda', 'thor'];

export function getHeroSpec(heroId?: HeroId): HeroSpec {
  return (heroId && HERO_REGISTRY[heroId]) || HERO_REGISTRY.zoro;
}

export function getTankIdForHero(heroId?: HeroId): TankId | undefined {
  return heroId ? HERO_TO_TANK_ID[heroId] : undefined;
}
