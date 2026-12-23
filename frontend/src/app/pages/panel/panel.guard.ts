import { inject } from '@angular/core';
import { CanMatchFn } from '@angular/router';
import { PanelService } from './panel.service';

// Todo endereço do painel tem pelo menos isso (AdminPanel.cs, na API), mais do
// que qualquer página do site: endereço curto nem precisa perguntar.
const MIN_LENGTH = 16;

export const looksLikePanel = (path: string) =>
  path.length >= MIN_LENGTH && /^[a-z0-9-]+$/.test(path);

// false = a rota "não existe", e o app segue pra próxima (a que volta pro início)
export const panelGuard: CanMatchFn = (_route, segments) => {
  const path = segments[0]?.path ?? '';
  return looksLikePanel(path) && inject(PanelService).open(path);
};
