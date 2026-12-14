import {
  AtmosphereVisuals,
  BiomeType,
  NpcKind,
  Season,
  StructureKind,
  WeatherType,
} from '../types/game';

export interface DialogueChoice {
  label: string;
  nextNodeId: string | null;
  effect?: 'play_bard_melody' | 'gift_sparkles' | 'shift_breeze';
}

export interface DialogueNode {
  id: string;
  text: string;
  choices: DialogueChoice[];
}

export interface NpcProfile {
  kind: NpcKind;
  name: string;
  role: string;
  accentColor: string;
}

export interface StructureActionOption {
  id: string;
  label: string;
  description: string;
}

export interface StructureProfile {
  kind: StructureKind;
  name: string;
  subtitle: string;
  actions: StructureActionOption[];
}

export interface DynamicWorldContext {
  season: Season;
  weather: WeatherType;
  biome: BiomeType;
  visuals: AtmosphereVisuals;
}

export const NPC_PROFILES: Record<NpcKind, NpcProfile> = {
  tea_master: {
    kind: 'tea_master',
    name: 'Cụ Mộc',
    role: 'Người giữ hiên trà cũ',
    accentColor: 'text-amber-200',
  },
  lantern_girl: {
    kind: 'lantern_girl',
    name: 'Tiểu Linh',
    role: 'Cô bé giữ tàn đèn',
    accentColor: 'text-stone-200',
  },
  marsh_fisher: {
    kind: 'marsh_fisher',
    name: 'Chú Tư',
    role: 'Người ngồi bên đầm cạn',
    accentColor: 'text-slate-200',
  },
  wandering_painter: {
    kind: 'wandering_painter',
    name: 'Họa Sĩ Mây',
    role: 'Người vẽ bức tranh phai',
    accentColor: 'text-rose-200/90',
  },
  wandering_bard: {
    kind: 'wandering_bard',
    name: 'Lữ Khách Sáo Trúc',
    role: 'Người thổi khúc ly biệt',
    accentColor: 'text-emerald-200/90',
  },
};

export const STRUCTURE_PROFILES: Record<StructureKind, StructureProfile> = {
  tea_hut: {
    kind: 'tea_hut',
    name: 'Trà Quán Ven Đường',
    subtitle: 'Mái gỗ mục phủ rêu ẩm, vẫn còn ấm trà bỏ dở từ mùa thu năm cũ.',
    actions: [
      {
        id: 'brew_tea',
        label: 'Pha lại ấm trà nguội',
        description: 'Chút hơi khói mỏng bốc lên giữa khoảng không lặng như tờ.',
      },
      {
        id: 'invite_breeze',
        label: 'Mở cánh cửa mục đón gió',
        description: 'Gió lạnh lùa qua hiên vắng làm chuông gió khẽ rung.',
      },
    ],
  },
  lantern_shrine: {
    kind: 'lantern_shrine',
    name: 'Miếu Đèn Lồng Cổ',
    subtitle: 'Bệ đá lạnh khắc đầy tên những linh hồn đã từng đi qua rồi biến mất.',
    actions: [
      {
        id: 'light_lanterns',
        label: 'Thắp lại ngọn đèn đá',
        description: 'Ánh lửa vàng yếu ớt xé tan một góc màn đêm đặc quánh.',
      },
      {
        id: 'wish_sky',
        label: 'Gửi lời nguyện vào hư không',
        description: 'Ngước nhìn vòm trời xám chờ một vệt sao băng hay cầu vồng mờ.',
      },
    ],
  },
  campfire_camp: {
    kind: 'campfire_camp',
    name: 'Bếp Lửa Trại Ấm',
    subtitle: 'Đống tro tàn vẫn còn âm ỉ giữa bãi đất trống vắng tiếng người.',
    actions: [
      {
        id: 'stoke_fire',
        label: 'Khơi lại đốm than tàn',
        description: 'Tia lửa đỏ bay lên như những mảnh ký ức vụn vỡ.',
      },
      {
        id: 'warm_rest',
        label: 'Ngồi lặng bên bếp tro',
        description: 'Lắng nghe tiếng củi nổ lách tách trong đêm dài thăm thẳm.',
      },
    ],
  },
  wooden_dock: {
    kind: 'wooden_dock',
    name: 'Bến Gỗ Ven Đầm',
    subtitle: 'Những tấm ván sũng nước vươn ra mặt đầm tối thẫm không thấy đáy.',
    actions: [
      {
        id: 'launch_lantern',
        label: 'Thả đèn hoa đăng tiễn biệt',
        description: 'Ngọn đèn giấy trôi dần vào bóng tối mịt mù phía xa.',
      },
      {
        id: 'ripple_water',
        label: 'Chạm tay vào làn nước lạnh',
        description: 'Vòng sóng lan ra rồi tan biến nhanh như chưa từng tồn tại.',
      },
    ],
  },
  wind_bell_tower: {
    kind: 'wind_bell_tower',
    name: 'Tháp Chuông Gió',
    subtitle: 'Tháp gỗ cô độc đứng giữa sườn đồi hoang, chuông đồng đã rỉ màu thời gian.',
    actions: [
      {
        id: 'ring_bell',
        label: 'Rung hồi chuông buồn',
        description: 'Âm vang trầm đục trôi xa qua những tán cây im lìm.',
      },
      {
        id: 'shift_season',
        label: 'Xoay chong chóng đổi mùa',
        description: 'Để thời gian tiếp tục trôi qua miền ký ức u hoài này.',
      },
    ],
  },
};

function describeAtmosphereLine(ctx: DynamicWorldContext): string {
  const { season, weather, visuals } = ctx;
  if (weather === 'rainy') {
    return 'Mưa rơi suốt từ chiều tới giờ, lạnh buốt và dai dẳng như nỗi nhớ không tên.';
  }
  if (weather === 'rainbow') {
    return 'Một vệt cầu vồng nhợt nhạt vừa lướt qua bầu trời xám, mong manh như sắp tan biến.';
  }
  if (weather === 'misty') {
    return 'Sương dày đặc nuốt chửng cả lối mòn phía trước, chẳng rõ ta đang đi về đâu.';
  }
  if (visuals.nightFactor > 0.55) {
    return season === 'winter'
      ? 'Đêm đông dài đến nghẹt thở. Ngay cả ánh sao trên kia cũng lạnh lẽo xa xăm.'
      : 'Bóng tối phủ kín cánh rừng rồi, chỉ còn vài con đom đóm lạc bầy lập lòe trong sương.';
  }
  if (season === 'autumn') {
    return 'Lá úa rụng xuống không một tiếng động, phủ lên những dấu chân cũ đã phai mờ.';
  }
  if (season === 'spring') {
    return 'Hoa nở rồi cũng tàn nhanh thôi, cánh hoa rơi xuống bùn đất ẩm ướt.';
  }
  if (season === 'winter') {
    return 'Tuyết rơi phủ trắng những mái hiên bỏ hoang, im ắng đến mức nghe rõ tiếng lòng mình.';
  }
  return 'Ánh sáng hôm nay xám bạc và hắt hiu, như buổi chiều tà kéo dài mãi không dứt.';
}

export function getNpcDialogueTree(
  kind: NpcKind,
  ctx: DynamicWorldContext
): Record<string, DialogueNode> {
  const weatherLine = describeAtmosphereLine(ctx);

  switch (kind) {
    case 'tea_master':
      return {
        start: {
          id: 'start',
          text: `Cháu cũng lạc vào chốn này sao, linh hồn nhỏ? Ngồi xuống đây một lát đi. ${weatherLine}`,
          choices: [
            { label: 'Sao khu rừng này lại vắng lặng đến vậy ạ?', nextNodeId: 'forest_lore' },
            { label: 'Cụ đang đợi ai bên hiên trà này thế?', nextNodeId: 'tea_story' },
            { label: 'Cháu phải đi tiếp đây ạ', nextNodeId: null },
          ],
        },
        forest_lore: {
          id: 'forest_lore',
          text: 'Ngày trước nơi này từng rộn ràng bước chân người qua lại. Rồi thời gian trôi, mọi người dần quên mất lối vào, chỉ còn lại sương mù và những mảnh ký ức.',
          choices: [
            { label: 'Những công trình cũ kia có còn ai ghé không?', nextNodeId: 'structures_tip' },
            { label: 'Quay lại', nextNodeId: 'start' },
          ],
        },
        structures_tip: {
          id: 'structures_tip',
          text: 'Không còn ai cả. Nếu cháu đi ngang Trà Quán, Bếp Lửa hay Miếu Đá Cổ, hãy thử thắp lại chút ánh sáng cho chúng đỡ cô đơn nhé.',
          choices: [
            { label: 'Cháu sẽ ghé qua từng nơi một', nextNodeId: null, effect: 'gift_sparkles' },
          ],
        },
        tea_story: {
          id: 'tea_story',
          text: 'Lão đợi một người bạn cũ từng hẹn cùng uống hết ấm trà thu. Nhưng nhiều mùa lá rụng đi qua rồi, chỉ còn tiếng gió đáp lại.',
          choices: [
            { label: 'Để cháu ngồi cùng cụ một khoảnh khắc', nextNodeId: null, effect: 'gift_sparkles' },
            { label: 'Hỏi chuyện khác', nextNodeId: 'start' },
          ],
        },
      };

    case 'lantern_girl':
      return {
        start: {
          id: 'start',
          text: `Ánh sáng của bạn yếu ớt quá... giống hệt ngọn nến trong chiếc đèn của em. ${weatherLine}`,
          choices: [
            { label: 'Em đứng một mình ở đây không sợ bóng tối sao?', nextNodeId: 'fireflies' },
            { label: 'Ngọn đèn này có ý nghĩa gì với em?', nextNodeId: 'sanctuary' },
            { label: 'Tạm biệt Tiểu Linh', nextNodeId: null },
          ],
        },
        fireflies: {
          id: 'fireflies',
          text: 'Sợ chứ. Nhưng nếu em tắt đèn đi, những linh hồn lạc đường sẽ chẳng còn gì để bấu víu trong màn đêm mênh mông này nữa.',
          choices: [
            { label: 'Em thật dịu dàng giữa đêm lạnh', nextNodeId: null, effect: 'gift_sparkles' },
            { label: 'Hỏi điều khác', nextNodeId: 'start' },
          ],
        },
        sanctuary: {
          id: 'sanctuary',
          text: 'Đây là tia sáng cuối cùng từ Miếu Đèn Lồng Cổ. Em cứ giữ nó cháy mãi, dù biết có lẽ chẳng còn ai tìm đường về.',
          choices: [
            { label: 'Anh sẽ thắp lại đèn đá ở ngôi miếu đó', nextNodeId: null, effect: 'gift_sparkles' },
          ],
        },
      };

    case 'marsh_fisher':
      return {
        start: {
          id: 'start',
          text: `Đừng bước mạnh quá... mặt nước đang giữ lại bóng hình của những ngày đã mất. ${weatherLine}`,
          choices: [
            { label: 'Chú ngồi nhìn đầm nước này bao lâu rồi?', nextNodeId: 'fishing' },
            { label: 'Những cánh cò trắng còn bay về đây không chú?', nextNodeId: 'heron' },
            { label: 'Cháu xin phép đi tiếp', nextNodeId: null },
          ],
        },
        fishing: {
          id: 'fishing',
          text: 'Lâu đến mức chú chẳng còn nhớ nổi mặt trời mọc lúc nào. Cần câu này chẳng bắt gì cả, chỉ là cái cớ để chú ngồi yên giữa cõi vắng.',
          choices: [
            { label: 'Cháu sẽ thả một ngọn hoa đăng bên bến gỗ', nextNodeId: null, effect: 'gift_sparkles' },
            { label: 'Trò chuyện thêm', nextNodeId: 'start' },
          ],
        },
        heron: {
          id: 'heron',
          text: 'Thỉnh thoảng vẫn có một con cô độc đứng bên bờ sậy. Chỉ cần ta lại gần, nó lại giật mình bay mất vào lớp sương xám.',
          choices: [
            { label: 'Cháu hiểu cảm giác đó rồi', nextNodeId: null },
          ],
        },
      };

    case 'wandering_painter':
      return {
        start: {
          id: 'start',
          text: `Màu vẽ của mình gần như khô cạn hết rồi... chỉ còn lại toàn sắc xám và xanh thẫm. ${weatherLine}`,
          choices: [
            { label: 'Bạn đang cố vẽ điều gì trên tấm toan đó?', nextNodeId: 'painting' },
            { label: 'Bầu trời ở đây lúc nào cũng u ám thế này sao?', nextNodeId: 'favorite_season' },
            { label: 'Ở lại bình an nhé', nextNodeId: null },
          ],
        },
        painting: {
          id: 'painting',
          text: 'Mình cố vẽ lại nụ cười của một người từng đứng dưới tán thông kia. Nhưng càng vẽ, gương mặt ấy càng nhòa đi như sương sớm.',
          choices: [
            { label: 'Chia sẻ chút ánh sáng linh hồn cùng bạn', nextNodeId: null, effect: 'gift_sparkles' },
            { label: 'Hỏi tiếp', nextNodeId: 'start' },
          ],
        },
        favorite_season: {
          id: 'favorite_season',
          text: 'Dù bạn có xoay chuyển bốn mùa thì nỗi buồn vẫn lắng đọng trong từng tầng mây thôi. Nhưng chính sự tĩnh lặng đó lại khiến người ta thành thật với lòng mình.',
          choices: [
            { label: 'Mình sẽ đi hết bốn mùa để cảm nhận nó', nextNodeId: null },
          ],
        },
      };

    case 'wandering_bard':
      return {
        start: {
          id: 'start',
          text: `Tiếng sáo của mình hôm nay lạc điệu rồi... gió lạnh làm âm thanh cứ vỡ vụn ra. Bạn có muốn nghe một khúc nhạc buồn không?`,
          choices: [
            { label: 'Xin hãy thổi khúc nhạc đó cho mình nghe', nextNodeId: 'play_song', effect: 'play_bard_melody' },
            { label: 'Gọi cơn gió thổi qua hàng trúc vắng', nextNodeId: 'call_wind', effect: 'shift_breeze' },
            { label: 'Chào lữ khách cô độc', nextNodeId: null },
          ],
        },
        play_song: {
          id: 'play_song',
          text: '♪ Những nốt trầm ngân lên rồi lặng tắt giữa rừng sâu... Không có tiếng vỗ tay, chỉ có lá rơi thay lời hồi đáp.',
          choices: [
            { label: 'Khúc nhạc chạm tận đáy lòng rồi...', nextNodeId: null, effect: 'gift_sparkles' },
            { label: 'Trò chuyện thêm', nextNodeId: 'start' },
          ],
        },
        call_wind: {
          id: 'call_wind',
          text: 'Nghe kìa... gió rít qua từng đốt trúc như tiếng thở dài kéo dài bất tận của khu rừng.',
          choices: [
            { label: 'Thật mênh mang và buồn...', nextNodeId: null },
          ],
        },
      };
  }
}
