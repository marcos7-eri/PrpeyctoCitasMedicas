import { BadRequestException } from '@nestjs/common';
import { HorariosService } from './horarios.service';
import { SupabaseService } from '../supabase/supabase.service';

function query(result: { data: any; error: any }) {
  const q: any = {
    select: jest.fn(() => q), order: jest.fn(() => q), eq: jest.fn(() => q),
    insert: jest.fn(() => q), update: jest.fn(() => q), delete: jest.fn(() => q),
    single: jest.fn().mockResolvedValue(result),
    then: (resolve: (value: any) => void) => Promise.resolve(result).then(resolve),
  };
  return q;
}

describe('HorariosService', () => {
  const client = { from: jest.fn() };
  const service = new HorariosService({ client } as unknown as SupabaseService);
  beforeEach(() => jest.clearAllMocks());

  it.each(['doctor_id', 'dia_semana', 'hora_inicio', 'hora_fin'])(
    'rechaza creación sin %s', async (field) => {
      const body: Record<string, any> = { doctor_id: 'd1', dia_semana: 1, hora_inicio: '09:00', hora_fin: '10:00' };
      delete body[field];
      await expect(service.create(body)).rejects.toThrow(BadRequestException);
      expect(client.from).not.toHaveBeenCalled();
    },
  );

  it('crea un horario activo de 30 minutos por defecto', async () => {
    const db = query({ data: { id: 'h1' }, error: null });
    client.from.mockReturnValue(db);
    await expect(service.create({ doctor_id: 'd1', dia_semana: 0, hora_inicio: '09:00', hora_fin: '10:00' }))
      .resolves.toEqual({ id: 'h1' });
    expect(db.insert).toHaveBeenCalledWith(expect.objectContaining({ dia_semana: 0, duracion_cita: 30, activo: true }));
  });

  it('filtra horarios activos por doctor', async () => {
    const db = query({ data: [{ id: 'h1' }], error: null });
    client.from.mockReturnValue(db);
    await expect(service.findAll('d1', undefined, 'true')).resolves.toEqual([{ id: 'h1' }]);
    expect(db.eq).toHaveBeenCalledWith('doctor_id', 'd1');
    expect(db.eq).toHaveBeenCalledWith('activo', true);
  });

  it('propaga error de base de datos al crear', async () => {
    client.from.mockReturnValue(query({ data: null, error: { message: 'fallo de BD' } }));
    await expect(service.create({ doctor_id: 'd1', dia_semana: 1, hora_inicio: '09:00', hora_fin: '10:00' }))
      .rejects.toThrow(BadRequestException);
  });
});
