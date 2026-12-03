import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppController } from '../src/app.controller';
import { CitasController } from '../src/citas/citas.controller';
import { CitasService } from '../src/citas/citas.service';
import { SupabaseService } from '../src/supabase/supabase.service';
import { NotificacionesService } from '../src/notificaciones/notificaciones.service';
import { AuditoriaService } from '../src/auditoria/auditoria.service';
import { EventBusService } from '../src/events/event-bus.service';

// Integra rutas HTTP, controller, servicio, auditoría y eventos. Solo Supabase
// se sustituye por un doble para que CI no escriba datos médicos reales.
function query(result: { data: any; error: any }) {
  const q: any = {};
  for (const method of ['select', 'insert', 'update', 'delete', 'eq', 'in', 'neq', 'limit', 'order']) {
    q[method] = jest.fn(() => q);
  }
  q.single = jest.fn().mockResolvedValue(result);
  q.then = (resolve: (value: any) => void) => Promise.resolve(result).then(resolve);
  return q;
}

const valid = {
  doctor_id: 'd1', paciente_id: 'p1', fecha: '2026-12-15', hora_inicio: '10:00',
};
const cita = {
  id: 'c1', doctor_id: 'd1', estado: 'pendiente', fecha: '2026-12-15',
  hora_inicio: '10:00:00', pacientes: { perfil_id: 'u1' },
  doctores: { perfil_id: 'u2', perfiles: { nombre_completo: 'Dra. QA' } },
};

describe('Integración HTTP de citas', () => {
  let app: INestApplication;
  const client = { from: jest.fn() };
  const notifications = { create: jest.fn().mockResolvedValue({}) };
  const audit = { create: jest.fn().mockResolvedValue({}) };
  const events = { emit: jest.fn() };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AppController, CitasController],
      providers: [
        CitasService,
        { provide: SupabaseService, useValue: { client } },
        { provide: NotificacionesService, useValue: notifications },
        { provide: AuditoriaService, useValue: audit },
        { provide: EventBusService, useValue: events },
      ],
    }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });
  beforeEach(() => {
    client.from.mockReset();
    notifications.create.mockClear();
    audit.create.mockClear();
    events.emit.mockClear();
  });
  afterAll(async () => app.close());

  it('expone el estado de salud', async () => {
    const response = await request(app.getHttpServer()).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
  });

  it('lista citas vacías', async () => {
    client.from.mockReturnValue(query({ data: [], error: null }));
    const response = await request(app.getHttpServer()).get('/api/citas');
    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it('filtra citas por doctor y paciente', async () => {
    const db = query({ data: [cita], error: null });
    client.from.mockReturnValue(db);
    const response = await request(app.getHttpServer()).get('/api/citas?doctor_id=d1&paciente_id=p1');
    expect(response.status).toBe(200);
    expect(db.eq).toHaveBeenCalledWith('doctor_id', 'd1');
    expect(db.eq).toHaveBeenCalledWith('paciente_id', 'p1');
  });

  it('informa un error al listar citas', async () => {
    client.from.mockReturnValue(query({ data: null, error: { message: 'consulta fallida' } }));
    const response = await request(app.getHttpServer()).get('/api/citas');
    expect(response.status).toBe(400);
  });

  it('rechaza una reserva incompleta antes de consultar la base', async () => {
    const response = await request(app.getHttpServer()).post('/api/citas').send({ doctor_id: 'd1' });
    expect(response.status).toBe(400);
    expect(client.from).not.toHaveBeenCalled();
  });

  it('rechaza una fecha inexistente', async () => {
    const response = await request(app.getHttpServer()).post('/api/citas').send({ ...valid, fecha: '2026-02-30' });
    expect(response.status).toBe(400);
    expect(client.from).not.toHaveBeenCalled();
  });

  it('rechaza una hora fuera de rango', async () => {
    const response = await request(app.getHttpServer()).post('/api/citas').send({ ...valid, hora_inicio: '25:00' });
    expect(response.status).toBe(400);
    expect(client.from).not.toHaveBeenCalled();
  });

  it('rechaza hora de fin anterior al inicio', async () => {
    const response = await request(app.getHttpServer()).post('/api/citas').send({ ...valid, hora_fin: '09:00' });
    expect(response.status).toBe(400);
    expect(client.from).not.toHaveBeenCalled();
  });

  it('impide reservar un horario ocupado', async () => {
    client.from.mockReturnValue(query({ data: [{ id: 'otra' }], error: null }));
    const response = await request(app.getHttpServer()).post('/api/citas').send(valid);
    expect(response.status).toBe(400);
    expect(response.body.message).toContain('ocupado');
  });

  it('informa el fallo de la consulta de disponibilidad', async () => {
    client.from.mockReturnValue(query({ data: null, error: { message: 'sin conexión' } }));
    const response = await request(app.getHttpServer()).post('/api/citas').send(valid);
    expect(response.status).toBe(400);
    expect(response.body.message).toContain('disponibilidad');
  });

  it('crea una reserva y emite evento y auditoría', async () => {
    const insert = query({ data: cita, error: null });
    client.from.mockReturnValueOnce(query({ data: [], error: null })).mockReturnValueOnce(insert);
    const response = await request(app.getHttpServer()).post('/api/citas').send(valid);
    expect(response.status).toBe(201);
    expect(response.body.id).toBe('c1');
    expect(insert.insert).toHaveBeenCalledWith(expect.objectContaining({ estado: 'pendiente' }));
    expect(audit.create).toHaveBeenCalledWith(expect.objectContaining({ registro_id: 'c1' }));
    expect(events.emit).toHaveBeenCalledTimes(1);
  });

  it('informa un fallo al insertar la reserva', async () => {
    client.from.mockReturnValueOnce(query({ data: [], error: null }))
      .mockReturnValueOnce(query({ data: null, error: { message: 'fallo' } }));
    const response = await request(app.getHttpServer()).post('/api/citas').send(valid);
    expect(response.status).toBe(400);
    expect(events.emit).not.toHaveBeenCalled();
  });

  it('actualiza campos permitidos y audita', async () => {
    const db = query({ data: { id: 'c1', motivo: 'control' }, error: null });
    client.from.mockReturnValue(db);
    const response = await request(app.getHttpServer()).put('/api/citas/c1').send({ motivo: 'control' });
    expect(response.status).toBe(200);
    expect(db.update).toHaveBeenCalledWith({ motivo: 'control' });
    expect(audit.create).toHaveBeenCalled();
  });

  it('rechaza la confirmación de una cita inexistente', async () => {
    client.from.mockReturnValue(query({ data: null, error: null }));
    const response = await request(app.getHttpServer()).patch('/api/citas/c1/confirmar');
    expect(response.status).toBe(400);
  });

  it('rechaza confirmar una cita cancelada', async () => {
    client.from.mockReturnValue(query({ data: { ...cita, estado: 'cancelada' }, error: null }));
    const response = await request(app.getHttpServer()).patch('/api/citas/c1/confirmar');
    expect(response.status).toBe(400);
    expect(notifications.create).not.toHaveBeenCalled();
  });

  it('confirma una cita y notifica al paciente', async () => {
    const update = query({ data: { ...cita, estado: 'confirmada' }, error: null });
    client.from.mockReturnValueOnce(query({ data: cita, error: null })).mockReturnValueOnce(update);
    const response = await request(app.getHttpServer()).patch('/api/citas/c1/confirmar');
    expect(response.status).toBe(200);
    expect(update.update).toHaveBeenCalledWith({ estado: 'confirmada' });
    expect(notifications.create).toHaveBeenCalledWith(expect.objectContaining({ usuario_id: 'u1' }));
    expect(events.emit).toHaveBeenCalledTimes(1);
  });
});
