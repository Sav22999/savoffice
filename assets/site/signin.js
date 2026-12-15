/*
 * SavOffice — signin.php: the question SavAccount left open (a new account, or an account to join), asked by
 * ../identity/identity.js to the API of SavSchedules (the accounts of the whole suite), then back to its auth.handoff,
 * which opens SavOffice on the computer.
 */
window.Identity?.setup({
  name: 'SavOffice', lang: () => document.documentElement.lang, accent: '#6a3fe0', accept: 'acceptTerms', acceptUrl: () => '../savschedules/terms.html',
  api: '../savschedules/api/index.php', next: '../savschedules/api/?r=auth.handoff', body: () => ({ lang: document.documentElement.lang }),
});
