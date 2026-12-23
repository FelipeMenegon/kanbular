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
import { t } from '../../shared/i18n/translate';

export type AuthMode = 'login' | 'register';

export interface AuthModel {
  name: string;
  email: string;
  password: string;
  confirm: string;
}

export const EMPTY_AUTH: AuthModel = { name: '', email: '', password: '', confirm: '' };

// Mínimo de 8 caracteres, o menor que o NIST SP 800-63B aceita (a rev. 4
// recomenda 15 quando a senha é o único fator). O teto só evita abuso no
// hash do servidor. O back precisa usar as mesmas regras.
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

// No cadastro a senha também precisa de um número e de um caractere especial.
// Especial = tudo que não é letra, número nem espaço (igual ao back).
export const HAS_DIGIT = /\p{Nd}/u;
export const HAS_SPECIAL = /[^\p{L}\p{Nd}\s]/u;

// Valida o formulário conforme o modo. No login a senha não tem regra de
// tamanho: quem decide se está certa é o servidor.
export function authSchema(mode: Signal<AuthMode>) {
  return schema<AuthModel>((p) => {
    required(p.email, { message: t('Informe seu e-mail.') });
    email(p.email, { message: t('Esse e-mail não parece válido.') });
    maxLength(p.email, 254, { message: t('E-mail longo demais.') });

    required(p.password, { message: t('Informe sua senha.') });
    maxLength(p.password, PASSWORD_MAX, {
      message: t('Use no máximo {max} caracteres.', { max: PASSWORD_MAX }),
    });

    applyWhen(
      p,
      () => mode() === 'register',
      (r) => {
        required(r.name, { message: t('Como podemos te chamar?') });
        maxLength(r.name, 80, { message: t('Nome longo demais.') });

        minLength(r.password, PASSWORD_MIN, {
          message: t('Use pelo menos {min} caracteres.', { min: PASSWORD_MIN }),
        });
        validate(r.password, ({ value }) =>
          value() && !HAS_DIGIT.test(value())
            ? { kind: 'digit', message: t('Inclua pelo menos um número.') }
            : null,
        );
        validate(r.password, ({ value }) =>
          value() && !HAS_SPECIAL.test(value())
            ? { kind: 'special', message: t('Inclua pelo menos um caractere especial, como ! @ # ou .') }
            : null,
        );

        required(r.confirm, { message: t('Repita a senha.') });
        validate(r.confirm, ({ value, valueOf }) =>
          value() && value() !== valueOf(r.password)
            ? { kind: 'mismatch', message: t('As senhas não são iguais.') }
            : null,
        );
      },
    );
  });
}
