# language: es
# CP-003 · Protección de rutas
Característica: Acceso a áreas protegidas
  Como visitante sin sesión
  No debo acceder a las áreas del personal médico

  Esquema del escenario: Un visitante no puede acceder a <ruta>
    Dado que no tengo una sesión iniciada
    Cuando intento abrir la ruta protegida "<ruta>"
    Entonces vuelvo a la pantalla de inicio de sesión

    Ejemplos:
      | ruta                   |
      | /admin                 |
      | /admin/citas           |
      | /admin/doctores        |
      | /admin/pacientes       |
      | /admin/usuarios        |
      | /admin/especialidades  |
      | /admin/estadisticas    |
      | /admin/reportes        |
      | /admin/auditoria       |
      | /admin/notificaciones  |
      | /admin/perfil          |
      | /doctor                |
      | /doctor/citas          |
      | /doctor/horarios       |
      | /doctor/pacientes      |
      | /doctor/historial      |
      | /doctor/agenda         |
      | /doctor/notificaciones |
      | /doctor/perfil         |
