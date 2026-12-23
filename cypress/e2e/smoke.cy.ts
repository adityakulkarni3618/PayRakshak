describe('PayRakshak smoke tests', () => {
  it('loads the UPIResolve AI 2.0 Copilot workspace', () => {
    cy.visit('/')
    cy.contains('PayRakshak').should('be.visible')
    cy.contains('AI Copilot').should('be.visible')
    cy.contains('User Profile').should('be.visible')
  })

  it('navigates to public case tracker and looks up demo case', () => {
    cy.visit('/track')
    cy.get('[id="track-case-input"]').should('exist').type('UPIR-DEMO-5000')
    cy.contains('button', 'Track').click()
    cy.contains('UPIR-DEMO-5000').should('be.visible')
  })

  it('login page renders and shows form', () => {
    cy.visit('/login')
    cy.get('[id="e"]').should('exist')
    cy.get('[id="p"]').should('exist')
    cy.get('button[type="submit"]').should('exist')
  })

  it('register page renders and shows form', () => {
    cy.visit('/register')
    cy.get('[id="n"]').should('exist')
    cy.get('[id="e"]').should('exist')
    cy.get('[id="p"]').should('exist')
  })

  it('language toggle is visible on home page', () => {
    cy.visit('/')
    cy.get('[id="lang-toggle"]').should('exist')
  })
})
