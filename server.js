const path = require('path');
const express = require('express');
const { checkPost } = require('./lib/verifier');
const { testPosts } = require('./lib/test-posts');

const app = express();
app.use(express.json({ limit: '200kb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/lib', express.static(path.join(__dirname, 'lib')));

app.get('/health', (req, res) => res.json({ ok: true }));

app.get('/api/test-posts', (req, res) => res.json(testPosts));

app.post('/api/check', (req, res) => {
  const post = typeof req.body?.post === 'string' ? req.body.post : '';
  const profile = typeof req.body?.profile === 'string' ? req.body.profile : '';
  if (!post.trim()) {
    return res.status(400).json({ error: 'Paste a job post first, or load one of the three test posts.' });
  }
  return res.json(checkPost(post, profile));
});

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => {
    console.log(`Job Post Verifier running at http://localhost:${port}`);
  });
}

module.exports = app;
