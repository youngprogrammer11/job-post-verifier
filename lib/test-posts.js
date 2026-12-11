(function () {
// The three approved demo posts, exactly as approved in
// Job-Post-Verifier-Test-Posts.md (synthetic test data, invented employers).
const testPosts = {
  genuine: `Farm Worker, Berry Harvest
Prairie Berry Farms Ltd, Abbotsford, British Columbia, Canada
Job Bank posting #3720418. Closing date: 21 December 2026.

We are hiring 3 farm workers for the berry harvest season. Wage: CAD 18.25 per hour, 40 hours per week. Seasonal contract, 6 months, with the possibility of extension.

Duties: pick, sort and pack berries; load and unload crates; clean work areas and equipment; follow food safety and farm safety rules.

Requirements: no formal education required; farm experience is an asset but not required; able to work outdoors in all weather; able to lift up to 20 kg; valid driver's licence is an asset.

LMIA status: LMIA requested. We welcome applications from foreign workers who need LMIA support.

To apply, send your resume to hiring@prairieberryfarms.ca or apply through our Job Bank posting #3720418. Only shortlisted candidates will be contacted for an interview. Interviews are by phone or video call. We do not charge any fee at any stage of hiring.

Prairie Berry Farms Ltd, 2840 Mt Lehman Road, Abbotsford, BC. www.prairieberryfarms.ca`,
  suspicious: `URGENT: Farm Workers Needed in Canada, $38 per hour!
Golden Harvest Canada Inc, Toronto, Ontario

Big Canadian farming company hiring 50 farm workers now. Salary $38 per hour, free housing, free flight to Canada, overtime paid double. No experience needed, all nationalities welcome.

LMIA available. We can sponsor you. Apply within 48 hours, slots are filling fast, only a few places left.

Duties: general farm work and other duties as assigned.

Send your CV and passport photo to goldenharvestcanada.jobs@gmail.com now and start your journey to Canada.`,
  scam: `CANADA FARM JOB, $5,000 PER MONTH, VISA GUARANTEED
Contact us on WhatsApp now, no interview needed, job is yours!

We have farm jobs in Canada for serious workers. Salary $5,000 per month plus free flight, free house, free food. 100% guaranteed visa for all applicants, no interview needed.

To secure your slot, pay a $250 processing fee to our agent's personal account. Send your passport scan and bank details on WhatsApp first so we can start your visa.

Hurry, only 3 slots left, pay or lose yours. Do not tell anyone about this offer.`,
};

if (typeof module !== 'undefined' && module.exports) module.exports = { testPosts };
if (typeof window !== 'undefined') window.JobPostVerifierTestPosts = testPosts;
})();
