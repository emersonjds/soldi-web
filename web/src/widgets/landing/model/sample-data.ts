import type { SplitSegment } from "@/shared/ui/split-bar";

export const MONTH_SAMPLE = { projected: "312.40", today: "1874.15" };

export const LAUNCH_SAMPLE = {
  amount: "42.90",
  kinds: ["Entrada", "Conta", "Diário"],
  selected: "Diário",
  categories: [
    { icon: "utensils", color: "cat-1", label: "Mercado" },
    { icon: "car", color: "cat-5", label: "Transporte" },
    { icon: "coffee", color: "cat-9", label: "Lazer" },
  ],
};

export const BILLS_SAMPLE = [
  { name: "Aluguel", day: "05", amount: "1450.00", paid: true },
  { name: "Internet", day: "12", amount: "99.90", paid: true },
  { name: "Cartão Nu", day: "20", amount: "832.47", paid: false },
];

export const COFRINHO_SAMPLE = { name: "Viagem", saved: "1800.00", goal: "3000.00", percent: 60 };

export const YEAR_SAMPLE = {
  total: "4830.00",
  months: [
    { month: "jan", height: 40 },
    { month: "fev", height: 55 },
    { month: "mar", height: 35 },
    { month: "abr", height: 62 },
    { month: "mai", height: 48 },
    { month: "jun", height: 70 },
    { month: "jul", height: 58 },
    { month: "ago", height: 80 },
    { month: "set", height: 66 },
    { month: "out", height: 74 },
    { month: "nov", height: 88 },
    { month: "dez", height: 95 },
  ],
};

export const SPENDING_SPLIT: SplitSegment[] = [
  { label: "Contas", amount: "2382.37", tone: "bills" },
  { label: "Diário", amount: "1568.73", tone: "daily" },
  { label: "Guardado", amount: "1000.00", tone: "saved" },
];

export const SPENDING_CATEGORIES = [
  { icon: "home", color: "cat-3", label: "Moradia", share: "38%" },
  { icon: "utensils", color: "cat-1", label: "Mercado", share: "24%" },
  { icon: "car", color: "cat-5", label: "Transporte", share: "11%" },
];

export const CATEGORY_CHIPS = [
  { icon: "shopping-cart", color: "cat-1", label: "Mercado" },
  { icon: "home", color: "cat-3", label: "Aluguel" },
  { icon: "zap", color: "cat-7", label: "Luz" },
  { icon: "wallet", color: "cat-12", label: "Salário" },
  { icon: "plane", color: "cat-13", label: "Cofrinho Viagem" },
  { icon: "wifi", color: "cat-16", label: "Internet" },
  { icon: "bus", color: "cat-5", label: "Transporte" },
  { icon: "pill", color: "cat-21", label: "Farmácia" },
  { icon: "film", color: "cat-9", label: "Lazer" },
  { icon: "paw-print", color: "cat-18", label: "Pets" },
];
