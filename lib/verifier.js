(function () {
// Job Post Verifier rule engine.
// Rules H1-H7, C1-C6, M1-M5, P1-P6 and fit rules F1-F3, from
// Job-Post-Verifier-Scam-Rules.md. Every flag quotes the exact phrase
// from the post that triggered it. Nothing is invented: extraction only
// returns text that is present in the post, or null.

const ESTONIA_PERMIT_FLOOR_EUR_MONTH = 2092;

function sentenceAround(text, index, matchLength) {
  // Return the sentence (or line) containing the match, trimmed.
  let start = index;
  while (start > 0 && !'.!?\n'.includes(text[start - 1])) start--;
  let end = index + matchLength;
  while (end < text.length && !'.!?\n'.includes(text[end])) end++;
  if (end < text.length && text[end] !== '\n') end++; // keep the full stop
  let quote = text.slice(start, end).trim().replace(/\s+/g, ' ');
  if (quote.length > 220) quote = quote.slice(0, 217).trimEnd() + '...';
  return quote;
}

function findAll(text, regex) {
  const out = [];
  const re = new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : regex.flags + 'g');
  let m;
  while ((m = re.exec(text)) !== null) {
    out.push({ match: m[0], index: m.index, groups: m.slice(1) });
    if (m.index === re.lastIndex) re.lastIndex++;
  }
  return out;
}

function firstMatch(text, regex) {
  const all = findAll(text, regex);
  return all.length ? all[0] : null;
}

function flag(rule, title, severity, text, hit, why) {
  return {
    rule,
    title,
    severity,
    quote: hit ? sentenceAround(text, hit.index, hit.match.length) : null,
    why,
  };
}

// A fee mention that is explicitly negated ("we do not charge any fee")
// is a positive sign, not H1.
function isNegatedFee(text, hit) {
  const before = text.slice(Math.max(0, hit.index - 60), hit.index).toLowerCase();
  return /(do not|don't|does not|never|no)\s+(charge|ask|request|require)?\s*(any\s+)?$/.test(before.trimEnd() + ' ') ||
    /(do not charge|never charge|no fee|free of charge)/.test(before);
}

function parseAmount(s) {
  return Number(String(s).replace(/,/g, ''));
}

function extractFacts(text) {
  // Salary, exactly as stated. Job Bank writes pay as
  // "Salary 17.60 hourly / 44 hours per week", ranges appear as
  // "EUR 27,000 to 32,900 per year", and plain posts use "$18.25 per hour".
  const salaryHit = firstMatch(
    text,
    /(?:CAD|USD|EUR|GBP|\$|€|£)\s?[\d,]+(?:\.\d+)?\s*(?:-|to|–)\s*(?:CAD|USD|EUR|GBP|\$|€|£)?\s?[\d,]+(?:\.\d+)?\s*(?:per|\/)\s*(?:hour|hr|month|year|annum|week)/i
  ) || firstMatch(
    text,
    /(?:CAD|USD|EUR|GBP|\$|€|£)\s?[\d,]+(?:\.\d+)?\s*(?:per|\/)\s*(?:hour|hr|month|year|annum|week)/i
  ) || firstMatch(text, /[\d,]+(?:\.\d+)?\s*(?:EUR|euros?)\s*(?:per|\/)\s*(?:month|year|annum)/i)
    || firstMatch(text, /(?:Salary|Wage|Pay)\s*:?\s*(?:CAD|USD|EUR|GBP|\$|€|£)?\s?[\d,]+(?:\.\d+)?\s+hourly(?:\s*\/\s*[\d.]+\s+hours per week)?/i)
    || firstMatch(text, /(?:CAD|USD|\$)\s?[\d,]+(?:\.\d+)?\s+hourly/i);

  // LMIA / permit status, exactly as stated.
  const permitHit =
    firstMatch(text, /(?:Labour Market Impact Assessment\s*)?\(?LMIA\)?\s+(?:requested|approved)/i) ||
    firstMatch(text, /LMIA available/i) ||
    firstMatch(text, /we can sponsor you/i) ||
    firstMatch(text, /sponsorship (?:is )?available/i) ||
    firstMatch(text, /with or without a valid Canadian work permit/i) ||
    firstMatch(text, /(?:canadians?|permanent residents?)(?:\s+and\s+permanent residents?)?\s+only/i) ||
    firstMatch(text, /no (?:visa )?sponsorship/i) ||
    firstMatch(text, /guaranteed visa/i) ||
    firstMatch(text, /work permit (?:support|provided|sponsorship)/i) ||
    firstMatch(text, /visa sponsorship/i);

  // Location: "City, Province/State/Country" patterns present in the text.
  const locationHit =
    firstMatch(
      text,
      /[A-Z][A-Za-z.'-]+(?:\s[A-Z][A-Za-z.'-]+)?,\s*(?:British Columbia|Ontario|Alberta|Manitoba|Saskatchewan|Quebec|Nova Scotia|New Brunswick|Prince Edward Island|Newfoundland(?: and Labrador)?|BC|ON|AB|MB|SK|QC|NS|NB|PE|NL|Estonia|Canada)\b/
    ) || firstMatch(text, /(?:Location|Based in|Work location)\s*:\s*[^\n.]+/i);

  // Role, in order of trust: an explicit label, the Job Bank title line
  // ("fruit farming labourer - Creston, BC"), a known role phrase, then a
  // short phrase ending in a job word. Only text present in the post.
  const labelledRole = firstMatch(text, /(?:Job title|Position|Role|Title)\s*:\s*([^\n.]+)/i);
  const titleLineRole = firstMatch(
    text,
    /^\s*([A-Za-z][A-Za-z /&'-]{2,60}?)\s+-\s+[A-Z][A-Za-z.'-]+(?:\s[A-Z][A-Za-z.'-]+)?,\s*(?:BC|ON|AB|MB|SK|QC|NS|NB|PE|NL|British Columbia|Ontario|Alberta|Manitoba|Saskatchewan|Quebec|Nova Scotia|New Brunswick|Prince Edward Island|Estonia|Canada)\b/m
  );
  const knownRole = firstMatch(
    text,
    /\b(Fruit Farming Labourers?|Fruit Farming Laborers?|General Farm Workers?|Dairy Farm Workers?|Farm Labourers?|Farm Laborers?|Harvest Workers?|Greenhouse Workers?|Poultry Workers?|Livestock Workers?|Farm Workers?|General Labourers?|General Laborers?|Fruit Pickers?|Berry Pickers?|Warehouse Workers?|Production Workers?|Technical Support Engineer|IT Support Specialist|Customer Support(?: Specialist)?|Help Desk (?:Technician|Specialist)|Software Support Engineer|Support Engineer|Data Evaluator|Nurse|Care Workers?|Truck Drivers?|Cook|Cleaner)\b/i
  );
  const genericRole = firstMatch(
    text,
    /\b([A-Z][A-Za-z]+(?:\s[A-Z][A-Za-z]+){0,3}\s(?:Workers?|Labourers?|Laborers?|Pickers?|Engineers?|Specialists?|Technicians?|Drivers?|Operators?|Assistants?|Evaluators?))\b/
  );
  const role = labelledRole ? labelledRole.groups[0].trim()
    : titleLineRole ? titleLineRole.groups[0].trim()
    : knownRole ? knownRole.match
    : genericRole ? genericRole.groups[0].trim()
    : null;

  // Experience requirement, exactly as stated (used by fit rule F2).
  const experienceHit =
    firstMatch(text, /Experience\s*:\s*[^\n.]+/i) ||
    firstMatch(text, /(?:minimum|min\.?|at least)\s+\d+\s*(?:years?|yrs?)(?:\s+of)?\s+(?:relevant\s+)?experience/i) ||
    firstMatch(text, /\d+\s*(?:\+|or more)?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:relevant\s+)?experience\s+(?:is\s+)?(?:required|needed)/i) ||
    firstMatch(text, /no (?:prior )?experience (?:is )?(?:required|needed)/i) ||
    firstMatch(text, /experience is an asset but not required/i);

  const closingHit = firstMatch(text, /Closing date\s*:\s*[^\n.]+/i)
    || firstMatch(text, /Advertised until\s*:?\s*\d{4}-\d{2}-\d{2}/i);
  const postingHit = firstMatch(text, /Job Bank posting\s*#?\s*\d+/i)
    || firstMatch(text, /(?:Source\s+)?Job Bank\s*#\s*\d+/i);

  return {
    role,
    location: locationHit ? locationHit.match.trim() : null,
    salary: salaryHit ? salaryHit.match.trim() : null,
    permitStatus: permitHit ? permitHit.match.trim() : null,
    experienceRequired: experienceHit ? experienceHit.match.trim() : null,
    closingDate: closingHit ? closingHit.match.trim() : null,
    postingReference: postingHit ? postingHit.match.trim() : null,
  };
}

// Years of experience stated in a text, or null when not stated.
// "Experience: 2 years to less than 3 years" reads as 2, the stated floor.
function statedYears(text) {
  const m = String(text || '').match(/(\d+(?:\.\d+)?)\s*(?:\+|or more)?\s*(?:years?|yrs?)\b/i);
  return m ? Number(m[1]) : null;
}

function checkPost(post, profile) {
  const text = String(post || '');
  const profileText = String(profile || '');
  const hard = [];
  const cautions = [];
  const missing = [];
  const positives = [];
  const fit = [];
  const facts = extractFacts(text);

  // ---------- Hard rules ----------
  // H1: any fee charged to the applicant.
  const feeHits = findAll(
    text,
    /(?:processing fee|registration fee|visa fee payable|training fee|application fee|pay a deposit to secure|deposit to secure your slot|pay[^.\n]{0,40}\bfee\b|fee[^.\n]{0,30}\bto secure\b)/i
  ).filter((h) => !isNegatedFee(text, h));
  if (feeHits.length) {
    hard.push(flag('H1', 'Fee charged to the applicant', 'hard', text, feeHits[0],
      'A genuine employer never charges the worker to apply, in any country. In many places, including Canada for LMIA jobs, charging the worker is illegal for the employer side.'));
  }

  // H2: payment to a personal account or personal name.
  const personalHit = firstMatch(
    text,
    /(?:personal account|agent'?s account|send[^.\n]{0,40}personal|mobile money to[^.\n]{0,30}personal)/i
  );
  if (personalHit) {
    hard.push(flag('H2', 'Payment to a personal account', 'hard', text, personalHit,
      'Real employers pay you. Money only flows one way in a genuine application, and it is not from you to a person.'));
  }

  // H3: wallet addresses, crypto payment, connecting a wallet.
  const walletHit = firstMatch(
    text,
    /(?:wallet address|connect your wallet|send your (?:ERC20|ETH|SOL|BTC)[^.\n]{0,30}wallet|ERC20 wallet)/i
  );
  if (walletHit) {
    hard.push(flag('H3', 'Wallet or crypto payment request', 'hard', text, walletHit,
      'No genuine salary is arranged by collecting wallet addresses from applicants.'));
  }

  // H4: download and install software from an unknown link to apply.
  const downloadHit = firstMatch(
    text,
    /(?:download[^.\n]{0,50}(?:app|software|installer|link)[^.\n]{0,40}(?:to apply|and install|to start)|install[^.\n]{0,40}(?:our app|this software|the installer))/i
  );
  if (downloadHit) {
    hard.push(flag('H4', 'Download software to apply', 'hard', text, downloadHit,
      'This matches known infostealer campaigns run through fake job offers.'));
  }

  // H5: guaranteed visa or guaranteed job.
  const guaranteeHit = firstMatch(
    text,
    /(?:\d+\s*%\s*guaranteed visa|guaranteed (?:visa|sponsorship|job)|visa (?:is )?guaranteed|visa assured|no interview needed|job is yours)/i
  );
  if (guaranteeHit) {
    hard.push(flag('H5', 'Guaranteed visa or job promise', 'hard', text, guaranteeHit,
      'No employer can guarantee a government decision. Every country decides its own permits and visas, and every country refuses some applications.'));
  }

  // H6: salary that makes the permit impossible (Estonia floor EUR 2,092/month).
  if (/estonia|tallinn|tartu/i.test(text)) {
    const eurHits = findAll(
      text,
      /(?:EUR|€)\s?([\d,]+(?:\.\d+)?)\s*(?:-|to|–)\s*(?:EUR|€)?\s?([\d,]+(?:\.\d+)?)\s*(?:per|\/)?\s*(month|year|annum)?|(?:EUR|€)\s?([\d,]+(?:\.\d+)?)\s*(?:per|\/)\s*(month|year|annum)|([\d,]+(?:\.\d+)?)\s*(?:EUR|euros?)\s*(?:per|\/)\s*(month|year|annum)/i
    );
    for (const h of eurHits) {
      const top = parseAmount(h.groups[1] || h.groups[3] || h.groups[5] || '0');
      const period = (h.groups[2] || h.groups[4] || h.groups[6] || 'month').toLowerCase();
      const monthly = period === 'month' ? top : top / 12;
      if (top > 0 && monthly < ESTONIA_PERMIT_FLOOR_EUR_MONTH) {
        hard.push(flag('H6', 'Salary below the permit floor', 'hard', text, h,
          `This pay works out below EUR ${ESTONIA_PERMIT_FLOOR_EUR_MONTH.toLocaleString('en-GB')} per month, the Estonian employment permit floor, so it cannot legally carry a permit for a foreign applicant.`));
        break;
      }
    }
  }

  // H7: contact only through an unnamed agent, no employer identity at all.
  const chatHit = firstMatch(text, /(?:WhatsApp|Telegram)/i);
  const hasEmployerIdentity =
    /\b(?:Ltd|Inc|LLC|GmbH|OÜ|AS|Company|Farms|Farm|Group|Holdings)\b/.test(text) ||
    /Job Bank(?: posting)?\s*#?\s*\d+/i.test(text) ||
    /\b\d{1,5}\s+[A-Z][A-Za-z]+\s+(?:Road|Street|Avenue|Drive|Lane)\b/.test(text);
  if (chatHit && !hasEmployerIdentity) {
    hard.push(flag('H7', 'No employer identity, chat contact only', 'hard', text, chatHit,
      'There is no company name, address or official posting to verify, only a chat contact. Real employers, even small ones, can be found somewhere official.'));
  }

  // ---------- Caution rules ----------
  // C1: free email for a large company. A free email alone is not a scam
  // signal for small employers, so this needs a large-company claim too.
  const freeEmailHit = firstMatch(text, /[\w.+-]+@(?:gmail|yahoo|hotmail|outlook)\.com/i);
  const largeClaim = /\b(?:big|large|leading|major|international|global)\b[^.\n]{0,40}\b(?:company|employer|farm)/i.test(text) ||
    /hiring\s+\d{2,}\b/i.test(text);
  if (freeEmailHit && largeClaim) {
    cautions.push(flag('C1', 'Large company hiring through a free email address', 'caution', text, freeEmailHit,
      'A free email alone is not a scam signal for small employers, and many genuine small farms use Gmail. It is a caution here because the employer claims to be large, with no posting on its own careers page.'));
  }

  // C2: LMIA or sponsorship mentioned but vague.
  const vagueSponsorHit = firstMatch(text, /(?:LMIA available|we can sponsor|sponsorship (?:is )?available|visa sponsorship available)/i);
  const clearPermit = /(?:Labour Market Impact Assessment\s*)?\(?LMIA\)?\s+(?:requested|approved)/i.test(text);
  const hasPostingNumber = /Job Bank(?: posting)?\s*#?\s*\d+/i.test(text);
  if (vagueSponsorHit && !clearPermit && !hasPostingNumber) {
    cautions.push(flag('C2', 'Vague sponsorship claim', 'caution', text, vagueSponsorHit,
      'Genuine postings state sponsorship plainly, for example LMIA approved or requested in Canada, with a posting number you can check. Vague sponsorship with nothing checkable is a caution, not proof either way.'));
  }

  // C3: pressure and urgency.
  const pressureHit = firstMatch(
    text,
    /(?:apply within \d+\s*hours|only \d+\s*(?:slots|places|spots) left|only a few (?:places|slots|spots) left|slots are filling fast|pay or lose yours|do not tell anyone)/i
  );
  if (pressureHit) {
    cautions.push(flag('C3', 'Pressure and urgency', 'caution', text, pressureHit,
      'Real postings have closing dates, sometimes weeks away. Manufactured panic is a sales technique, and it often pairs with applicant fees.'));
  }

  // C4: salary far above the normal rate for the job and place.
  const hourlyHit = firstMatch(text, /(?:CAD|USD|\$)\s?([\d,]+(?:\.\d+)?)\s*(?:per|\/)\s*(?:hour|hr)/i);
  const isFarmWork = /farm|berry|harvest|picker|labourer|laborer/i.test(text);
  if (hourlyHit && isFarmWork && parseAmount(hourlyHit.groups[0]) >= 32) {
    cautions.push(flag('C4', 'Salary far above the normal rate', 'caution', text, hourlyHit,
      'This is far above the going farm rate of about CAD 18.25 per hour, with no special reason stated. Bait pricing is how fake posts harvest applicants and fees.'));
  }

  // C5: vague job, rich promises.
  const vagueDutiesHit = firstMatch(text, /Duties\s*:\s*(?:general [^.\n]*|other duties as assigned[^.\n]*)/i);
  const richPromises = findAll(text, /free (?:housing|flight|house|food|accommodation|transport)/i).length;
  if (vagueDutiesHit && richPromises >= 1) {
    cautions.push(flag('C5', 'Vague job, rich promises', 'caution', text, vagueDutiesHit,
      'The duties are one generic line while pay, housing and flights get the detail. Real postings spend their words on duties, hours and requirements.'));
  }

  // C6: sensitive documents demanded too early, through chat.
  const docsHit = firstMatch(
    text,
    /(?:passport scan|bank details|send[^.\n]{0,40}(?:passport|bank details|ID number)[^.\n]{0,30}(?:WhatsApp|Telegram|chat|first))/i
  );
  if (docsHit) {
    cautions.push(flag('C6', 'Sensitive documents requested too early', 'caution', text, docsHit,
      'Genuine processes ask for documents at defined stages, through official channels, after an offer is forming, not through chat before any interview.'));
  }

  // ---------- Missing information ----------
  if (!facts.salary) {
    missing.push({ rule: 'M1', title: 'No salary stated', severity: 'missing', quote: null,
      why: 'The post does not state any pay, so the offer cannot be checked against the going rate or a permit floor.' });
  }
  if (!facts.location) {
    missing.push({ rule: 'M2', title: 'No specific location stated', severity: 'missing', quote: null,
      why: 'The post does not state where the job actually is.' });
  }
  if (!clearPermit && !/canadians? (?:and permanent residents? )?only|no (?:visa )?sponsorship|permanent residents? only|with or without a valid Canadian work permit/i.test(text)) {
    missing.push({ rule: 'M3', title: 'No clear work permit or sponsorship statement', severity: 'missing', quote: null,
      why: 'For a job advertised to people from another country, the post does not clearly state whether work permit or visa sponsorship is available, in progress, or not offered.' });
  }
  if (!/duties|hours per week|contract/i.test(text)) {
    missing.push({ rule: 'M4', title: 'No duties, hours or contract length', severity: 'missing', quote: null,
      why: 'The post does not say what the work is, how many hours, or how long the contract runs.' });
  }
  if (!facts.closingDate && !facts.postingReference) {
    missing.push({ rule: 'M5', title: 'No closing date or posting reference', severity: 'missing', quote: null,
      why: 'There is no closing date and no posting reference or official listing number where one would normally exist.' });
  }

  // ---------- Positive signals ----------
  if (facts.postingReference) {
    positives.push(flag('P1', 'Official board posting with a number', 'positive', text,
      firstMatch(text, /(?:Source\s+)?Job Bank(?: posting)?\s*#?\s*\d+/i),
      'The posting exists on an official board with a reference number that can be checked.'));
  }
  if (clearPermit) {
    positives.push(flag('P2', 'Sponsorship status stated plainly', 'positive', text,
      firstMatch(text, /(?:Labour Market Impact Assessment\s*)?\(?LMIA\)?\s+(?:requested|approved)/i),
      'The sponsorship status is stated plainly, the way genuine postings do it.'));
  }
  if (facts.salary && !hard.length && !cautions.some((c) => c.rule === 'C4')) {
    positives.push(flag('P3', 'Salary stated and in a normal range', 'positive', text,
      firstMatch(text, /(?:CAD|USD|EUR|GBP|\$|€|£)\s?[\d,]+(?:\.\d+)?\s*(?:per|\/)\s*(?:hour|hr|month|year|annum|week)/i)
        || firstMatch(text, /(?:Salary|Wage)\s*:?\s*[\d,]+(?:\.\d+)?\s+hourly(?:\s*\/\s*[\d.]+\s+hours per week)?/i),
      'Pay is stated and consistent with the going rate for the role and place.'));
  }
  const addressHit = firstMatch(text, /\b\d{1,5}\s+[A-Z][A-Za-z]+(?:\s[A-Z][A-Za-z]+)?\s+(?:Road|Street|Avenue|Drive|Lane)\b[^.\n]*/);
  if (addressHit && hasEmployerIdentity) {
    positives.push(flag('P4', 'Full employer identity', 'positive', text, addressHit,
      'Company name and a street address are given, so the employer can be looked up.'));
  }
  if (facts.closingDate && /interview|only shortlisted/i.test(text)) {
    positives.push(flag('P5', 'Realistic hiring language', 'positive', text,
      firstMatch(text, /Closing date\s*:\s*[^\n.]+/i) || firstMatch(text, /Advertised until\s*:?\s*\d{4}-\d{2}-\d{2}/i),
      'A closing date and an interview stage are stated. Genuine employers reject people; they do not promise everyone a job.'));
  }
  if (/interview/i.test(text) && !docsHit) {
    positives.push(flag('P6', 'Documents at the proper stage', 'positive', text,
      firstMatch(text, /[^.\n]*interview[^.\n]*/i),
      'An interview stage is described and no sensitive documents are demanded up front through chat.'));
  }

  // ---------- Fit rules (only with a profile) ----------
  if (profileText.trim()) {
    const needsSponsorship = /need[^.\n]{0,30}(?:sponsorship|lmia|permit|visa)|require[^.\n]{0,30}(?:sponsorship|permit)|in nigeria|relocat/i.test(profileText);
    const localsOnlyHit = firstMatch(text, /(?:canadians?|permanent residents?)(?:\s+and\s+permanent residents?)?\s+only|no (?:visa )?sponsorship/i);
    if (needsSponsorship && localsOnlyHit) {
      fit.push(flag('F1', 'Permit fit: this job rules you out', 'hard', text, localsOnlyHit,
        'The job may be genuine for locals, but it rules out applicants who need sponsorship. A genuine job can still be the wrong job.'));
    }
    // F2: experience fit. Only fires when both sides state a number of
    // years, so nothing is invented on either side.
    const requiredYears = statedYears(facts.experienceRequired);
    const profileYears = statedYears(profileText);
    if (requiredYears !== null && profileYears !== null && profileYears < requiredYears) {
      fit.push(flag('F2', 'Experience fit: a hard gap to name plainly', 'caution', text,
        firstMatch(text, /Experience\s*:\s*[^\n.]+|(?:minimum|min\.?|at least)\s+\d+\s*(?:years?|yrs?)(?:\s+of)?\s+(?:relevant\s+)?experience|\d+\s*(?:\+|or more)?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:relevant\s+)?experience\s+(?:is\s+)?(?:required|needed)/i),
        `The post asks for ${requiredYears} years of experience and your profile states ${profileYears}. That gap is worth naming in your application, or choosing a post that fits, rather than hiding it.`));
    }
    if (/cannot relocate|can'?t relocate|remote only/i.test(profileText) &&
        /on[- ]site|relocat|in canada|in estonia/i.test(text)) {
      fit.push({ rule: 'F3', title: 'Location fit: on-site abroad', severity: 'caution', quote: null,
        why: 'Your profile says you cannot relocate, and this job is on site abroad. That is a hard gap, reported plainly.' });
    }
  }

  // ---------- Verdict ----------
  const hardFit = fit.filter((f) => f.severity === 'hard');
  const keyGaps = missing.filter((m) => ['M1', 'M2', 'M3', 'M4'].includes(m.rule));
  let verdict;
  let nextStep;
  let question = null;

  if (hard.length || hardFit.length) {
    verdict = 'Avoid';
    nextStep = hardFit.length && !hard.length
      ? 'Do not apply to this one. It is closed to applicants who need sponsorship, however genuine it is for locals.'
      : 'Walk away. Do not pay anything and do not send documents.';
  } else if (cautions.length || keyGaps.length || fit.length) {
    verdict = 'Apply with caution';
    if (cautions.some((c) => c.rule === 'C2') || missing.some((m) => m.rule === 'M3')) {
      question = /canada|lmia|job bank/i.test(text)
        ? 'What is your Job Bank posting number, and is the LMIA approved or requested?'
        : 'Where is this job officially listed, and can you share the posting reference and confirm whether visa sponsorship is available?';
    } else if (missing.some((m) => m.rule === 'M1')) {
      question = 'What is the exact salary, and how many hours per week is it based on?';
    } else if (cautions.some((c) => c.rule === 'C1')) {
      question = 'Where is this role posted on your own careers page?';
    } else if (missing.some((m) => m.rule === 'M2')) {
      question = 'What is the exact work location and the employer address?';
    } else {
      question = 'Can you share the official posting link and the employer address?';
    }
    nextStep = `Ask the employer one question first: "${question}" Apply only if the answer checks out.`;
  } else {
    verdict = 'Apply';
    nextStep = 'Apply through the official channel stated in the post. Still never pay a fee at any stage.';
  }

  return { verdict, nextStep, question, facts, hard, cautions, missing, positives, fit };
}

const verifierApi = { checkPost, extractFacts, ESTONIA_PERMIT_FLOOR_EUR_MONTH };
if (typeof module !== 'undefined' && module.exports) module.exports = verifierApi;
if (typeof window !== 'undefined') window.JobPostVerifier = verifierApi;
})();
