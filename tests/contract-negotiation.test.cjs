const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadTs } = require('./helpers/load-ts.cjs');
const { readComponentSource } = require('./helpers/component-source.cjs');

const cn = loadTs('src/app/domain/contract-negotiation.ts');
const app = readComponentSource(path.join(__dirname, '../src/app/app.component.ts'));
const html = fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8');

/** Plays offers until they accept, walk away or the offers run out; returns the replies. */
function negotiate(offers, { demand = 1_200_000, floor = 0.895, preferredYears = 3, patience = 3 } = {}) {
  let state = { concession: 0, patience, finalWarning: false };
  const replies = [];
  for (const offer of offers) {
    const reply = cn.replyToOffer({ offer, demand, floor, preferredYears, ...state });
    replies.push(reply);
    if (reply.tone === 'accepted' || reply.tone === 'walked-away') break;
    state = { concession: reply.concession, patience: reply.patience, finalWarning: !!reply.counter?.final };
  }
  return replies;
}

test('an offer at the asking price is accepted straight away', () => {
  const [reply] = negotiate([{ salary: 1_200_000, years: 3 }]);
  assert.equal(reply.tone, 'accepted');
});

test('a short offer gets a concrete counter-offer, and the counter comes down as talks go on', () => {
  const replies = negotiate([{ salary: 1_000_000, years: 4 }, { salary: 1_100_000, years: 4 }, { salary: 1_150_000, years: 4 }]);
  assert.equal(replies[0].tone, 'gap');
  assert.equal(replies[0].counter.salary, 1_250_000);
  assert.equal(replies[1].counter.salary, 1_200_000, '“I want €1.2m”');
  assert.ok(replies[1].counter.salary < replies[0].counter.salary);
  assert.equal(replies[2].tone, 'accepted');
});

test('an offer above the floor is met partway, never below the offer itself', () => {
  const [reply] = negotiate([{ salary: 1_120_000, years: 3 }]);
  assert.equal(reply.tone, 'close');
  assert.ok(reply.counter.salary > 1_120_000 && reply.counter.salary < 1_200_000, String(reply.counter.salary));
});

test('lowball offers do not move them and they walk away after a second one', () => {
  const replies = negotiate([{ salary: 500_000, years: 3 }, { salary: 600_000, years: 3 }]);
  assert.equal(replies[0].tone, 'lowball');
  assert.equal(replies[0].concession, 0);
  assert.equal(replies[1].tone, 'walked-away');
});

test('a final counter is followed by a walk-out if the next offer is still short', () => {
  const replies = negotiate([{ salary: 1_000_000, years: 3 }, { salary: 1_000_000, years: 3 }, { salary: 1_000_000, years: 3 }], { patience: 2 });
  assert.equal(replies[1].counter.final, true);
  assert.equal(replies[2].tone, 'walked-away');
});

test('a length far from their preference costs more and they push the length back', () => {
  assert.ok(cn.currentAsk(1_200_000, 0.9, 0, 1, 4) > cn.currentAsk(1_200_000, 0.9, 0, 4, 4));
  const [reply] = negotiate([{ salary: 900_000, years: 1 }], { preferredYears: 4 });
  assert.equal(reply.counter.years, 2);
});

test('loyal people have lower floors and more patience; hard bargainers the opposite', () => {
  assert.ok(cn.floorRatio(90, 0) < cn.floorRatio(30, 1));
  assert.ok(cn.startingPatience(90, 8) > cn.startingPatience(20, -8));
  assert.ok(cn.floorRatio(0, 1) <= 0.93 && cn.floorRatio(100, 0) >= 0.8);
});

test('renewal demand rises with leverage and rival interest and falls with loyalty', () => {
  const base = { currentSalary: 5_000_000, ratingSalary: 5_000_000, leverage: 3, demandMultiplier: 1, rivalInterest: 20, loyalty: 50, morale: 60, salaryAdjustment: 0, packageAdjustment: 0 };
  const neutral = cn.driverRenewalDemand(base);
  assert.ok(cn.driverRenewalDemand({ ...base, leverage: 12, rivalInterest: 80 }) > neutral);
  assert.ok(cn.driverRenewalDemand({ ...base, loyalty: 90 }) < neutral);
  assert.ok(cn.staffContractDemand({ salary: 2_000_000, rating: 90, loyalty: 60, renewal: true }) > 2_000_000);
  assert.equal(cn.staffContractDemand({ salary: 2_000_000, rating: 90, loyalty: 60, renewal: false }), 2_000_000);
});

test('salaries round to readable steps', () => {
  assert.equal(cn.roundSalary(1_234_000), 1_250_000);
  assert.equal(cn.roundSalary(4_321_000), 4_300_000);
  assert.equal(cn.roundSalary(12_340_000), 12_300_000);
  assert.equal(cn.roundSalary(16_340_000), 16_250_000);
  assert.equal(cn.roundSalary(612_000), 600_000);
});

test('the contract modal asks for a salary and length instead of percentage packages', () => {
  assert.doesNotMatch(html, /chooseContractPackage|Conservative offer · \+5%/);
  assert.match(html, /SALARY PER YEAR/);
  assert.match(html, /setContractOfferMillions\(\$event\)/);
  assert.match(html, /setContractOfferYears\(\$event\)/);
  assert.match(html, /submitContractOffer\(\)/);
  assert.match(html, /acceptContractCounter\(\)/);
  assert.match(html, /reviseContractOffer\(\)/);
});

test('the driver market uses a typed salary and the same counter-offer rules', () => {
  assert.doesNotMatch(html, /setMarketNegotiationApproach/);
  assert.match(html, /setMarketOfferMillions\(\$event\)/);
  assert.match(html, /reviseMarketOffer\(\)/);
  assert.match(app, /contractNegotiation\.replyToOffer\(\{offer:\{salary:offer,years:this\.marketNegotiationYears\}/);
  assert.match(app, /endMarketTalksByAgent\(target\)/);
});

test('staff renewals and hires open salary talks', () => {
  assert.match(html, /negotiateStaffHire\(candidate\)/);
  assert.match(app, /renewStaffContract\(staff: TeamStaff\)[^\n]*this\.openStaffContractTalk\(staff,false\)/);
  assert.match(app, /this\.hireStaff\(\{ \.\.\.candidate, annualSalary: terms\.salary \}, pricing\.staffFee\(terms\.salary\)\)/);
});

test('walking away blocks new talks until the next round, and the block is saved', () => {
  assert.match(app, /contractTalkCooldowns\[this\.contractTalkKey\(flow\)\] === `\$\{this\.seasonYear\}-\$\{this\.nextRound\}`/);
  const saveLoad = fs.readFileSync(path.join(__dirname, '../src/app/domain/save-load.ts'), 'utf8');
  assert.match(saveLoad, /'marketNegotiationTalk', 'contractTalkCooldowns'/);
});

test('a sponsor counters an ask above its offer and comes up as talks go on', () => {
  const ceiling = cn.sponsorCeilingRatio({ fit: 60, satisfaction: 75, relationship: 60, biddingHeat: 50, relationshipWeight: 1 });
  let state = { concession: 0, patience: 3 };
  const replies = [];
  for (const salary of [5_500_000, 5_200_000, 5_000_000]) {
    const reply = cn.replyToAsk({ ask: { salary, years: 2 }, opening: 4_600_000, ceiling, preferredYears: 2, ...state });
    replies.push(reply);
    if (reply.tone === 'accepted') break;
    state = { concession: reply.concession, patience: reply.patience, finalWarning: !!reply.counter?.final };
  }
  assert.equal(replies[0].tone, 'gap');
  assert.ok(replies[0].counter.salary > 4_600_000 && replies[0].counter.salary < 5_500_000);
  assert.ok(replies[1].counter.salary > replies[0].counter.salary, 'the sponsor comes up');
  assert.equal(replies.at(-1).tone, 'accepted');
});

test('a sponsor accepts an ask at or below its offer and walks away from repeated greedy asks', () => {
  assert.equal(cn.replyToAsk({ ask: { salary: 4_600_000, years: 2 }, opening: 4_600_000, ceiling: 1.15, preferredYears: 2, concession: 0, patience: 3 }).tone, 'accepted');
  const first = cn.replyToAsk({ ask: { salary: 9_000_000, years: 2 }, opening: 4_600_000, ceiling: 1.15, preferredYears: 2, concession: 0, patience: 3 });
  assert.equal(first.tone, 'lowball');
  const second = cn.replyToAsk({ ask: { salary: 9_000_000, years: 2 }, opening: 4_600_000, ceiling: 1.15, preferredYears: 2, concession: first.concession, patience: first.patience });
  assert.equal(second.tone, 'walked-away');
});

test('a better brand fit and relationship raise what a sponsor will pay, within limits', () => {
  const base = { fit: 50, satisfaction: 60, relationship: 60, biddingHeat: 50, relationshipWeight: 1 };
  assert.ok(cn.sponsorCeilingRatio({ ...base, fit: 90, relationship: 90 }) > cn.sponsorCeilingRatio(base));
  assert.ok(cn.sponsorCeilingRatio({ ...base, fit: 0, satisfaction: 0, relationship: 0, biddingHeat: 0 }) >= 1.04);
  assert.ok(cn.sponsorCeilingRatio({ ...base, fit: 100, satisfaction: 100, relationship: 100, biddingHeat: 100 }) <= 1.3);
  assert.ok(cn.currentBid(4_600_000, 1.2, 0, 3, 1) < cn.currentBid(4_600_000, 1.2, 0, 1, 1), 'a length they do not want lowers their offer');
});

test('sponsor talks use the same modal with a guaranteed amount per year', () => {
  assert.doesNotMatch(html, /chooseSponsorPackage|finishSponsorNegotiation/);
  assert.match(html, /GUARANTEED PER RACE/);
  assert.match(html, /races · as offered/);
  assert.match(html, /THEY OFFER/);
  assert.match(html, /toggleSponsorShowcase\(\)/);
  assert.match(app, /this\.openSponsorTalk\(current,false\)/);
  assert.match(app, /this\.openSponsorTalk\(deal,true\)/);
  assert.match(app, /contractNegotiation\.replyToAsk\(/);
  assert.match(app, /label: 'Custom financial proposal'/);
});

test('sponsor deals keep the number of races the sponsor offered', () => {
  assert.match(app, /current\.termRaces=current\.termRaces>0\?current\.termRaces:/);
  assert.match(app, /demand: deal\.basePayment,/);
  assert.match(app, /const perRace = Math\.round\(terms\.salary\);/);
  assert.match(app, /maxYears: 1,\n\s*openingYears: 1,/);
});
