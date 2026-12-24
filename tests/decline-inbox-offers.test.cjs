const test = require('node:test');
const assert = require('node:assert/strict');
const { appTemplate } = require('./helpers/app-template.cjs');
const { newCareer, saveForReal, reopen } = require('./helpers/real-game.cjs');

/** A career with one open proposal in the inbox. */
function withProposal() {
  const game = newCareer('Williams', 11);
  const offer = game.sponsorOffers[0];
  game.careerMail = [];
  game.addCareerActionMail(`sponsor-offer-${offer.id}`, 'Commercial director', `${offer.name} partnership proposal`, 'Body', { kind: 'sponsor-sign', targetId: offer.id, label: 'Sign partnership' });
  return { game, offer, mail: game.careerMail[0] };
}
/** The same for a running deal that is about to end. */
function withRenewal() {
  const { game, offer } = withProposal();
  const deal = { ...offer, id: 'running', name: 'Running deal', remainingRaces: 2 };
  game.sponsorContracts = [deal]; game.careerMail = [];
  game.addCareerActionMail('sponsor-renewal-x', 'Commercial director', 'Running deal: renewal proposal', 'Body', { kind: 'sponsor-renewal', targetId: deal.id, label: 'Renew' });
  return { game, deal, mail: game.careerMail[0] };
}

test('a sponsor proposal can be declined, without a deal or a cost', () => {
  const { game, offer, mail } = withProposal();
  const budget = game.careerBudget, deals = game.sponsorContracts.length;
  assert.equal(game.canDeclineCareerMail(mail), true);
  game.declineCareerMail(mail.id);
  assert.equal(mail.action.resolved, true);
  assert.equal(mail.action.result, `You turned down ${offer.name}.`);
  assert.ok(!game.sponsorOffers.some(item => item.id === offer.id));
  assert.equal(game.sponsorContracts.length, deals);
  assert.equal(game.careerBudget, budget);
});

test('a renewal can be declined and the running deal stays', () => {
  const { game, deal, mail } = withRenewal();
  game.declineCareerMail(mail.id);
  assert.equal(mail.action.result, 'You will not renew with Running deal. The current deal runs out as planned.');
  assert.deepEqual(game.sponsorContracts, [deal]);
  assert.equal(deal.remainingRaces, 2);
});

test('a declined proposal is not sent again', () => {
  const first = withProposal();
  first.game.declineCareerMail(first.mail.id);
  first.game.generateManagementInboxEvents();
  assert.equal(first.game.careerMail.filter(mail => mail.action?.targetId === first.offer.id).length, 1);
  const { game, deal } = withRenewal();
  game.careerMail = [];
  game.generateManagementInboxEvents();
  const asked = game.careerMail.find(mail => mail.action?.kind === 'sponsor-renewal');
  game.declineCareerMail(asked.id);
  game.generateManagementInboxEvents();
  assert.equal(game.careerMail.filter(mail => mail.action?.kind === 'sponsor-renewal' && mail.action.targetId === deal.id).length, 1);
});

test('other offers with one button can be declined too', () => {
  for (const kind of ['academy-scout', 'academy-recruit', 'academy-development', 'scout-driver', 'paddock-action', 'rival-engineering-response']) {
    const { game, mail } = withProposal(), budget = game.careerBudget;
    mail.action.kind = kind;
    game.declineCareerMail(mail.id);
    assert.equal(mail.action.result, 'You turned this down.', kind);
    assert.equal(game.careerBudget, budget);
  }
});

test('after a no to a development camp, no camp is offered again that season', () => {
  const game = newCareer('Williams', 11);
  game.academyRoster = [{ ...game.academyProspects[0], id: 'junior', name: 'Junior', rating: 50, potential: 80, trainingFocus: 'pace' }];
  const camps = () => game.careerMail.filter(mail => mail.action?.kind === 'academy-development');
  game.careerMail = []; game.generateManagementInboxEvents();
  assert.equal(camps().length, 1);
  game.declineCareerMail(camps()[0].id);
  Object.defineProperty(game, 'nextRound', { value: 5 });
  game.generateManagementInboxEvents();
  assert.equal(camps().length, 1);
  game.seasonYear++;
  game.generateManagementInboxEvents();
  assert.equal(camps().length, 2);
});

test('requests from people need a real answer, and a closed mail stays closed', () => {
  const { game, mail } = withProposal();
  mail.action.kind = 'driver-demand';
  assert.equal(game.canDeclineCareerMail(mail), false);
  game.declineCareerMail(mail.id);
  assert.equal(mail.action.resolved, false);
  Object.assign(mail.action, { kind: 'sponsor-sign', resolved: true, result: 'Signed' });
  assert.equal(game.canDeclineCareerMail(mail), false);
  game.declineCareerMail(mail.id);
  assert.equal(mail.action.result, 'Signed');
});

test('the inbox shows Decline next to the action', () => {
  assert.match(appTemplate(), /executeCareerMailAction\(mail\.id\)">\{\{ mail\.action\.label \}\}<\/button><button type="button" class="ui-btn" \*ngIf="canDeclineCareerMail\(mail\)" \(click\)="declineCareerMail\(mail\.id\)">Decline<\/button>/);
});

test('every answered mail shows what came of it', () => {
  const html = appTemplate();
  assert.match(html, /<p class="ui-soft inbox-result" \*ngIf="mail\.action\?\.resolved">\{\{ mail\.action\?\.result \|\| 'Handled' \}\}<\/p>/);
});

test('a no to a development camp still counts after a reload', () => {
  const { game, mail } = withProposal();
  mail.action.kind = 'academy-development';
  game.declineCareerMail(mail.id);
  saveForReal(game);
  assert.equal(reopen(game).careerMail.find(item => item.id === mail.id).action.declined, true);
});

test('a declined renewal is not proposed again in the new year, but a later deal can be', () => {
  const { game, deal } = withRenewal();
  Object.assign(deal, { startedYear: game.seasonYear, startedRound: 1 });
  const proposals = () => game.careerMail.filter(mail => mail.action?.kind === 'sponsor-renewal').length;
  game.declineCareerMail(game.careerMail[0].id);
  game.seasonYear++;
  game.generateManagementInboxEvents();
  assert.equal(proposals(), 1);
  Object.assign(deal, { startedYear: game.seasonYear, startedRound: 2 });
  game.generateManagementInboxEvents();
  assert.equal(proposals(), 2);
});
