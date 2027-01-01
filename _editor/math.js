import renderMathInElement from 'katex/contrib/auto-render';

renderMathInElement(document.querySelector('.blog-post'), {
  delimiters: [
    { left: '\\[', right: '\\]', display: true },
    { left: '\\(', right: '\\)', display: false },
    { left: '$$', right: '$$', display: true },
    { left: '$', right: '$', display: false }
  ],
  throwOnError: false,
  trust: false
});
