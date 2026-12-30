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

  it('navigates SLA Vault and Scam Shield without horizontal overflow on 360px mobile and 1280px desktop', () => {
    for (const [w, h] of [[360, 800], [1280, 800]]) {
      cy.viewport(w, h)
      cy.visit('/')
      cy.window().then((win) => {
        expect(win.document.documentElement.scrollWidth).to.be.lte(win.innerWidth + 1)
      })
    }
    cy.viewport(1280, 800)
    cy.visit('/')
    cy.contains('SLA Vault & SOP').click()
    cy.contains('Dispute SLA Case Vault').should('be.visible')
    cy.contains('UPI Scam Shield').click()
    cy.contains('UPI VPA & Sponsor Bank Handle Lookup').should('be.visible')
  })
})
