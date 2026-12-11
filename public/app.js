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
    <span class="rule">${escapeHtml(flag.rule)}: ${escapeHtml(flag.title)}</span>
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

    const verdictClass = data.verdict === 'Apply' ? 'verdict-apply'
      : data.verdict === 'Avoid' ? 'verdict-avoid' : 'verdict-caution';

    resultBox.innerHTML = `
      <p class="verdict ${verdictClass}">${escapeHtml(data.verdict)}</p>
      <p class="next-step">${escapeHtml(data.nextStep)}</p>
      <div class="facts">
        ${factHtml('Role', data.facts.role)}
        ${factHtml('Location', data.facts.location)}
        ${factHtml('Salary as stated', data.facts.salary)}
        ${factHtml('LMIA / permit as stated', data.facts.permitStatus)}
        ${factHtml('Closing date', data.facts.closingDate)}
        ${factHtml('Posting reference', data.facts.postingReference)}
      </div>
      ${sectionHtml('Hard rules fired', data.hard)}
      ${sectionHtml('Fit for your profile', data.fit)}
      ${sectionHtml('Caution rules fired', data.cautions)}
      ${sectionHtml('Missing information', data.missing)}
      ${sectionHtml('Positive signals', data.positives)}
    `;
    resultBox.classList.remove('hidden');
    resultBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    errorBox.textContent = err.message;
  }
});
