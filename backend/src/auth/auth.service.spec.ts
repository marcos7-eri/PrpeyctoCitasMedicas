import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { SupabaseService } from '../supabase/supabase.service';

describe('AuthService', () => {
  const signInWithPassword = jest.fn();
  const signOut = jest.fn();
  const single = jest.fn();
  const eq = jest.fn(() => ({ single }));
  const select = jest.fn(() => ({ eq }));
  const from = jest.fn(() => ({ select }));
  const client = { auth: { signInWithPassword, signOut }, from };
  const service = new AuthService({ client } as unknown as SupabaseService);
  beforeEach(() => jest.clearAllMocks());

  it('devuelve sesión y perfil con credenciales válidas', async () => {
    signInWithPassword.mockResolvedValue({ data: { user: { id: 'u1' }, session: { access_token: 'token' } }, error: null });
    single.mockResolvedValue({ data: { id: 'u1', rol: 'doctor' }, error: null });
    const result = await service.login('doctor@example.test', 'clave');
    expect(result.perfil).toEqual({ id: 'u1', rol: 'doctor' });
    expect(signInWithPassword).toHaveBeenCalledWith({ email: 'doctor@example.test', password: 'clave' });
    expect(eq).toHaveBeenCalledWith('id', 'u1');
  });

  it('rechaza credenciales inválidas sin consultar perfiles', async () => {
    signInWithPassword.mockResolvedValue({ data: null, error: { message: 'credenciales inválidas' } });
    await expect(service.login('bad@example.test', 'error')).rejects.toThrow(UnauthorizedException);
    expect(from).not.toHaveBeenCalled();
  });

  it('devuelve perfil nulo si falla la consulta posterior al login', async () => {
    signInWithPassword.mockResolvedValue({ data: { user: { id: 'u1' }, session: {} }, error: null });
    single.mockResolvedValue({ data: null, error: { message: 'sin perfil' } });
    await expect(service.login('doctor@example.test', 'clave')).resolves.toMatchObject({ perfil: null });
  });

  it('cierra sesión cuando Supabase responde correctamente', async () => {
    signOut.mockResolvedValue({ error: null });
    await expect(service.logout()).resolves.toEqual({ success: true });
  });

  it('informa error al intentar cerrar sesión', async () => {
    signOut.mockResolvedValue({ error: { message: 'fallo' } });
    await expect(service.logout()).rejects.toThrow(BadRequestException);
  });
});
