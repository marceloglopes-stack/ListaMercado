import type {
  Category,
  PaymentMethod,
  Product,
  PurchaseRecord,
  ShoppingList,
  UnitOfMeasure,
} from '../types';

export const INITIAL_CATEGORIES: Category[] = [
  { id: 1, name: 'Mercearia', icon: 'rice_bowl' },
  { id: 2, name: 'Hortifruti', icon: 'nutrition' },
  { id: 3, name: 'Açougue', icon: 'set_meal' },
  { id: 4, name: 'Laticínios', icon: 'egg_alt' },
  { id: 5, name: 'Limpeza', icon: 'cleaning_services' },
  { id: 6, name: 'Padaria', icon: 'bakery_dining' },
  { id: 7, name: 'Bebidas', icon: 'local_drink' },
  { id: 8, name: 'Higiene', icon: 'soap' },
  { id: 9, name: 'Utilidades', icon: 'home_repair_service' },
];

export const INITIAL_UNITS: UnitOfMeasure[] = [
  { id: 1, name: 'Unidade', abbr: 'un', mode: 'Inteira (1, 2, 3)' },
  { id: 2, name: 'Quilograma', abbr: 'kg', mode: 'Fracionada (0,5 / 1,5)' },
  { id: 3, name: 'Grama', abbr: 'g', mode: 'Fracionada (0,5 / 1,5)' },
  { id: 4, name: 'Litro', abbr: 'L', mode: 'Fracionada (0,5 / 1,5)' },
  { id: 5, name: 'Mililitro', abbr: 'ml', mode: 'Inteira (1, 2, 3)' },
  { id: 6, name: 'Pacote', abbr: 'pct', mode: 'Inteira (1, 2, 3)' },
  { id: 7, name: 'Caixa', abbr: 'cx', mode: 'Inteira (1, 2, 3)' },
  { id: 8, name: 'Dúzia', abbr: 'dz', mode: 'Inteira (1, 2, 3)' },
  { id: 9, name: 'Bandeja', abbr: 'bdj', mode: 'Inteira (1, 2, 3)' },
];

export const INITIAL_PAYMENTS: PaymentMethod[] = [
  {
    id: 1,
    name: 'Cartão de Crédito',
    detail: 'Nubank · final 4821',
    type: 'Cartão de Crédito',
    icon: 'credit_card',
  },
  {
    id: 2,
    name: 'Vale-Alimentação',
    detail: 'Alelo Alimentação',
    type: 'Vale-Alimentação',
    icon: 'badge',
  },
  {
    id: 3,
    name: 'Pix',
    detail: 'Pagamento instantâneo',
    type: 'Pix',
    icon: 'qr_code_2',
  },
  {
    id: 4,
    name: 'Cartão de Débito',
    detail: 'Conta corrente',
    type: 'Cartão de Débito',
    icon: 'payments',
  },
  {
    id: 5,
    name: 'Dinheiro',
    detail: 'Pagamento em espécie',
    type: 'Dinheiro',
    icon: 'attach_money',
  },
];

export const INITIAL_PRODUCTS: Product[] = [
  // Mercearia
  { id: 1, name: 'Arroz Agulhinha Tipo 1', brand: 'Camil', category: 'Mercearia', unit: 'pct' },
  { id: 2, name: 'Feijão Carioca', brand: 'Kicaldo', category: 'Mercearia', unit: 'pct' },
  { id: 3, name: 'Azeite Extra Virgem', brand: 'Gallo', category: 'Mercearia', unit: 'ml' },
  { id: 7, name: 'Café Torrado e Moído', brand: 'Pilão', category: 'Mercearia', unit: 'g' },
  { id: 13, name: 'Macarrão Espaguete', brand: 'Barilla', category: 'Mercearia', unit: 'pct' },
  { id: 14, name: 'Açúcar Refinado', brand: 'União', category: 'Mercearia', unit: 'pct' },

  // Hortifruti
  { id: 5, name: 'Tomate Italiano', category: 'Hortifruti', unit: 'kg' },
  { id: 9, name: 'Banana Prata', category: 'Hortifruti', unit: 'kg' },
  { id: 11, name: 'Ovos Brancos', category: 'Hortifruti', unit: 'dz' },
  { id: 201, name: 'Alface Crespa', category: 'Hortifruti', unit: 'un' },
  { id: 203, name: 'Mamão Formosa', category: 'Hortifruti', unit: 'kg' },
  { id: 204, name: 'Batata Inglesa', category: 'Hortifruti', unit: 'kg' },

  // Açougue
  { id: 4, name: 'Peito de Frango', category: 'Açougue', unit: 'kg' },
  { id: 101, name: 'Picanha Bovina', category: 'Açougue', unit: 'kg' },
  { id: 102, name: 'Linguiça Toscana', category: 'Açougue', unit: 'kg' },

  // Laticínios
  { id: 6, name: 'Leite Integral', brand: 'Italac', category: 'Laticínios', unit: 'cx' },
  { id: 15, name: 'Iogurte Natural', brand: 'Nestlé', category: 'Laticínios', unit: 'un' },
  { id: 16, name: 'Queijo Muçarela', category: 'Laticínios', unit: 'bdj' },

  // Limpeza
  { id: 8, name: 'Detergente Neutro', brand: 'Ypê', category: 'Limpeza', unit: 'un' },
  { id: 10, name: 'Sabão Líquido', brand: 'Omo', category: 'Limpeza', unit: 'L' },
  { id: 17, name: 'Água Sanitária', brand: 'Qboa', category: 'Limpeza', unit: 'L' },

  // Padaria
  { id: 12, name: 'Pão de Forma Integral', brand: 'Wickbold', category: 'Padaria', unit: 'pct' },
  { id: 104, name: 'Pão de Alho', category: 'Padaria', unit: 'bdj' },

  // Bebidas
  { id: 18, name: 'Suco de Laranja Integral', brand: 'Natural One', category: 'Bebidas', unit: 'L' },
  { id: 19, name: 'Água Mineral sem Gás', brand: 'Crystal', category: 'Bebidas', unit: 'pct' },
  { id: 20, name: 'Refrigerante Guaraná', brand: 'Antarctica', category: 'Bebidas', unit: 'L' },

  // Higiene
  { id: 21, name: 'Creme Dental', brand: 'Colgate', category: 'Higiene', unit: 'un' },
  { id: 22, name: 'Sabonete em Barra', brand: 'Dove', category: 'Higiene', unit: 'un' },
  { id: 23, name: 'Papel Higiênico', brand: 'Neve', category: 'Higiene', unit: 'pct' },

  // Utilidades
  { id: 103, name: 'Carvão Vegetal', category: 'Utilidades', unit: 'pct' },
];

export const INITIAL_LISTS: ShoppingList[] = [
  // Dentro da meta (~41% utilizado) — várias categorias colapsáveis
  {
    id: 'mensal',
    name: 'Compra do Mês',
    store: 'Atacadão Central',
    updated: 'Atualizada hoje',
    budget: 400,
    items: [
      { id: 1, name: 'Arroz Agulhinha Tipo 1', category: 'Mercearia', unit: 'pct', qty: 2, price: 26.90, checked: false },
      { id: 2, name: 'Feijão Carioca', category: 'Mercearia', unit: 'pct', qty: 3, price: 8.90, checked: false },
      { id: 3, name: 'Azeite Extra Virgem', category: 'Mercearia', unit: 'ml', qty: 1, price: 39.90, checked: false },
      { id: 4, name: 'Peito de Frango', category: 'Açougue', unit: 'kg', qty: 2, price: 22.90, checked: false },
      { id: 5, name: 'Tomate Italiano', category: 'Hortifruti', unit: 'kg', qty: 1.5, price: 0, checked: false },
      { id: 12, name: 'Pão de Forma Integral', category: 'Padaria', unit: 'pct', qty: 2, price: 0, checked: false },
      { id: 18, name: 'Suco de Laranja Integral', category: 'Bebidas', unit: 'L', qty: 2, price: 0, checked: false },
      { id: 21, name: 'Creme Dental', category: 'Higiene', unit: 'un', qty: 2, price: 0, checked: false },
      { id: 6, name: 'Leite Integral', category: 'Laticínios', unit: 'cx', qty: 6, price: 4.89, checked: true },
      { id: 7, name: 'Café Torrado e Moído', category: 'Mercearia', unit: 'g', qty: 2, price: 18.90, checked: true },
      { id: 16, name: 'Queijo Muçarela', category: 'Laticínios', unit: 'bdj', qty: 2, price: 16.50, checked: true },
      { id: 8, name: 'Detergente Neutro', category: 'Limpeza', unit: 'un', qty: 4, price: 2.65, checked: true },
      { id: 10, name: 'Sabão Líquido', category: 'Limpeza', unit: 'L', qty: 1, price: 38.90, checked: true },
      { id: 9, name: 'Banana Prata', category: 'Hortifruti', unit: 'kg', qty: 2, price: 7.90, checked: true },
    ],
  },
  // Perto do limite (~88% utilizado)
  {
    id: 'churrasco',
    name: 'Churrasco Sábado',
    store: 'Assaí Atacadista',
    updated: 'Ontem',
    budget: 260,
    items: [
      { id: 102, name: 'Linguiça Toscana', category: 'Açougue', unit: 'kg', qty: 1.5, price: 0, checked: false },
      { id: 19, name: 'Água Mineral sem Gás', category: 'Bebidas', unit: 'pct', qty: 1, price: 0, checked: false },
      { id: 5, name: 'Tomate Italiano', category: 'Hortifruti', unit: 'kg', qty: 1, price: 0, checked: false },
      { id: 101, name: 'Picanha Bovina', category: 'Açougue', unit: 'kg', qty: 2, price: 69.90, checked: true },
      { id: 103, name: 'Carvão Vegetal', category: 'Utilidades', unit: 'pct', qty: 1, price: 24.50, checked: true },
      { id: 104, name: 'Pão de Alho', category: 'Padaria', unit: 'bdj', qty: 2, price: 12.90, checked: true },
      { id: 20, name: 'Refrigerante Guaraná', category: 'Bebidas', unit: 'L', qty: 4, price: 9.50, checked: true },
    ],
  },
  // Orçamento excedido (~112% utilizado)
  {
    id: 'semana',
    name: 'Feira da Semana',
    store: 'Sacolão da Vila',
    updated: 'Há 2 dias',
    budget: 55,
    items: [
      { id: 204, name: 'Batata Inglesa', category: 'Hortifruti', unit: 'kg', qty: 1.5, price: 0, checked: false },
      { id: 11, name: 'Ovos Brancos', category: 'Hortifruti', unit: 'dz', qty: 2, price: 11.50, checked: true },
      { id: 203, name: 'Mamão Formosa', category: 'Hortifruti', unit: 'kg', qty: 2, price: 6.80, checked: true },
      { id: 9, name: 'Banana Prata', category: 'Hortifruti', unit: 'kg', qty: 2, price: 7.90, checked: true },
      { id: 201, name: 'Alface Crespa', category: 'Hortifruti', unit: 'un', qty: 2, price: 4.50, checked: true },
    ],
  },
  // Sem orçamento definido (orçamento opcional)
  {
    id: 'higiene',
    name: 'Reposição Higiene',
    store: 'Carrefour Bairro',
    updated: 'Há 4 dias',
    items: [
      { id: 21, name: 'Creme Dental', category: 'Higiene', unit: 'un', qty: 2, price: 0, checked: false },
      { id: 17, name: 'Água Sanitária', category: 'Limpeza', unit: 'L', qty: 1, price: 0, checked: false },
      { id: 23, name: 'Papel Higiênico', category: 'Higiene', unit: 'pct', qty: 1, price: 24.90, checked: true },
      { id: 22, name: 'Sabonete em Barra', category: 'Higiene', unit: 'un', qty: 4, price: 4.25, checked: true },
    ],
  },
];

export const INITIAL_PURCHASES: PurchaseRecord[] = [
  {
    id: 1,
    store: 'Sacolão da Vila',
    dateISO: '2026-12-19',
    date: '19/12/2026',
    payment: 'Pix',
    paymentId: 3,
    paymentIcon: 'qr_code_2',
    total: 51.90,
    budget: 65,
    listName: 'Feira da Semana',
    items: [
      { name: '2× Alface Crespa', subtotal: 9.00 },
      { name: '2 kg Tomate Italiano', subtotal: 17.80 },
      { name: '1 dz Ovos Brancos', subtotal: 11.50 },
      { name: '2 kg Mamão Formosa', subtotal: 13.60 },
    ],
  },
  {
    id: 2,
    store: 'Atacadão Central',
    dateISO: '2026-12-15',
    date: '15/12/2026',
    payment: 'Vale-Alimentação',
    paymentId: 2,
    paymentIcon: 'badge',
    total: 369.54,
    budget: 380,
    listName: 'Compra do Mês',
    items: [
      { name: '2 pct Arroz Agulhinha Tipo 1', subtotal: 53.80 },
      { name: '3 pct Feijão Carioca', subtotal: 26.70 },
      { name: '1× Azeite Extra Virgem', subtotal: 39.90 },
      { name: '6 cx Leite Integral', subtotal: 29.34 },
      { name: '2× Café Torrado e Moído', subtotal: 37.80 },
      { name: '4 kg Peito de Frango', subtotal: 91.60 },
      { name: '2 L Sabão Líquido', subtotal: 79.80 },
      { name: '4× Detergente Neutro', subtotal: 10.60 },
    ],
  },
  {
    id: 3,
    store: 'Assaí Atacadista',
    dateISO: '2026-12-11',
    date: '11/12/2026',
    payment: 'Cartão de Crédito',
    paymentId: 1,
    paymentIcon: 'credit_card',
    total: 259.40,
    budget: 240,
    listName: 'Churrasco Família',
    items: [
      { name: '2,5 kg Picanha Bovina', subtotal: 174.75 },
      { name: '1,5 kg Linguiça Toscana', subtotal: 34.35 },
      { name: '1 pct Carvão Vegetal', subtotal: 24.50 },
      { name: '2 bdj Pão de Alho', subtotal: 25.80 },
    ],
  },
  {
    id: 4,
    store: 'Carrefour Bairro',
    dateISO: '2026-12-06',
    date: '06/12/2026',
    payment: 'Cartão de Débito',
    paymentId: 4,
    paymentIcon: 'payments',
    total: 154.50,
    budget: 140,
    listName: 'Despensa e Higiene',
    items: [
      { name: '2 pct Papel Higiênico', subtotal: 49.80 },
      { name: '6× Sabonete em Barra', subtotal: 25.50 },
      { name: '3× Creme Dental', subtotal: 17.70 },
      { name: '2× Pão de Forma Integral', subtotal: 21.80 },
      { name: '3× Iogurte Natural', subtotal: 15.90 },
      { name: '2 L Suco de Laranja Integral', subtotal: 23.80 },
    ],
  },
  {
    id: 5,
    store: 'Sacolão da Vila',
    dateISO: '2026-12-02',
    date: '02/12/2026',
    payment: 'Dinheiro',
    paymentId: 5,
    paymentIcon: 'attach_money',
    total: 38.90,
    listName: 'Compra Avulsa',
    items: [
      { name: '2 kg Banana Prata', subtotal: 15.80 },
      { name: '2 kg Batata Inglesa', subtotal: 11.60 },
      { name: '1 dz Ovos Brancos', subtotal: 11.50 },
    ],
  },
  {
    id: 6,
    store: 'Atacadão Central',
    dateISO: '2026-11-18',
    date: '18/11/2026',
    payment: 'Vale-Alimentação',
    paymentId: 2,
    paymentIcon: 'badge',
    total: 520.60,
    budget: 560,
    listName: 'Compra de Novembro',
    items: [
      { name: 'Itens de mercearia e limpeza (12 itens)', subtotal: 286.40 },
      { name: 'Carnes e laticínios (6 itens)', subtotal: 234.20 },
    ],
  },
  {
    id: 7,
    store: 'Assaí Atacadista',
    dateISO: '2026-11-08',
    date: '08/11/2026',
    payment: 'Cartão de Crédito',
    paymentId: 1,
    paymentIcon: 'credit_card',
    total: 367.40,
    budget: 350,
    listName: 'Reposição Quinzenal',
    items: [
      { name: 'Despensa quinzenal (8 itens)', subtotal: 242.90 },
      { name: 'Hortifruti e padaria (4 itens)', subtotal: 124.50 },
    ],
  },
  {
    id: 8,
    store: 'Carrefour Bairro',
    dateISO: '2026-10-21',
    date: '21/10/2026',
    payment: 'Cartão de Débito',
    paymentId: 4,
    paymentIcon: 'payments',
    total: 187.70,
    budget: 200,
    listName: 'Higiene e Bebidas',
    items: [
      { name: 'Higiene e limpeza (6 itens)', subtotal: 108.50 },
      { name: 'Bebidas e padaria (5 itens)', subtotal: 79.20 },
    ],
  },
  {
    id: 9,
    store: 'Atacadão Central',
    dateISO: '2026-10-12',
    date: '12/10/2026',
    payment: 'Vale-Alimentação',
    paymentId: 2,
    paymentIcon: 'badge',
    total: 674.80,
    budget: 650,
    listName: 'Compra de Outubro',
    items: [
      { name: 'Compra mensal completa (19 itens)', subtotal: 674.80 },
    ],
  },
  {
    id: 10,
    store: 'Assaí Atacadista',
    dateISO: '2026-09-14',
    date: '14/09/2026',
    payment: 'Cartão de Crédito',
    paymentId: 1,
    paymentIcon: 'credit_card',
    total: 785.20,
    budget: 820,
    listName: 'Compra de Setembro',
    items: [
      { name: 'Compra mensal de setembro (21 itens)', subtotal: 785.20 },
    ],
  },
];
