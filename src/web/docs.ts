import '@fontsource-variable/instrument-sans';
import '@fontsource/commit-mono/latin-400.css';
import './styles.css';
import './page.css';
import './docs.css';

/** Puts a copy button on every block of code. */
document.querySelectorAll('.docs pre').forEach((block) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'copy';
  button.textContent = 'Copy';
  button.addEventListener('click', () => {
    void navigator.clipboard.writeText(block.querySelector('code')?.textContent ?? '').then(
      () => { button.textContent = 'Copied'; },
      () => { button.textContent = 'Not copied'; },
    ).finally(() => window.setTimeout(() => { button.textContent = 'Copy'; }, 1600));
  });
  block.append(button);
});
