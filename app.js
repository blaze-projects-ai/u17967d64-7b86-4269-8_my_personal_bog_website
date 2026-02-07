const express = require('express');
const path = require('path');
const posts = require('./data/posts.json');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));

// Simple markdown-to-HTML converter (handles the subset used in our posts)
function renderMarkdown(text) {
  // Escape HTML entities first
  let html = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // Code blocks (``` ... ```)
  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) => {
    return `<pre><code>${code.trim()}</code></pre>`;
  });

  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

  // Bold
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

  // Split into blocks by double newlines
  const blocks = html.split(/\n\n+/);
  const result = [];

  for (const block of blocks) {
    const trimmed = block.trim();
    if (!trimmed) continue;

    if (trimmed.startsWith('<pre>')) {
      result.push(trimmed);
    } else if (trimmed.startsWith('## ')) {
      result.push(`<h2>${trimmed.slice(3)}</h2>`);
    } else if (trimmed.startsWith('### ')) {
      result.push(`<h3>${trimmed.slice(4)}</h3>`);
    } else if (/^[-*] /.test(trimmed)) {
      const items = trimmed.split('\n')
        .filter(line => /^[-*] /.test(line.trim()))
        .map(line => `<li>${line.trim().replace(/^[-*] /, '')}</li>`)
        .join('\n');
      result.push(`<ul>${items}</ul>`);
    } else if (/^\d+\. /.test(trimmed)) {
      const items = trimmed.split('\n')
        .filter(line => /^\d+\. /.test(line.trim()))
        .map(line => `<li>${line.trim().replace(/^\d+\. /, '')}</li>`)
        .join('\n');
      result.push(`<ol>${items}</ol>`);
    } else {
      result.push(`<p>${trimmed.replace(/\n/g, ' ')}</p>`);
    }
  }

  return result.join('\n');
}

// Make renderMarkdown available in all templates
app.locals.renderMarkdown = renderMarkdown;

function getAllCategories() {
  const cats = new Set();
  for (const post of posts) {
    for (const cat of post.categories) {
      cats.add(cat);
    }
  }
  return Array.from(cats).sort();
}

// Homepage — list all posts, optionally filtered by category
app.get('/', (req, res) => {
  const category = req.query.category || null;
  const filtered = category
    ? posts.filter(p => p.categories.includes(category))
    : posts;

  // Sort newest first
  const sorted = filtered.slice().sort((a, b) => b.date.localeCompare(a.date));

  res.render('index', {
    posts: sorted,
    categories: getAllCategories(),
    activeCategory: category,
  });
});

// Individual post page
app.get('/post/:id', (req, res) => {
  const post = posts.find(p => p.id === req.params.id);
  if (!post) {
    return res.status(404).render('404', { categories: getAllCategories() });
  }
  res.render('post', { post, categories: getAllCategories() });
});

// Category shorthand route
app.get('/category/:name', (req, res) => {
  res.redirect(`/?category=${encodeURIComponent(req.params.name)}`);
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Blog running at http://localhost:${PORT}`);
  });
}

module.exports = app;
