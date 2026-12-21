export interface ReleaseNote {
  version: string;
  date: string;
  highlights: string[];
}

export const APP_NAME = 'Mercado em Dia';
export const APP_DESCRIPTION =
  'Gestão inteligente de listas de compras, catálogo de mercado, controle de orçamento e histórico comparativo off-line.';
export const APP_VERSION =
  typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0';
export const APP_BUILD_DATE =
  typeof __APP_BUILD_DATE__ !== 'undefined' ? __APP_BUILD_DATE__ : '2026-12-20';
export const APP_DB_SCHEMA_VERSION = 3;

export const APP_RELEASE_NOTES: ReleaseNote[] = [
  {
    version: '1.2.0',
    date: '21/12/2026',
    highlights: [
      'Nova aba "Todos" em Ir às compras exibindo itens pendentes e já no carrinho dentro de cada categoria.',
      'Botão no cabeçalho para escolher o tema (Claro, Escuro ou Sistema) e acessar Sobre o app.',
    ],
  },
  {
    version: '1.1.0',
    date: '21/12/2026',
    highlights: [
      'Cadastro de categorias com ordenação personalizada (arrastar e soltar ou setas ↑/↓).',
      'Configuração de exibição inicial das categorias em Ir às compras (aberta ou recolhida) por setor e atalhos em lote.',
      'A tela Ir às compras agora respeita exatamente a ordem e o estado inicial definidos nas categorias.',
    ],
  },
  {
    version: '1.0.0',
    date: '20/12/2026',
    highlights: [
      'Orçamento previsto opcional por lista com saldo disponível e alerta visual ao exceder a meta.',
      'Histórico com análise comparativa Previsto × Realizado, indicadores e gráfico de barras.',
      'Tela de compras organizada em cards colapsáveis por categoria com inclusão rápida de itens.',
      'Menu Segurança simplificado com exportação/restauração de backup (JSON e SQLite) e tela Sobre o app.',
      'Funcionamento off-line (PWA) com indicador discreto no cabeçalho e banco SQLite local.',
    ],
  },
];
