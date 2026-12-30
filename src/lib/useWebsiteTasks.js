import { useCallback, useEffect, useMemo, useState } from 'react'
import { createGitHub } from './github.js'
import { forgetToken, readToken, saveToken } from './tokenStore.js'

const REFRESH_MS = 20_000

/** The real tasks on GitHub, shared by the Website and Live board tabs. */
export function useWebsiteTasks() {
  const [token, setToken] = useState(() => readToken())
  const [data, setData] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [selectedKey, setSelectedKey] = useState(null)
  const [dialog, setDialog] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)
  const github = useMemo(() => createGitHub({ token }), [token])

  const refresh = useCallback(async () => {
    if (!token) return
    try {
      setData(await github.loadTasks())
      setLoadError('')
    } catch (error) {
      setLoadError(error.message)
    }
  }, [github, token])

  useEffect(() => {
    let stopped = false
    let timer
    const load = async () => {
      if (!document.hidden) await refresh()
      if (!stopped) timer = setTimeout(load, REFRESH_MS)
    }
    if (token) timer = setTimeout(load, 0)
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [refresh, token])

  const connect = (value, remember) => {
    saveToken(value, remember)
    setToken(value)
    setDialog(null)
    setMessage({ text: 'GitHub is connected.' })
  }
  const disconnect = () => {
    forgetToken()
    setToken('')
    setData(null)
    setLoadError('')
    setSelectedKey(null)
    setMessage({ text: 'GitHub is disconnected and the token is removed from this browser.' })
  }

  /** Runs one action, says how it went, and reloads the list. */
  const run = async (action, done) => {
    if (!token) {
      setDialog('connect')
      return false
    }
    setBusy(true)
    setMessage(null)
    try {
      const result = await action(github)
      setMessage({ text: done })
      await refresh()
      return result ?? true
    } catch (error) {
      setMessage({ text: error.message, bad: true })
      return false
    } finally {
      setBusy(false)
    }
  }

  const startTask = async (task) => {
    setDialog(null)
    const issue = await run((api) => api.startTask(task), 'Task created. The AI usually needs a few minutes.')
    if (issue) setSelectedKey(`issue-${issue.number}`)
  }

  return {
    token, github, data, loadError, selectedKey, setSelectedKey, dialog, setDialog,
    busy, message, refresh, connect, disconnect, run, startTask,
  }
}
