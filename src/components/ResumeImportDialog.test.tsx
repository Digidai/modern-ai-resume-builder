import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AiError, parseResumeText } from '../services/aiService';
import { INITIAL_RESUME_DATA } from '../types';
import { ResumeImportDialog } from './ResumeImportDialog';

vi.mock('../services/aiService', async (original) => ({ ...(await original<typeof import('../services/aiService')>()), parseResumeText: vi.fn() }));
vi.mock('./ScaledResumePreview', () => ({ ScaledResumePreview: () => null }));

const SOURCE = ['Pat Lee', 'Acme, Lead', 'Mar 2021 – Present', 'Globex, Engineer', 'Aug 2017 – Feb 2021', 'Initech, Intern', 'Jan 2015 – Jul 2017'].join('\n');
const JOBS = [
  { company: 'Acme', role: 'Lead', startDate: '2021-03', isCurrent: true },
  { company: 'Globex', role: 'Engineer', startDate: '2017-08', endDate: '2021-02' },
  { company: 'Initech', role: 'Intern', startDate: '2015-01', endDate: '2017-07' },
];
const reply = (jobs: number) => JSON.stringify({ fullName: 'Pat Lee', experience: JOBS.slice(0, jobs) });

describe('Import resume, Convert again', () => {
  beforeEach(async () => {
    // jsdom has no showModal.
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.open = true;
    };
    vi.mocked(parseResumeText).mockResolvedValueOnce(reply(2));
    render(<ResumeImportDialog open current={INITIAL_RESUME_DATA} onClose={() => {}} onImport={() => {}} />);
    fireEvent.change(screen.getByLabelText('Or paste your resume'), { target: { value: SOURCE } });
    fireEvent.click(screen.getByRole('button', { name: 'Convert' }));
    await screen.findByText('2 jobs');
  });
  const convertAgain = () => fireEvent.click(screen.getByRole('button', { name: 'Convert again' }));

  it('keeps the earlier result when the new attempt fails', async () => {
    vi.mocked(parseResumeText).mockRejectedValueOnce(new AiError('Too many AI requests.', 'RATE_LIMITED'));
    convertAgain();
    expect(await screen.findByText(/this is the earlier result\. Too many AI requests\./)).toBeTruthy();
    expect(screen.getByText('2 jobs')).toBeTruthy();
  });

  it('keeps the earlier result when the new attempt is cancelled', async () => {
    vi.mocked(parseResumeText).mockImplementationOnce(
      (_source, _onEvent, signal) => new Promise((_, reject) => signal?.addEventListener('abort', () => reject(signal.reason)))
    );
    convertAgain();
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('2 jobs')).toBeTruthy();
  });

  it('shows the new result only when it is at least as complete', async () => {
    vi.mocked(parseResumeText).mockResolvedValueOnce(reply(1));
    convertAgain();
    expect(await screen.findByText(/found fewer entries/)).toBeTruthy();
    expect(screen.getByText('2 jobs')).toBeTruthy();

    vi.mocked(parseResumeText).mockResolvedValueOnce(reply(3));
    convertAgain();
    expect(await screen.findByText('3 jobs')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
