import { Pipe, PipeTransform } from '@angular/core';
import { t } from './translate';

// {{ 'Salvar' | t }} e [title]="'Abrir {name}' | t: { name: project.name }"
@Pipe({ name: 't' })
export class TranslatePipe implements PipeTransform {
  transform(text: string, params?: Record<string, string | number>): string {
    return t(text, params);
  }
}
