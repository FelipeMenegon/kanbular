import { Signal } from '@angular/core';
import {
  applyWhen,
  email,
  maxLength,
  minLength,
  required,
  schema,
  validate,
} from '@angular/forms/signals';

export type AuthMode = 'login' | 'register';

export interface AuthModel {
  name: string;
  email: string;
  password: string;
  confirm: string;
}

export const EMPTY_AUTH: AuthModel = { name: '', email: '', password: '', confirm: '' };

// Mínimo de 6 caracteres, escolhido pelo projeto (o NIST SP 800-63B rev. 4
// recomenda 15 quando a senha é o único fator). Sem regra de composição
// (maiúscula, símbolo...). O teto só evita abuso no hash do servidor.
// O back precisa usar o mesmo mínimo.
export const PASSWORD_MIN = 6;
export const PASSWORD_MAX = 128;

// Valida o formulário conforme o modo. No login a senha não tem regra de
// tamanho: quem decide se está certa é o servidor.
export function authSchema(mode: Signal<AuthMode>) {
  return schema<AuthModel>((p) => {
    required(p.email, { message: 'Informe seu e-mail.' });
    email(p.email, { message: 'Esse e-mail não parece válido.' });
    maxLength(p.email, 254, { message: 'E-mail longo demais.' });

    required(p.password, { message: 'Informe sua senha.' });
    maxLength(p.password, PASSWORD_MAX, {
      message: `Use no máximo ${PASSWORD_MAX} caracteres.`,
    });

    applyWhen(
      p,
      () => mode() === 'register',
      (r) => {
        required(r.name, { message: 'Como podemos te chamar?' });
        maxLength(r.name, 80, { message: 'Nome longo demais.' });

        minLength(r.password, PASSWORD_MIN, {
          message: `Use pelo menos ${PASSWORD_MIN} caracteres. Uma frase funciona bem.`,
        });

        required(r.confirm, { message: 'Repita a senha.' });
        validate(r.confirm, ({ value, valueOf }) =>
          value() && value() !== valueOf(r.password)
            ? { kind: 'mismatch', message: 'As senhas não são iguais.' }
            : null,
        );
      },
    );
  });
}
