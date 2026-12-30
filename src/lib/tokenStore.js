const KEY = 'control-tower:github-token'

// Reading storage itself throws when the browser blocks site data.
function stores() {
  try {
    return [window.sessionStorage, window.localStorage]
  } catch {
    return []
  }
}

export const readToken = (all = stores()) => all.map((store) => store.getItem(KEY)).find(Boolean) ?? ''

export function forgetToken(all = stores()) {
  for (const store of all) store.removeItem(KEY)
}

/** Keeps the token until the tab closes, or on this computer when `remember` is set. */
export function saveToken(token, remember, all = stores()) {
  forgetToken(all)
  all[remember ? 1 : 0]?.setItem(KEY, token)
}
