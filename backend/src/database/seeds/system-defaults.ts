import { CategoryType } from '../enums/database.enums.js';

export interface SystemCategorySeed {
  name: string;
  slug: string;
  type: CategoryType;
  icon: string;
  color: string;
}

export interface SystemPaymentMethodSeed {
  code: string;
  name: string;
  sortOrder: number;
}

export const SYSTEM_EXPENSE_CATEGORIES: SystemCategorySeed[] = [
  { name: 'Groceries', slug: 'groceries', type: CategoryType.EXPENSE, icon: 'shopping-cart', color: '#16a34a' },
  { name: 'Vegetables and fruits', slug: 'vegetables-and-fruits', type: CategoryType.EXPENSE, icon: 'carrot', color: '#22c55e' },
  { name: 'Milk and dairy', slug: 'milk-and-dairy', type: CategoryType.EXPENSE, icon: 'milk', color: '#0284c7' },
  { name: 'House rent', slug: 'house-rent', type: CategoryType.EXPENSE, icon: 'home', color: '#1e3a8a' },
  { name: 'Electricity', slug: 'electricity', type: CategoryType.EXPENSE, icon: 'zap', color: '#eab308' },
  { name: 'Water', slug: 'water', type: CategoryType.EXPENSE, icon: 'droplets', color: '#0ea5e9' },
  { name: 'Gas', slug: 'gas', type: CategoryType.EXPENSE, icon: 'flame', color: '#f97316' },
  { name: 'Internet and mobile', slug: 'internet-and-mobile', type: CategoryType.EXPENSE, icon: 'wifi', color: '#6366f1' },
  { name: 'Transportation', slug: 'transportation', type: CategoryType.EXPENSE, icon: 'bus', color: '#475569' },
  { name: 'Petrol', slug: 'petrol', type: CategoryType.EXPENSE, icon: 'fuel', color: '#ea580c' },
  { name: 'Medical', slug: 'medical', type: CategoryType.EXPENSE, icon: 'heart-pulse', color: '#dc2626' },
  { name: 'Education', slug: 'education', type: CategoryType.EXPENSE, icon: 'graduation-cap', color: '#2563eb' },
  { name: 'Household maintenance', slug: 'household-maintenance', type: CategoryType.EXPENSE, icon: 'wrench', color: '#64748b' },
  { name: 'Shopping', slug: 'shopping', type: CategoryType.EXPENSE, icon: 'shopping-bag', color: '#db2777' },
  { name: 'Food and dining', slug: 'food-and-dining', type: CategoryType.EXPENSE, icon: 'utensils', color: '#d97706' },
  { name: 'Entertainment', slug: 'entertainment', type: CategoryType.EXPENSE, icon: 'film', color: '#7c3aed' },
  { name: 'Insurance', slug: 'insurance', type: CategoryType.EXPENSE, icon: 'shield-check', color: '#0f766e' },
  { name: 'Other', slug: 'other-expense', type: CategoryType.EXPENSE, icon: 'circle-ellipsis', color: '#6b7280' },
];

export const SYSTEM_INCOME_CATEGORIES: SystemCategorySeed[] = [
  { name: 'Salary', slug: 'salary', type: CategoryType.INCOME, icon: 'briefcase', color: '#15803d' },
  { name: 'Business', slug: 'business', type: CategoryType.INCOME, icon: 'building-2', color: '#0f766e' },
  { name: 'Rental income', slug: 'rental-income', type: CategoryType.INCOME, icon: 'key-round', color: '#1d4ed8' },
  { name: 'Interest', slug: 'interest', type: CategoryType.INCOME, icon: 'landmark', color: '#0369a1' },
  { name: 'Other income', slug: 'other-income', type: CategoryType.INCOME, icon: 'plus-circle', color: '#4d7c0f' },
];

export const SYSTEM_PAYMENT_METHODS: SystemPaymentMethodSeed[] = [
  { code: 'CASH', name: 'Cash', sortOrder: 1 },
  { code: 'UPI', name: 'UPI', sortOrder: 2 },
  { code: 'BANK_TRANSFER', name: 'Bank transfer', sortOrder: 3 },
  { code: 'DEBIT_CARD', name: 'Debit card', sortOrder: 4 },
  { code: 'CREDIT_CARD', name: 'Credit card', sortOrder: 5 },
  { code: 'WALLET', name: 'Wallet', sortOrder: 6 },
  { code: 'OTHER', name: 'Other', sortOrder: 7 },
];
