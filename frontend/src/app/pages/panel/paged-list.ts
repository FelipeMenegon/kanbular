import { computed, signal } from '@angular/core';
import { PanelPage, panelErrorMessage } from './panel.service';

export const PAGE_SIZE = 50; // o mesmo da API (AdminService.PageSize)
const SEARCH_DELAY = 300;

// Lista com busca e páginas (contas e projetos usam a mesma)
export class PagedList<T> {
  readonly items = signal<T[]>([]);
  readonly total = signal(0);
  readonly page = signal(0);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly lastPage = computed(() => Math.max(0, Math.ceil(this.total() / PAGE_SIZE) - 1));

  private term = '';
  private request = 0;
  private timer?: ReturnType<typeof setTimeout>;

  constructor(private load: (search: string, page: number) => Promise<PanelPage<T>>) {
    this.refresh();
  }

  // espera a pessoa parar de digitar
  search(term: string) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.term = term;
      this.goTo(0);
    }, SEARCH_DELAY);
  }

  goTo(page: number) {
    this.page.set(page);
    return this.refresh();
  }

  async refresh(): Promise<void> {
    const request = ++this.request;
    this.loading.set(true);
    try {
      const { items, total } = await this.load(this.term, this.page());
      if (request !== this.request) return; // já pediram outra coisa depois

      this.items.set(items);
      this.total.set(total);
      this.error.set('');

      // excluiu o último da página: volta pra anterior
      if (!items.length && this.page() > this.lastPage()) await this.goTo(this.lastPage());
    } catch (error) {
      if (request === this.request) this.error.set(panelErrorMessage(error));
    } finally {
      if (request === this.request) this.loading.set(false);
    }
  }
}
