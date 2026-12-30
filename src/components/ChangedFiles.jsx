export function ChangedFiles({ title = 'Changed files', files }) {
  return (
    <details>
      <summary>
        {title}: {files.length}
      </summary>
      {files.map((file) => (
        <div key={file.filename} className="ct-web-file">
          <h3>
            {file.filename}{' '}
            <small>
              {file.additions} added, {file.deletions} removed
            </small>
          </h3>
          {file.patch ? (
            <pre tabIndex={0} aria-label={`Changes in ${file.filename}`}>
              {file.patch.split('\n').map((line, index) => (
                <span key={index} className={{ '+': 'is-added', '-': 'is-removed' }[line[0]]}>
                  {line}
                  {'\n'}
                </span>
              ))}
            </pre>
          ) : (
            <p>This file is too large or not text. Open it on GitHub.</p>
          )}
        </div>
      ))}
    </details>
  )
}
