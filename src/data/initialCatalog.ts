import { BrandingSettings, ProductCategory, STALL_ID, DEFAULT_PAYTM_NUMBER } from '../types/pos';

export const DEFAULT_EVENT_LOGO_PATH = '/src/assets/images/raunaq_virasat_emblem_1795868458097.jpg';
export const DEFAULT_PAYTM_QR_PATH = '/assets/aistudio/image_80a253de.png';

export const DEFAULT_BRANDING: BrandingSettings = {
  eventName: 'Raunaq-e-Virasat',
  brandName: 'SWEET BANGLA',
  subtitle: 'Chocolates & Bengali Sweets',
  paytmNumber: DEFAULT_PAYTM_NUMBER,
  paytmUpiId: DEFAULT_PAYTM_NUMBER,
  paytmQrDataUrl: '',
  logoDataUrl: '',
};

export interface SeedProductInput {
  id: string;
  name: string;
  category: ProductCategory;
  price: number;
  imageUrl: string;
  visualVariant: string;
  inStock: boolean;
  sortOrder: number;
  stallId: string;
}

export const INITIAL_PRODUCTS: SeedProductInput[] = [
  // Chocolates
  {
    id: 'milk_chocolate',
    name: 'Milk Chocolate',
    category: ProductCategory.CHOCOLATES,
    price: 20,
    imageUrl: '',
    visualVariant: 'milk-chocolate',
    inStock: true,
    sortOrder: 1,
    stallId: STALL_ID,
  },
  {
    id: 'dark_chocolate',
    name: 'Dark Chocolate',
    category: ProductCategory.CHOCOLATES,
    price: 25,
    imageUrl: '/src/assets/images/product_artisan_chocolates_1795868459648.jpg',
    visualVariant: 'dark-chocolate',
    inStock: true,
    sortOrder: 2,
    stallId: STALL_ID,
  },
  {
    id: 'white_chocolate',
    name: 'White Chocolate',
    category: ProductCategory.CHOCOLATES,
    price: 25,
    imageUrl: '',
    visualVariant: 'white-chocolate',
    inStock: true,
    sortOrder: 3,
    stallId: STALL_ID,
  },
  {
    id: 'almond_chocolate',
    name: 'Almond Chocolate',
    category: ProductCategory.CHOCOLATES,
    price: 30,
    imageUrl: '',
    visualVariant: 'almond-chocolate',
    inStock: true,
    sortOrder: 4,
    stallId: STALL_ID,
  },
  {
    id: 'chocolate_brownie',
    name: 'Chocolate Brownie',
    category: ProductCategory.CHOCOLATES,
    price: 75,
    imageUrl: '',
    visualVariant: 'chocolate-brownie',
    inStock: true,
    sortOrder: 5,
    stallId: STALL_ID,
  },

  // Bengali Sweets
  {
    id: 'sandesh',
    name: 'Sandesh',
    category: ProductCategory.BENGALI_SWEETS,
    price: 40,
    imageUrl: '/src/assets/images/product_bengali_sandesh_1795868458654.jpg',
    visualVariant: 'sandesh',
    inStock: true,
    sortOrder: 6,
    stallId: STALL_ID,
  },
  {
    id: 'narkel_naddu',
    name: 'Narkel Naddu',
    category: ProductCategory.BENGALI_SWEETS,
    price: 30,
    imageUrl: '',
    visualVariant: 'narkel-naddu',
    inStock: true,
    sortOrder: 7,
    stallId: STALL_ID,
  },
  {
    id: 'patishapta',
    name: 'Patishapta',
    category: ProductCategory.BENGALI_SWEETS,
    price: 40,
    imageUrl: '/src/assets/images/product_patishapta_sweets_1795868459605.jpg',
    visualVariant: 'patishapta',
    inStock: true,
    sortOrder: 8,
    stallId: STALL_ID,
  },
  {
    id: 'gajar_ka_halwa_50g',
    name: 'Gajar Ka Halwa (50g)',
    category: ProductCategory.BENGALI_SWEETS,
    price: 70,
    imageUrl: '/src/assets/images/product_gajar_halwa_1795868459880.jpg',
    visualVariant: 'gajar-halwa',
    inStock: true,
    sortOrder: 9,
    stallId: STALL_ID,
  },

  // Savouries
  {
    id: 'vegetable_chop',
    name: 'Vegetable Chop',
    category: ProductCategory.SAVOURIES,
    price: 40,
    imageUrl: '',
    visualVariant: 'vegetable-chop',
    inStock: true,
    sortOrder: 10,
    stallId: STALL_ID,
  },
  {
    id: 'papri_chaat_100g',
    name: 'Papri Chaat (100g)',
    category: ProductCategory.SAVOURIES,
    price: 60,
    imageUrl: '/src/assets/images/product_papri_chaat_1795868459649.jpg',
    visualVariant: 'papri-chaat',
    inStock: true,
    sortOrder: 11,
    stallId: STALL_ID,
  },
];
