export function formatBRL(val: number): string {
  return 'R$ ' + val.toFixed(2).replace('.', ',');
}

export function formatPriceOnly(cents: number): string {
  return (cents / 100).toFixed(2).replace('.', ',');
}

export function formatQty(q: number): string {
  return String(q).replace('.', ',');
}

export function getTodayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getYesterdayISO(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatISOToBR(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function getMonthLabelFromISO(iso: string): string {
  const months = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
  ];
  const parts = iso.split('-');
  if (parts.length !== 3) return 'Mês';
  const idx = Number(parts[1]) - 1;
  return months[idx] ?? 'Mês';
}
