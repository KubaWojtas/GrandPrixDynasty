const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const talks = fs.readFileSync('src/app/features/driver-relations.feature.ts', 'utf8');
const bids = fs.readFileSync('src/app/features/sponsor-relations.feature.ts', 'utf8');

test('agreeing terms with a new sponsor signs the deal straight away', () => {
  assert.match(talks, /const signNow=!flow\.isRenewal&&this\.canSignSponsor\(current\);if\(signNow\)this\.signSponsor\(current\);/);
  assert.match(talks, /signNow\?`\$\{current\.name\}: deal signed\.`/);
});

test('a failed negotiation removes the offer from the market board', () => {
  assert.match(talks, /withdrawSponsorOffer\(this: AppComponent, offer:SponsorDeal, note:string\):void \{this\.sponsorOffers=this\.sponsorOffers\.filter\(item=>item\.id!==offer\.id\);/);
  assert.match(talks, /if\(this\.sponsorBidRejected\)\{if\(!accept\)\{if\(!flow\.isRenewal\)this\.withdrawSponsorOffer\(/);
  assert.match(talks, /counteroffer declined`,note\);if\(!flow\.isRenewal\)this\.withdrawSponsorOffer\(/);
  assert.match(bids, /if you walk away the sponsor withdraws its offer/);
});
