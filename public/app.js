const postBox = document.getElementById('post');
const profileBox = document.getElementById('profile');
const errorBox = document.getElementById('error');
const resultBox = document.getElementById('result');
let testPosts = window.JobPostVerifierTestPosts || {};

if (!Object.keys(testPosts).length) {
  fetch('/api/test-posts')
    .then((r) => r.json())
    .then((data) => { testPosts = data; })
    .catch(() => { errorBox.textContent = 'Could not load the test posts. You can still paste a post.'; });
}

document.querySelectorAll('[data-test]').forEach((button) => {
  button.addEventListener('click', () => {
    const post = testPosts[button.dataset.test];
    if (post) {
      postBox.value = post;
      errorBox.textContent = '';
      resultBox.classList.add('hidden');
      postBox.focus();
    }
  });
});

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function flagHtml(flag) {
  const quote = flag.quote ? `<blockquote>&ldquo;${escapeHtml(flag.quote)}&rdquo;</blockquote>` : '';
  return `<div class="flag flag-${escapeHtml(flag.severity)}">
    <span class="rule">${escapeHtml(flag.title)}</span> <span class="code">${escapeHtml(flag.rule)}</span>
    ${quote}
    <p>${escapeHtml(flag.why)}</p>
  </div>`;
}

function sectionHtml(title, flags) {
  if (!flags.length) return '';
  return `<h2>${escapeHtml(title)}</h2>` + flags.map(flagHtml).join('');
}

function factHtml(label, value) {
  return `<div class="fact"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value || 'Not stated')}</strong></div>`;
}

document.getElementById('check').addEventListener('click', async () => {
  errorBox.textContent = '';
  if (!postBox.value.trim()) {
    errorBox.textContent = 'Paste a job post first, or load one of the three test posts.';
    return;
  }
  try {
    let data;
    if (window.JobPostVerifier) {
      // Static hosting (GitHub Pages): run the same rule engine in the browser.
      data = window.JobPostVerifier.checkPost(postBox.value, profileBox.value);
    } else {
      const response = await fetch('/api/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ post: postBox.value, profile: profileBox.value }),
      });
      data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Check failed.');
    }

    const kind = data.verdict === 'Apply' ? 'apply' : data.verdict === 'Avoid' ? 'avoid' : 'caution';
    const friendly = { apply: 'This looks genuine', caution: 'Check one thing first', avoid: 'Walk away from this one' }[kind];
    const worries = data.hard.length + data.cautions.length;
    const summary = kind === 'apply'
      ? `Good news. We found ${data.positives.length} good sign${data.positives.length === 1 ? '' : 's'} and nothing that worried us.`
      : kind === 'avoid'
        ? `We found ${data.hard.length} serious warning sign${data.hard.length === 1 ? '' : 's'} in this post. Please do not pay anything or send documents.`
        : `This might be real, but ${worries} thing${worries === 1 ? '' : 's'} made us pause. One clear answer from the employer would settle it.`;
    const trust = Math.max(4, Math.min(96, 55 + data.positives.length * 9 - data.hard.length * 22 - data.cautions.length * 8 - data.missing.length * 3));
    const trustColour = kind === 'apply' ? '#177245' : kind === 'avoid' ? '#b42318' : '#d97706';

    resultBox.innerHTML = `
      <div class="verdict-banner ${kind}">
        <p class="verdict verdict-${kind}">${escapeHtml(data.verdict)}</p>
        <p class="summary"><strong>${friendly}.</strong> ${summary}</p>
        <p class="next-step">${escapeHtml(data.nextStep)}</p>
        <div class="meter"><div style="width:${trust}%;background:${trustColour}"></div></div>
        <p class="meter-label">How much this post earned our trust: ${trust} out of 100, based only on what the post itself says.</p>
      </div>
      <h2>What the post actually says</h2>
      <div class="facts">
        ${factHtml('Role', data.facts.role)}
        ${factHtml('Location', data.facts.location)}
        ${factHtml('Salary as stated', data.facts.salary)}
        ${factHtml('Work permit / sponsorship as stated', data.facts.permitStatus)}
        ${factHtml('Experience as stated', data.facts.experienceRequired)}
        ${factHtml('Closing date', data.facts.closingDate)}
        ${factHtml('Posting reference', data.facts.postingReference)}
      </div>
      ${sectionHtml('Why we are worried', data.hard)}
      ${sectionHtml('Fit for you', data.fit)}
      ${sectionHtml('Things worth checking', data.cautions)}
      ${sectionHtml('What the post did not tell us', data.missing)}
      ${sectionHtml('Good signs we liked', data.positives)}
    `;
    resultBox.classList.remove('hidden');
    resultBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    errorBox.textContent = err.message;
  }
});
