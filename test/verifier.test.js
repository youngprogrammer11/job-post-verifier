const test = require('node:test');
const assert = require('node:assert/strict');
const { checkPost } = require('../lib/verifier');
const { testPosts } = require('../lib/test-posts');

const rules = (flags) => flags.map((f) => f.rule);

test('genuine test post: Apply, no hard or caution rules', () => {
  const r = checkPost(testPosts.genuine);
  assert.equal(r.verdict, 'Apply');
  assert.deepEqual(rules(r.hard), []);
  assert.deepEqual(rules(r.cautions), []);
  assert.equal(r.facts.role, 'Farm Worker');
  assert.match(r.facts.location, /Abbotsford/);
  assert.match(r.facts.salary, /18\.25/);
  assert.match(r.facts.permitStatus, /LMIA requested/i);
  // "We do not charge any fee" must not fire H1, and positives must show.
  assert.ok(rules(r.positives).includes('P1'));
  assert.ok(rules(r.positives).includes('P2'));
});

test('suspicious test post: Apply with caution, C1 to C5, one named question', () => {
  const r = checkPost(testPosts.suspicious);
  assert.equal(r.verdict, 'Apply with caution');
  assert.deepEqual(rules(r.hard), []);
  for (const rule of ['C1', 'C2', 'C3', 'C4', 'C5']) {
    assert.ok(rules(r.cautions).includes(rule), `expected ${rule} to fire`);
  }
  assert.ok(rules(r.missing).includes('M3'));
  assert.ok(rules(r.missing).includes('M5'));
  assert.equal(r.question, 'What is your Job Bank posting number, and is the LMIA approved or requested?');
});

test('clear scam test post: Avoid, H1 H2 H5 H7 and C6', () => {
  const r = checkPost(testPosts.scam);
  assert.equal(r.verdict, 'Avoid');
  for (const rule of ['H1', 'H2', 'H5', 'H7']) {
    assert.ok(rules(r.hard).includes(rule), `expected ${rule} to fire`);
  }
  assert.ok(rules(r.cautions).includes('C6'));
  assert.match(r.nextStep, /Walk away/);
});

test('every flag quote is an exact phrase from the post', () => {
  for (const post of Object.values(testPosts)) {
    const r = checkPost(post);
    const flat = post.replace(/\s+/g, ' ');
    for (const flag of [...r.hard, ...r.cautions, ...r.positives]) {
      assert.ok(flag.quote, `${flag.rule} has no quote`);
      assert.ok(flat.includes(flag.quote.replace(/\.\.\.$/, '')),
        `${flag.rule} quote not found verbatim in post: ${flag.quote}`);
    }
  }
});

test('Estonia salary below EUR 2,092/month fires H6', () => {
  const post = `IT Support Specialist, Tallinn, Estonia. Salary EUR 1,800 per month. ` +
    `Duties: help desk support, 40 hours per week. Closing date: 30 December 2026.`;
  const r = checkPost(post);
  assert.equal(r.verdict, 'Avoid');
  assert.ok(rules(r.hard).includes('H6'));
});

test('Estonia salary band topping out above the floor does not fire H6', () => {
  const post = `Technical Support Engineer in Tallinn, Estonia. Pay EUR 27,000 to 32,900 per year. ` +
    `Duties: customer support. Closing date: 30 December 2026.`;
  const r = checkPost(post);
  // 32,900 / 12 = 2,741.67, above the floor, so H6 must NOT fire here.
  assert.ok(!rules(r.hard).includes('H6'));
});

test('wallet address request fires H3, download to apply fires H4', () => {
  const post = `Game Moderator, remote. Send your ERC20 wallet address for payments. ` +
    `Download our app from this link to apply and install it today.`;
  const r = checkPost(post);
  assert.equal(r.verdict, 'Avoid');
  assert.ok(rules(r.hard).includes('H3'));
  assert.ok(rules(r.hard).includes('H4'));
});

test('small farm hiring through Gmail alone is not flagged C1', () => {
  const post = `Farm Worker, Kelowna, British Columbia, Canada. Wage CAD 18.25 per hour, 40 hours per week. ` +
    `Duties: pick and pack fruit. LMIA status: LMIA approved. Job Bank posting #1234567. ` +
    `Closing date: 21 December 2026. Send your resume to smallfarm@gmail.com. Interviews by phone. ` +
    `Small Farm Ltd, 100 Orchard Road, Kelowna, BC.`;
  const r = checkPost(post);
  assert.ok(!rules(r.cautions).includes('C1'));
  assert.equal(r.verdict, 'Apply');
});

test('genuine but locals-only job is Avoid for a profile needing sponsorship (F1)', () => {
  const post = `Farm Worker, Kelowna, British Columbia, Canada. Wage CAD 18.25 per hour, 40 hours per week. ` +
    `Duties: pick and pack fruit. Canadians and permanent residents only. Job Bank posting #1234567. ` +
    `Closing date: 21 December 2026. Interviews by phone. Small Farm Ltd, 100 Orchard Road, Kelowna, BC.`;
  const r = checkPost(post, 'Based in Nigeria, need LMIA sponsorship, can relocate.');
  assert.equal(r.verdict, 'Avoid');
  assert.ok(rules(r.fit).includes('F1'));
});

test('real Job Bank wording is recognised, not treated as missing', () => {
  // Format taken from a live Job Bank dairy farm posting checked 11 Dec 2026:
  // pay, LMIA, source number and closing date all use Job Bank phrasing.
  const post = [
    'dairy farm worker - Mayfield, PE',
    'Location Mayfield, PE C0A 1N0',
    'Salary 17.60 hourly / 44 hours per week',
    'Terms of employment Term or contract Full time',
    'Source Job Bank #3709056',
    'Labour Market Impact Assessment (LMIA) requested',
    'Responsibilities: Milk cows, Feed and tend animals, Perform general farm duties',
    'Who can apply: other candidates, with or without a valid Canadian work permit',
    'Advertised until 2026-12-21',
  ].join('\n');
  const r = checkPost(post);
  assert.equal(r.verdict, 'Apply');
  assert.match(r.facts.salary, /17\.60 hourly/);
  assert.match(r.facts.permitStatus, /LMIA\) requested/i);
  assert.match(r.facts.postingReference, /3709056/);
  assert.match(r.facts.closingDate, /2026-12-21/);
  assert.deepEqual(rules(r.missing), []);
  for (const rule of ['P1', 'P2', 'P3']) {
    assert.ok(rules(r.positives).includes(rule), `expected ${rule} to fire`);
  }
});

test('extraction never invents: bare post reports Not stated facts as null', () => {
  const r = checkPost('Workers needed. Contact us.');
  assert.equal(r.facts.salary, null);
  assert.equal(r.facts.permitStatus, null);
  assert.equal(r.verdict, 'Apply with caution');
});

test('Creston Job Bank title line: fruit farming labourer role is extracted', () => {
  // Shape of the real Creston posting checked Sat 12 Dec 2026
  // (Source Job Bank #3735121), which returned role null before this fix.
  const post = [
    'fruit farming labourer - Creston, BC',
    'Location Creston, BC',
    'Salary 17.85 hourly / 40 hours per week',
    'Terms of employment Seasonal employment Full time',
    'Source Job Bank #3735121',
    'Labour Market Impact Assessment (LMIA) requested',
    'Responsibilities: Pick row and orchard crops, Sort and pack fruit',
    'Experience: Will train',
    'Who can apply: other candidates, with or without a valid Canadian work permit',
    'Advertised until 2026-12-28',
  ].join('\n');
  const r = checkPost(post);
  assert.equal(r.facts.role, 'fruit farming labourer');
  assert.match(r.facts.location, /Creston/);
  assert.match(r.facts.salary, /17\.85 hourly/);
  assert.equal(r.verdict, 'Apply');
  assert.deepEqual(rules(r.hard), []);
  assert.deepEqual(rules(r.cautions), []);
  assert.deepEqual(rules(r.missing), []);
});

test('Lower Knoxford general farm worker title line is extracted', () => {
  // Shape of the real Lower Knoxford posting checked Sat 12 Dec 2026
  // (Source Job Bank #3722860).
  const post = [
    'general farm worker - Lower Knoxford, NB',
    'Location Lower Knoxford, NB',
    'Salary 16.50 hourly / 44 hours per week',
    'Source Job Bank #3722860',
    'Labour Market Impact Assessment (LMIA) requested',
    'Responsibilities: Feed and tend animals, Perform general farm duties',
    'Who can apply: other candidates, with or without a valid Canadian work permit',
    'Advertised until 2026-12-24',
  ].join('\n');
  const r = checkPost(post);
  assert.equal(r.facts.role, 'general farm worker');
  assert.match(r.facts.location, /Lower Knoxford/);
  assert.equal(r.verdict, 'Apply');
});

test('F2 experience fit fires only when both sides state years', () => {
  const post = `Farm Worker, Kelowna, British Columbia, Canada. Wage CAD 18.25 per hour, 40 hours per week. ` +
    `Duties: pick and pack fruit. Experience: 3 years to less than 5 years. ` +
    `LMIA status: LMIA approved. Job Bank posting #1234567. Closing date: 21 December 2026. ` +
    `Interviews by phone. Small Farm Ltd, 100 Orchard Road, Kelowna, BC.`;
  const gap = checkPost(post, 'Based in Nigeria, need LMIA sponsorship, can relocate, 1 year farm work.');
  assert.ok(rules(gap.fit).includes('F2'));
  assert.equal(gap.verdict, 'Apply with caution');
  const fits = checkPost(post, 'Based in Nigeria, need LMIA sponsorship, can relocate, 4 years farm work.');
  assert.ok(!rules(fits.fit).includes('F2'));
  const unstated = checkPost(post, 'Based in Nigeria, need LMIA sponsorship, can relocate.');
  assert.ok(!rules(unstated.fit).includes('F2'));
});
