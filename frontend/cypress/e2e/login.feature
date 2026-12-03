# language: es
# CP-001 y CP-002 · Funcionales y BDD
Característica: Acceso al portal de citas médicas
  Como usuario del portal
  Quiero identificarme con mis credenciales
  Para acceder al área que corresponde a mi rol

  Escenario: CP-001 El formulario exige correo y contraseña
    Dado que estoy en la pantalla de inicio de sesión
    Cuando intento ingresar sin escribir credenciales
    Entonces el navegador impide enviar el formulario

  Escenario: CP-002 Un usuario con credenciales incorrectas no accede
    Dado que estoy en la pantalla de inicio de sesión
    Cuando escribo credenciales incorrectas y envío el formulario
    Entonces veo un mensaje de error y permanezco en el inicio de sesión

  Escenario: CP-017 El correo debe tener formato válido
    Dado que estoy en la pantalla de inicio de sesión
    Cuando escribo un correo sin formato válido y una contraseña
    Entonces el navegador impide enviar un correo inválido

  Escenario: CP-018 El usuario puede mostrar y ocultar su contraseña
    Dado que estoy en la pantalla de inicio de sesión
    Cuando uso el control de visibilidad de contraseña
    Entonces el campo cambia entre contraseña y texto
