import { Component, computed, inject, signal } from '@angular/core';
import { form } from '@angular/forms/signals';
import { ActivatedRoute } from '@angular/router';
import { AuthService } from '../../shared/services/auth.service';
import { ThemeService } from '../../shared/services/theme.service';
import { AuthBoard, FormFill } from './components/auth-board/auth-board';
import { AuthForm } from './components/auth-form/auth-form';
import { AuthMode, EMPTY_AUTH, authSchema } from './auth-form.model';
import { ThemeIcon } from '../../shared/components/theme-icon/theme-icon';
import { TranslatePipe } from '../../shared/i18n/translate.pipe';

// Tela de entrar / criar conta. Fica fora do layout do app (sem header nem
// menu lateral, ver App.bare): à esquerda o login vira um quadro kanban, à
// direita o formulário é um card de tarefa.
@Component({
  selector: 'app-auth',
  imports: [AuthBoard, AuthForm, ThemeIcon, TranslatePipe],
  templateUrl: './auth.html',
  styleUrl: './auth.scss',
})
export class Auth {
  protected auth = inject(AuthService);
  protected theme = inject(ThemeService);

  protected readonly mode = signal<AuthMode>('login');

  // veio do "Trocar conta" do menu (/login?email=...): o e-mail já vem preenchido
  private readonly model = signal({
    ...EMPTY_AUTH,
    email: inject(ActivatedRoute).snapshot.queryParamMap.get('email')?.slice(0, 254) ?? '',
  });
  protected readonly authForm = form(this.model, authSchema(this.mode));

  // move o card "Preencher seus dados" no quadro conforme a pessoa preenche
  protected readonly fill = computed<FormFill>(() => {
    if (this.authForm().valid()) return 'ready';
    const { name, email, password, confirm } = this.model();
    return name || email || password || confirm ? 'partial' : 'empty';
  });

  constructor() {
    // volta pro começo se a pessoa sair e entrar de novo na tela
    this.auth.reset();
  }
}
