export const OFFICIAL_UPI_ID = '8877490845@spicepay';
export const OFFICIAL_PAYEE_NAME = 'Vikas Kumar';

export interface ServerPaymentPlan {
  id: string;
  category: 'platform_join' | 'coins_pack' | 'vip_membership' | 'premium_membership';
  title: string;
  subtitle: string;
  badge: string;
  amountInr: number;
  coinsGrant: number;
  charmBonus: number;
  xpBonus: number;
  activenessBonus: number;
  membershipTierGrant?: 'FREE' | 'VIP' | 'PREMIUM';
  frameIdGrant?: string;
  skinIdGrant?: string;
  titleBadgeGrant?: string;
  approvesPlatformJoin?: boolean;
  highlights: string[];
}

export const PAYMENT_PLANS_CATALOG: Record<string, ServerPaymentPlan> = {
  platform_join_verified: {
    id: 'platform_join_verified',
    category: 'platform_join',
    title: 'Platform Join Priority Pass',
    subtitle: 'Instant Verified Membership & Priority Arena Approval',
    badge: 'JOIN PASS',
    amountInr: 99,
    coinsGrant: 600,
    charmBonus: 50,
    xpBonus: 150,
    activenessBonus: 20,
    frameIdGrant: 'frame_emerald',
    titleBadgeGrant: 'Verified IOIS Member',
    approvesPlatformJoin: true,
    highlights: [
      'Instant Approved & Verified Platform Status',
      '+600 Game Coins + 150 XP + 50 Charms',
      'Emerald Neon Avatar Frame & Member Title',
    ],
  },
  coins_starter_1500: {
    id: 'coins_starter_1500',
    category: 'coins_pack',
    title: 'Starter 1,500 Coins Pack',
    subtitle: 'Quick Game Coins & Gift Wall Top-Up',
    badge: 'TOP-UP',
    amountInr: 49,
    coinsGrant: 1500,
    charmBonus: 0,
    xpBonus: 50,
    activenessBonus: 20,
    highlights: [
      '+1,500 Game Coins credited to wallet',
      '+50 XP & +20 Daily Activeness',
      'Send 3D Party Gifts, Frames & Combos',
    ],
  },
  coins_arena_5000: {
    id: 'coins_arena_5000',
    category: 'coins_pack',
    title: 'Arena 5,000 Coins Vault',
    subtitle: 'Popular Squad Pack with Bonus Charms',
    badge: 'POPULAR',
    amountInr: 149,
    coinsGrant: 5000,
    charmBonus: 60,
    xpBonus: 150,
    activenessBonus: 25,
    highlights: [
      '+5,000 Game Coins credited to wallet',
      '+60 Charm Points & +150 XP Bonus',
      'Unlock Rings, Skins & Custom Room entries',
    ],
  },
  coins_royal_15000: {
    id: 'coins_royal_15000',
    category: 'coins_pack',
    title: 'Royal 15,000 Coins Chest',
    subtitle: 'Maximum Value Treasury for Hosts & Guilds',
    badge: 'BEST VALUE',
    amountInr: 399,
    coinsGrant: 15000,
    charmBonus: 200,
    xpBonus: 500,
    activenessBonus: 35,
    highlights: [
      '+15,000 Game Coins credited to wallet',
      '+200 Charm Points & +500 Level XP',
      '+35 Daily Activeness Chest Boost',
    ],
  },
  membership_vip: {
    id: 'membership_vip',
    category: 'vip_membership',
    title: 'VIP Profile Membership',
    subtitle: 'Gold VIP Badge, Royal Halo Frame & 1,500 Coins',
    badge: 'VIP PROFILE',
    amountInr: 199,
    coinsGrant: 1500,
    charmBonus: 300,
    xpBonus: 400,
    activenessBonus: 40,
    membershipTierGrant: 'VIP',
    frameIdGrant: 'frame_royal_gold',
    titleBadgeGrant: 'VIP Party Crown',
    approvesPlatformJoin: true,
    highlights: [
      'Exclusive VIP Gold Crown Profile Badge',
      'Royal Gold Halo Frame + Approved Status',
      '+1,500 Coins · +300 Charms · +400 XP',
    ],
  },
  membership_premium: {
    id: 'membership_premium',
    category: 'premium_membership',
    title: 'Premium Legend Membership',
    subtitle: 'Diamond Mythic Prestige, Velvet Skin & 4,500 Coins',
    badge: 'PREMIUM LEGEND',
    amountInr: 499,
    coinsGrant: 4500,
    charmBonus: 900,
    xpBonus: 1000,
    activenessBonus: 60,
    membershipTierGrant: 'PREMIUM',
    frameIdGrant: 'frame_diamond_mythic',
    skinIdGrant: 'skin_velvet_vip',
    titleBadgeGrant: 'Premium Legend',
    approvesPlatformJoin: true,
    highlights: [
      'Diamond PREMIUM Profile Badge & Velvet VIP Skin',
      'Mythic Diamond Frame + Instant Approved Access',
      '+4,500 Coins · +900 Charms · +1,000 XP',
    ],
  },
};

export interface AuthoritativeShopSku {
  id: string;
  itemType: 'ring' | 'frame' | 'skin' | 'charm_pack' | 'powerup';
  name: string;
  priceCoins: number;
  charmBonus?: number;
  xpBonus?: number;
  activenessBonus?: number;
  frameId?: string;
}

/**
 * Authoritative server-side SKU catalog so clients cannot tamper with prices or bonus amounts.
 */
export const SHOP_SKU_CATALOG: Record<string, AuthoritativeShopSku> = {
  frame_emerald: {
    id: 'frame_emerald',
    itemType: 'frame',
    name: 'Emerald Neon Frame',
    priceCoins: 200,
    frameId: 'frame_emerald',
  },
  frame_royal_gold: {
    id: 'frame_royal_gold',
    itemType: 'frame',
    name: 'Royal Gold Halo Frame',
    priceCoins: 450,
    frameId: 'frame_royal_gold',
  },
  frame_crimson_flame: {
    id: 'frame_crimson_flame',
    itemType: 'frame',
    name: 'Crimson Flame Frame',
    priceCoins: 650,
    frameId: 'frame_crimson_flame',
  },
  frame_diamond_mythic: {
    id: 'frame_diamond_mythic',
    itemType: 'frame',
    name: 'Mythic Diamond Frame',
    priceCoins: 1100,
    frameId: 'frame_diamond_mythic',
  },
  skin_cyber_jersey: {
    id: 'skin_cyber_jersey',
    itemType: 'skin',
    name: 'Neon Cyber Jersey Skin',
    priceCoins: 400,
  },
  skin_velvet_vip: {
    id: 'skin_velvet_vip',
    itemType: 'skin',
    name: 'Midnight Velvet VIP Skin',
    priceCoins: 850,
  },
  powerup_xp_surge: {
    id: 'powerup_xp_surge',
    itemType: 'powerup',
    name: '2x XP & Activeness Surge',
    priceCoins: 220,
    xpBonus: 250,
    activenessBonus: 25,
  },
  charm_rose_quartz: {
    id: 'charm_rose_quartz',
    itemType: 'charm_pack',
    name: 'Rose Quartz Charm Pack',
    priceCoins: 150,
    charmBonus: 80,
    xpBonus: 100,
  },
  charm_vip_booster: {
    id: 'charm_vip_booster',
    itemType: 'charm_pack',
    name: 'VIP Party Crest',
    priceCoins: 350,
    charmBonus: 200,
    xpBonus: 250,
  },
  charm_mythic_star: {
    id: 'charm_mythic_star',
    itemType: 'charm_pack',
    name: 'Mythic Starlight Relic',
    priceCoins: 750,
    charmBonus: 450,
    xpBonus: 600,
  },
  ring_emerald: {
    id: 'ring_emerald',
    itemType: 'ring',
    name: 'Emerald Aura Ring',
    priceCoins: 350,
  },
  ring_ruby: {
    id: 'ring_ruby',
    itemType: 'ring',
    name: 'Crimson Heart Ring',
    priceCoins: 650,
  },
  ring_diamond: {
    id: 'ring_diamond',
    itemType: 'ring',
    name: 'Mythic Gold-Diamond Ring',
    priceCoins: 1200,
  },
};

export function buildUpiDeepLink(orderId: string, amountInr: number, planTitle: string): string {
  const note = `IOIS PLAY ${orderId} - ${planTitle}`.slice(0, 60);
  const params = new URLSearchParams({
    pa: OFFICIAL_UPI_ID,
    pn: OFFICIAL_PAYEE_NAME,
    tr: orderId,
    tn: note,
    am: String(amountInr),
    cu: 'INR',
  });
  return `upi://pay?${params.toString()}`;
}
