import { Given, When, Then } from '@badeball/cypress-cucumber-preprocessor';

Given('que no tengo una sesión iniciada', () => {
  cy.clearLocalStorage();
});

When('intento abrir la ruta protegida {string}', (ruta: string) => {
  cy.visit(ruta);
});

Then('vuelvo a la pantalla de inicio de sesión', () => {
  cy.location('pathname', { timeout: 15000 }).should('eq', '/login');
  cy.contains('Bienvenido').should('be.visible');
});
