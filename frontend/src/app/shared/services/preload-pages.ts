import { Service } from '@angular/core';
import { PreloadingStrategy, Route } from '@angular/router';
import { EMPTY, catchError, switchMap, timer } from 'rxjs';

// espera a página aberta terminar de carregar, pra não disputar a internet com ela
const PRELOAD_DELAY_MS = 2000;

// Baixa por trás o código das páginas marcadas com data: { preload: true }. Só
// essas: o painel, por exemplo, não é baixado por quem não vai usar.
@Service()
export class PreloadPages implements PreloadingStrategy {
  preload(route: Route, load: () => ReturnType<PreloadingStrategy['preload']>) {
    if (!route.data?.['preload']) return EMPTY;
    // sem internet agora? O clique tenta de novo
    return timer(PRELOAD_DELAY_MS).pipe(switchMap(load), catchError(() => EMPTY));
  }
}
