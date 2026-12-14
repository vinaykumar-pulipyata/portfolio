import { about } from '../config/about'

/**
 * The Resume window: the PDF shown in the window itself, with buttons to download it or open it in its own tab. The file is
 * `about.resumeUrl` (in web/public); if none is set, it says so.
 */
export default function ResumeApp() {
  const url = about.resumeUrl
  if (!url) {
    return (
      <div className="placeholder">
        <h2>Resume</h2>
        <p>The resume is not available yet.</p>
      </div>
    )
  }
  const file = decodeURIComponent(url.split('/').pop() ?? 'resume.pdf')
  return (
    <div className="resume">
      <div className="resume__bar">
        <span className="resume__name" title={file}>
          {file}
        </span>
        <div className="resume__actions">
          <a className="resume__btn" href={url} target="_blank" rel="noreferrer">
            Open in new tab
          </a>
          <a className="resume__btn resume__btn--primary" href={url} download={file}>
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M8 2v8.5M4.7 7.5L8 10.8l3.3-3.3M2.5 13.5h11" />
            </svg>
            Download
          </a>
        </div>
      </div>
      {/* the viewer's own toolbar and side panel are hidden, and the page is fitted to the width of the window */}
      <iframe className="resume__page" title="Resume (PDF)" src={`${url}#toolbar=0&navpanes=0&view=FitH`} />
    </div>
  )
}
