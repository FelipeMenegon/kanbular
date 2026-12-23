import { Component } from '@angular/core';

// O lugar de um card enquanto a grade carrega. Usa o próprio estilo do card
// (template-card.scss) pra ter sempre o mesmo tamanho dele.
@Component({
  selector: 'app-template-card-skeleton',
  template: `
    <div class="card shimmer">
      <div class="cover">
        <span class="bone title"></span>
        <div class="columns">
          <span class="bone"></span>
          <span class="bone"></span>
          <span class="bone"></span>
          <span class="bone"></span>
        </div>
      </div>
      <div class="body">
        <div class="summary">
          <span class="bone"></span>
          <span class="bone"></span>
        </div>
        <span class="bone round tag-bone"></span>
      </div>
      <div class="footer">
        <span class="bone avatar"></span>
        <span class="bone name"></span>
        <span class="bone numbers"></span>
      </div>
    </div>
  `,
  styleUrls: ['../template-card/template-card.scss', './template-card-skeleton.scss'],
  host: { 'aria-hidden': 'true' },
})
export class TemplateCardSkeleton {}
