// Starting Wealth Rules for Buy Equipment Mode
export interface ClassWealthRule {
  class_id: string;
  dice_count: number;
  dice_sides: number;
  multiplier: number;
  average_gp: number;
}

// New Player Shop Items
export interface ShopItem {
  id: string;
  name: string;
  category: 'Armor' | 'Weapon' | 'Adventuring Gear';
  cost_gp: number;
  ac?: number; // Only for armor
  description?: string;
}

// Equipment Purchase Tracking
export interface PurchasedItem extends ShopItem {
  purchased: boolean;
  quantity: number;
}