# Job Post Verifier

Paste a job post. Get a verdict you can trust: **Apply**, **Apply with caution**, or **Avoid**, with the exact phrases that prove it.

Job Post Verifier is a specialised agent that protects job seekers from fake job posts and agent scams. It checks a pasted post against 24 rules, plus 3 fit checks when you add a profile, for any job in any country, local, remote or relocation, built from real job hunting where fake posts cost people money: applicant fees, guaranteed visa promises, unnamed agents, vague sponsorship claims, salary that cannot carry a work permit, and missing employer identity. Canada LMIA and Estonia permit rules are included as known cases, not as the limit. It never invents salary, permit support or employer details that are not in the post. Missing information is reported as missing, because that itself is a risk signal.

Built by Team Olatech for Agent Stack 48 (LabLab), Specialised AI Agents track.

**Live demo:** https://youngprogrammer11.github.io/job-post-verifier/
**Repo:** https://github.com/youngprogrammer11/job-post-verifier

## How the live demo works

The live demo is a static GitHub Pages site. There is no server and nothing is stored: the same rule engine that the tests cover, `lib/verifier.js`, runs directly in your browser, and your pasted post never leaves your device. The root `index.html` is the Pages entry point; it loads `lib/verifier.js`, `lib/test-posts.js` and `public/app.js` as plain scripts.

## Run it locally

You need Node.js 18 or newer. No API keys and no paid services are needed.

```bash
npm install
npm start
```

Then open http://localhost:3000 in your browser.

To run the automated tests:

```bash
npm test
```

## How to use it

1. Paste a job post, exactly as you received it. Or click one of the three example posts: A genuine post, A suspicious post, A clear scam.
2. Optionally add a short profile of yourself, for example: "Based in Lagos, open to remote or relocation, need visa sponsorship, 3 years customer support."
3. Click **Check this post for me**.

You get one verdict, the extracted facts exactly as stated in the post (role, location, salary, work permit or sponsorship status, closing date, posting reference), every rule that fired with the exact phrase that triggered it, the missing information, the positive signals, and one named next step. For a suspicious post, that next step is the single best question to ask the employer.

## The rules

Hard rules, verdict **Avoid**: H1 fee charged to the applicant, H2 payment to a personal account, H3 wallet or crypto payment request, H4 download software to apply, H5 guaranteed visa or job, H6 salary below the permit floor (Estonia: EUR 2,092 per month), H7 no employer identity, chat contact only.

Caution rules, verdict **Apply with caution**: C1 large company hiring through a free email address, C2 vague sponsorship claim, C3 pressure and urgency, C4 salary far above the normal rate, C5 vague job with rich promises, C6 sensitive documents requested too early.

Missing information M1 to M5 and positive signals P1 to P6 are reported alongside. Fit rules F1 to F3 apply when you add a profile: a genuine job that hires only Canadians and permanent residents is still **Avoid** for an applicant who needs sponsorship (F1), an experience gap is named plainly when both the post and your profile state years (F2), and an on-site job abroad is flagged when you cannot relocate (F3).

Two judgement calls matter. A free email address alone is not a scam signal: many genuine small farms hire through Gmail, so C1 only fires when the employer claims to be large. And "we do not charge any fee" is read as the positive sign it is, not as a fee.

## Architecture

One small Node and Express app, no database, no accounts, nothing stored.

- `server.js` serves the page and two JSON endpoints: `GET /api/test-posts` and `POST /api/check`.
- `lib/verifier.js` is the rule engine. It is a pure function, `checkPost(post, profile)`, so it is fully testable without the server. Every flag carries the exact sentence from the post that triggered it, and extraction only returns text present in the post, or null.
- `lib/test-posts.js` holds the three approved demo posts: genuine, suspicious, clear scam. They are synthetic, with invented employers, modelled on real Job Bank farm posting patterns.
- `public/` is the single page: paste box, optional profile box, three test post buttons, verdict area. Plain HTML, CSS and JavaScript, no build step.
- `test/verifier.test.js` runs 15 tests: all three test posts end to end (genuine = Apply, suspicious = Apply with caution, scam = Avoid), every quoted phrase checked verbatim against its post, the Estonia permit floor, wallet and download scams, the small-farm Gmail case, the locals-only and experience fit rules, and regression tests shaped on real Job Bank postings from Mayfield, Creston and Lower Knoxford.

The rule engine runs entirely on its own, so a verdict never depends on an external API, an API key, or a paid service. That is a deliberate choice for this version: no usable model key was available without spending or signing up, and a key must never sit in a public repo or browser code, so extraction is rule based and strict. It only returns text present in the post, including real Job Bank wording such as "Salary 17.60 hourly / 44 hours per week", "Labour Market Impact Assessment (LMIA) requested", "Source Job Bank #3709056" and the title line "fruit farming labourer - Creston, BC". An AI extraction layer can be added later as an enhancer on top of the rules, never as a single point of failure.

## Limits, stated plainly

This is a guide, not a guarantee. Pattern rules catch the known shapes of these scams; a polished fake with a real company name copied from a genuine posting can still pass. Always verify the employer on an official board for that country, such as Job Bank Canada, before sending documents, and never pay a fee to apply for a job.
