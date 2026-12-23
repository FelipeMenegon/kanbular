import { DOCUMENT, Service, inject } from '@angular/core';
import { NavigationError } from '@angular/router';
import { ToastService } from './toast.service';
import { t } from '../i18n/translate';

const STORAGE_KEY = 'kanbular-stale-reload';
const RETRY_MS = 30_000;

// a frase de cada navegador quando o arquivo de uma tela não abre
const MISSING_FILE = /dynamically imported module|importing a module script/i;

// Depois de uma publicação, a aba que já estava aberta pede arquivos da versão
// antiga, que não existem mais, e o clique não faria nada. Abrir o endereço pelo
// servidor traz a versão nova. Sem internet, só avisa: recarregar apagaria a tela.
@Service()
export class StaleTabService {
  private window = inject(DOCUMENT).defaultView!;
  private toast = inject(ToastService);

  async recover({ error, url }: NavigationError) {
    if (!(error instanceof Error) || !MISSING_FILE.test(error.message)) return;

    if ((await this.online()) && this.firstTry()) this.open(url);
    else this.toast.error(t('Não foi possível abrir a página. Confira sua internet e tente de novo.'));
  }

  protected open(url: string) {
    this.window.location.assign(url);
  }

  private async online() {
    try {
      return (await fetch('/', { method: 'HEAD', cache: 'no-store' })).ok;
    } catch {
      return false;
    }
  }

  // Recarregou agora há pouco e não adiantou? Não fica em círculo. Com o storage
  // bloqueado não dá pra saber, então nem recarrega.
  private firstTry() {
    try {
      const last = Number(sessionStorage.getItem(STORAGE_KEY));
      sessionStorage.setItem(STORAGE_KEY, String(Date.now()));
      return Date.now() - last > RETRY_MS;
    } catch {
      return false;
    }
  }
}
