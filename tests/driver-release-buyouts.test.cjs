const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const component = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const models = fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8');
const html = appTemplate();

test('missed contractual targets create a release request instead of silently expiring the driver', () => {
  assert.match(component, /kind:'driver-release-request'/);
  assert.match(component, /contract\.exitClauseTriggeredYear=this\.seasonYear/);
  assert.match(component, /No transfer or payment has happened yet/);
  assert.doesNotMatch(component.match(/reviewManagedContractPerformance\(\):void \{[\s\S]*?\n  resolveExpiredManagedContracts/)?.[0] || '', /contract\.racesRemaining=0/);
});

test('release buyout is quoted from the active contract salary and charged only on approval', () => {
  assert.match(component, /Math\.round\(contract\.annualSalary\*0\.75\/50_000\)\*50_000/);
  assert.match(component, /if\(this\.careerBudget<buyout\)/);
  assert.match(component, /recordFinance\(`Contractual driver release · \$\{name\}`,buyout,'expense'\)/);
});

test('rejecting a release request damages relations without ending the contract', () => {
  assert.match(component, /relation\.loyalty=Math\.max\(0,relation\.loyalty-12\)/);
  assert.match(component, /relation\.motivation=Math\.max\(0,relation\.motivation-8\)/);
  assert.match(component, /rivalInterest=Math\.min\(100,this\.driverAgentProfile\(name\)\.rivalInterest\+18\)/);
});

test('retention talks reuse the existing contract negotiation flow', () => {
  assert.match(component, /beginDriverContractNegotiation\(driver,true\)/);
  assert.match(html, /resolveDriverReleaseRequest\(mail\.id,'retain'\)/);
});

test('release request is actionable in the inbox and survives save loading', () => {
  assert.match(models, /'driver-release-request'/);
  assert.match(component, /'driver-release-request','required-briefing'/);
  assert.match(component, /releaseBuyout:Number\.isFinite\(mail\.action\.releaseBuyout\)/);
  assert.match(html, /resolveDriverReleaseRequest\(mail\.id,'approve'\)" \[disabled\]="careerBudget < \(mail\.action\.releaseBuyout \|\| 0\)">Let them go/);
  assert.match(html, /resolveDriverReleaseRequest\(mail\.id,'reject'\)">Say no/);
});
