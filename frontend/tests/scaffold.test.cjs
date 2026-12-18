const fs = require('node:fs');
const path = require('node:path');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

const App = require('../src/App.jsx').default;

const repoRoot = path.resolve(__dirname, '..', '..');
const frontendRoot = path.resolve(__dirname, '..');

const readJson = (filePath) => JSON.parse(fs.readFileSync(filePath, 'utf8'));
const readText = (filePath) => fs.readFileSync(filePath, 'utf8');

describe('static React preview scaffold', () => {
  /**
   * feature_id: 7ce7f28820b541ebb4096c1f66012d17
   * run_id: 7ce7f28820b541ebb4096c1f66012d17
   * task_id: TASK-001
   * acceptance_criterion: AC-001
   * Verifies the preview manifest starts the React app from frontend/ and the
   * React entry renders the minimal To-Do List Tracker shell.
   */
  test('declares the frontend React preview process and render entry', () => {
    const manifest = readJson(path.join(repoRoot, 'buildiq.preview.json'));
    const mainSource = readText(path.join(frontendRoot, 'src', 'main.jsx'));
    const markup = renderToStaticMarkup(React.createElement(App));

    expect(manifest).toEqual({
      version: 1,
      processes: [
        {
          type: 'react',
          workdir: 'frontend',
        },
      ],
    });
    expect(mainSource).toContain("import { StrictMode } from 'react';");
    expect(mainSource).toContain("import { createRoot } from 'react-dom/client';");
    expect(mainSource).toContain("document.getElementById('root')");
    expect(markup).toContain('To-Do List Tracker');
    expect(markup).toContain('Sign in');
  });

  /**
   * feature_id: 7ce7f28820b541ebb4096c1f66012d17
   * run_id: 7ce7f28820b541ebb4096c1f66012d17
   * task_id: TASK-001
   * acceptance_criterion: AC-002
   * Verifies the Vite build uses relative asset URLs so static files load under
   * a nested base path, with URL fragments left to the browser.
   */
  test('keeps build output compatible with nested static paths and fragments', () => {
    const packageJson = readJson(path.join(frontendRoot, 'package.json'));
    const html = readText(path.join(frontendRoot, 'index.html'));
    const viteConfig = readText(path.join(frontendRoot, 'vite.config.js'));

    expect(packageJson.scripts.build).toBe('vite build');
    expect(packageJson.scripts.dev).toBe('vite --host 0.0.0.0');
    expect(html).toContain('<div id="root"></div>');
    expect(html).toContain('src="./src/main.jsx"');
    expect(viteConfig).toContain("base: './'");
  });
});
