import { useEffect, useState } from 'react'

function App(): JSX.Element {
  const [status, setStatus] = useState<string>('...')

  useEffect(() => {
    window.api
      .ping()
      .then((res) => setStatus(res))
      .catch(() => setStatus('bridge error'))
  }, [])

  return (
    <div className="app">
      <header className="header">
        <div className="logo">▾</div>
        <h1 className="brand">YT DROP</h1>
      </header>

      <main className="content">
        <p className="placeholder">Foundation is ready.</p>
        <p className="status">bridge: {status}</p>
      </main>
    </div>
  )
}

export default App