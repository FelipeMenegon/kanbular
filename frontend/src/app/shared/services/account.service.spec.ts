import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AccountService } from './account.service';
import { AuthService, ProfileUpdate, SessionUser, accountErrorMessage } from './auth.service';
import { ToastService } from './toast.service';

const PHOTO = 'data:image/webp;base64,UklGRg==';
const ANA: SessionUser = {
  id: 7,
  name: 'Ana Souza',
  displayName: '',
  pronouns: '',
  jobTitle: 'Dev',
  email: 'ana@example.com',
  hasPassword: true,
  avatarColor: 'teal',
  photo: PHOTO,
  newTerms: null,
  confirmEmail: false,
};

describe('AccountService', () => {
  const user = signal<SessionUser | null>(null);
  const updateProfile = vi.fn();

  function create(session: SessionUser) {
    user.set(session);
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { user, updateProfile } }],
    });
    const service = TestBed.inject(AccountService);
    TestBed.tick();
    return service;
  }

  beforeEach(() => {
    localStorage.clear();
    // a API guarda o que recebeu
    updateProfile.mockReset().mockImplementation(async (profile: ProfileUpdate) => {
      const { photo, ...rest } = profile;
      user.update((u) => ({ ...u!, ...rest, photo: photo === undefined ? u!.photo : photo || null }));
    });
  });
  afterEach(() => localStorage.clear());

  it('shows the avatar the API has', () => {
    expect(create(ANA).account()).toMatchObject({ color: 'teal', photo: PHOTO });
    expect(updateProfile).not.toHaveBeenCalled();
  });

  it('sends the photo only when it changed', () => {
    const service = create(ANA);

    service.save({ ...service.account(), color: 'pink' });
    expect(updateProfile.mock.lastCall![0]).toEqual({
      name: 'Ana Souza',
      displayName: '',
      pronouns: '',
      jobTitle: 'Dev',
      avatarColor: 'pink',
    });

    service.save({ ...service.account(), photo: null });
    expect(updateProfile.mock.lastCall![0].photo).toBe('');
  });

  it('says why the API refused and goes back to what was saved', async () => {
    const service = create(ANA);
    const toast = vi.spyOn(TestBed.inject(ToastService), 'error');
    const detail = 'Palavrões não são permitidos no nome.';
    updateProfile.mockRejectedValue(new HttpErrorResponse({ status: 400, error: { detail } }));

    expect(await service.save({ ...service.account(), name: 'Porra' })).toBe(false);

    expect(toast).toHaveBeenCalledWith(detail);
    expect(service.account().name).toBe('Ana Souza');
  });

  it('keeps the reason of any refusal, not only of a 400', () => {
    const error = new HttpErrorResponse({ status: 413, error: { detail: 'O que você enviou é grande demais.' } });
    expect(accountErrorMessage(error)).toBe('O que você enviou é grande demais.');
    expect(accountErrorMessage(new HttpErrorResponse({ status: 403 }))).toBe('Algo deu errado. Tente de novo.');
  });

  it('uploads once the avatar that used to live in the browser', async () => {
    localStorage.setItem('kanbular-account-7', JSON.stringify({ color: 'green', photo: PHOTO }));

    const service = create({ ...ANA, avatarColor: '', photo: null });
    expect(service.account()).toMatchObject({ color: 'green', photo: PHOTO });
    expect(updateProfile.mock.lastCall![0]).toMatchObject({ avatarColor: 'green', photo: PHOTO });

    await vi.waitFor(() => expect(localStorage.getItem('kanbular-account-7')).toBeNull());
    TestBed.tick();
    expect(service.account()).toMatchObject({ color: 'green', photo: PHOTO });
    expect(updateProfile).toHaveBeenCalledOnce();
  });

  it('keeps it in the browser while the API has not saved it', async () => {
    const saved = JSON.stringify({ color: 'green', photo: PHOTO });
    localStorage.setItem('kanbular-account-7', saved);
    updateProfile.mockReset().mockResolvedValue(undefined); // respondeu, mas não guardou

    create({ ...ANA, avatarColor: '', photo: null });
    await new Promise((resolve) => setTimeout(resolve));

    expect(localStorage.getItem('kanbular-account-7')).toBe(saved);
  });
});
