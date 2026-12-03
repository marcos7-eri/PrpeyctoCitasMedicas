import { Given, When, Then } from '@badeball/cypress-cucumber-preprocessor';

Given('que estoy en la pantalla de inicio de sesión', () => {
  cy.visit('/login');
  cy.contains('Bienvenido').should('be.visible');
});

When('intento ingresar sin escribir credenciales', () => {
  cy.get('button[type="submit"]').click();
});

Then('el navegador impide enviar el formulario', () => {
  cy.get('input[type="email"]').then(($input) => {
    expect(($input[0] as HTMLInputElement).validity.valueMissing).to.equal(true);
  });
  cy.location('pathname').should('eq', '/login');
});

When('escribo credenciales incorrectas y envío el formulario', () => {
  cy.intercept('POST', '**/auth/v1/token*', {
    statusCode: 400,
    body: { error: 'invalid_grant', error_description: 'Credenciales incorrectas' },
  });
  cy.get('input[type="email"]').type('usuario-inexistente@example.test');
  cy.get('input[type="password"]').type('clave-incorrecta');
  cy.get('button[type="submit"]').click();
});

Then('veo un mensaje de error y permanezco en el inicio de sesión', () => {
  cy.contains(/credenciales|invalid|error|incorrect/i, { timeout: 20000 }).should('be.visible');
  cy.location('pathname').should('eq', '/login');
});

When('escribo un correo sin formato válido y una contraseña', () => {
  cy.get('input[type="email"]').type('correo-invalido');
  cy.get('input[type="password"]').type('clave-de-prueba');
  cy.get('button[type="submit"]').click();
});

Then('el navegador impide enviar un correo inválido', () => {
  cy.get('input[type="email"]').then(($input) => {
    expect(($input[0] as HTMLInputElement).validity.typeMismatch).to.equal(true);
  });
  cy.location('pathname').should('eq', '/login');
});

When('uso el control de visibilidad de contraseña', () => {
  cy.get('input[type="password"]').parent().find('button[type="button"]').click();
  cy.get('input[placeholder="Contraseña"]').should('have.attr', 'type', 'text');
});

Then('el campo cambia entre contraseña y texto', () => {
  cy.get('input[placeholder="Contraseña"]').parent().find('button[type="button"]').click();
  cy.get('input[placeholder="Contraseña"]').should('have.attr', 'type', 'password');
});
