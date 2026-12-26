import { render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import JobTitles from './JobTitles';
import { ResumeProvider } from '../contexts/ResumeContext';
import { ToastProvider } from './Toast';
import { ThemeProvider } from '../contexts/ThemeContext';

describe('JobTitles', () => {
  it('lists every role in its structured data under the URL the page is served at', async () => {
    render(
      <MemoryRouter initialEntries={['/directory/']}>
        <ThemeProvider>
          <ToastProvider>
            <ResumeProvider>
              <JobTitles />
            </ResumeProvider>
          </ToastProvider>
        </ThemeProvider>
      </MemoryRouter>
    );
    const script = await waitFor(() => {
      const node = document.head.querySelector('script[type="application/ld+json"]');
      expect(node?.textContent).toContain('ItemList');
      return node!;
    });
    const graph = JSON.parse(script.textContent!)['@graph'] as Array<{ mainEntity?: { itemListElement: Array<{ url: string }> } }>;
    const urls = graph.flatMap((node) => node.mainEntity?.itemListElement ?? []).map((item) => item.url);
    expect(urls.length).toBeGreaterThan(1000);
    // Pages end in a slash; a URL without one costs every crawler that follows it a redirect.
    expect(urls.filter((url) => !/\/resume_tmpl\/[a-z0-9-]+\/$/.test(url))).toEqual([]);
  });
});
