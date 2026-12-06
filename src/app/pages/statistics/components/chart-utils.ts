import { DestroyRef, ElementRef, afterNextRender, inject, signal } from '@angular/core';

// Peças comuns dos gráficos da página Estatísticas.

export interface ChartSeries {
  key: string;
  name: string;
  color: string; // var(--chart-...)
  values: number[];
}

export interface LegendItem {
  name: string;
  color: string;
  kind: 'bar' | 'line' | 'area';
}

// largura do host, atualizada quando a janela ou o menu mudam de tamanho.
// Chamar num inicializador de campo (precisa do contexto de injeção).
export function observeWidth() {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  const destroyRef = inject(DestroyRef);
  const width = signal(0);

  afterNextRender(() => {
    width.set(host.clientWidth);
    const observer = new ResizeObserver(([entry]) =>
      width.set(Math.floor(entry.contentRect.width)),
    );
    observer.observe(host);
    destroyRef.onDestroy(() => observer.disconnect());
  });

  return width.asReadonly();
}

// eixo Y com números redondos (0, 2, 4...) e ~4 divisões; contagens são inteiras
export function niceScale(maxValue: number, divisions = 4) {
  const raw = Math.max(1, maxValue) / divisions;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, ([1, 2, 5, 10].find((m) => m * magnitude >= raw) ?? 10) * magnitude);
  const max = Math.max(step, Math.ceil(maxValue / step) * step);

  const ticks: number[] = [];
  for (let v = 0; v <= max + step / 2; v += step) ticks.push(v);
  return { max, ticks };
}

// coluna com as pontas de cima arredondadas e a base reta (apoiada no eixo)
export function columnPath(x: number, y: number, width: number, height: number, radius = 4) {
  if (height <= 0) return '';
  const r = Math.min(radius, width / 2, height);
  return (
    `M${x},${y + height}` +
    `V${y + r}` +
    `A${r},${r} 0 0 1 ${x + r},${y}` +
    `H${x + width - r}` +
    `A${r},${r} 0 0 1 ${x + width},${y + r}` +
    `V${y + height}Z`
  );
}

// quais rótulos do eixo X cabem; o último (o período atual) sempre aparece
export function visibleLabelIndexes(count: number, plotWidth: number, minSpacing = 46) {
  const fit = Math.max(1, Math.floor(plotWidth / minSpacing));
  const step = Math.max(1, Math.ceil(count / fit));
  const indexes = new Set<number>();
  for (let i = count - 1; i >= 0; i -= step) indexes.add(i);
  return indexes;
}
