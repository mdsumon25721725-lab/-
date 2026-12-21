import type { MarketplaceState } from '../types/marketplace';

export const HERO_BANNER_SRC = '/src/assets/images/hero_marketplace_banner_1797824114834.jpg';
export const SAMPLE_NID_SRC = '/src/assets/images/kyc_nid_sample_front_1797824115771.jpg';
export const VAULT_TEXTURE_SRC = '/src/assets/images/vault_card_texture_1797826059408.jpg';

/** Clean slate — zero fake jobs, fake users, or pre-seeded transactions. */
export function createInitialState(): MarketplaceState {
  return {
    currentUserId: null,
    users: [],
    kycSubmissions: [],
    jobs: [],
    submissions: [],
    deposits: [],
    withdrawals: [],
    transactions: [],
    p2pOffers: [],
    p2pOrders: [],
    tradePositions: [],
  };
}
