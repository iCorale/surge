function header(name) {
  const headers = ($request && $request.headers) || {}
  const want = name.toLowerCase()
  const keys = Object.keys(headers)
  for (let i = 0; i < keys.length; i++) {
    if (keys[i].toLowerCase() === want) return headers[keys[i]] || ''
  }
  return ''
}

function devHost(host) {
  if (host === 'localhost' || host === '127.0.0.1' || /\.local$/.test(host)) return true
  const ip = /^(\d+)\.(\d+)\.\d+\.\d+$/.exec(host)
  if (!ip) return false
  const a = Number(ip[1])
  const b = Number(ip[2])
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
}

function fromAllowedSource() {
  const source = header('Origin') || header('Referer')
  const match = /^(https?):\/\/([^/:?#]+)(?::\d+)?(?:[/?#]|$)/i.exec(source)
  if (!match) return false
  const host = match[2].toLowerCase()
  if (host === 'icorale.github.io') return match[1].toLowerCase() === 'https'
  return devHost(host)
}

function httpGet(url, headers) {
  return new Promise((resolve) => {
    $httpClient.get({ url, headers, timeout: 20 }, (error, response, data) => {
      resolve({
        error: error || '',
        status: response && response.status,
        headers: response && response.headers,
        text: typeof data === 'string' ? data : ''
      })
    })
  })
}

function fetchFailed(res) {
  if (!res || res.error) return true
  if (typeof res.status === 'number' && (res.status < 200 || res.status >= 300)) return true
  return !res.text
}

function jsonResponse(status, body) {
  $done({
    response: {
      status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*'
      },
      body
    }
  })
}

const DIRECTORY_URL = 'https://theporndude.com/best-nsfw-reddit-sites'

function isDiscover(appUrl) {
  return /^https:\/\/redditmetrix\.com\/discover\.json(?:\?|$)/i.test(appUrl || '')
}

function minorNamed(name) {
  const n = String(name).toLowerCase()
  if (n.indexOf('teen') !== -1 && n.indexOf('fifteen') === -1) return true
  if (n.indexOf('schoolgirl') !== -1) return true
  if (n.indexOf('jailbait') !== -1 || n.indexOf('underage') !== -1 || n.indexOf('preteen') !== -1)
    return true
  if (n.indexOf('barelylegal') !== -1 || n.indexOf('barely_legal') !== -1) return true
  if (n.indexOf('lolita') !== -1 || /(^|[^a-z])loli([^a-z]|$)/.test(n)) return true
  if (n.indexOf('shota') !== -1) return true
  if (n.indexOf('pedo') !== -1 && n.indexOf('torpedo') === -1) return true
  if (n.indexOf('fauxbait') !== -1) return true
  if (n.indexOf('child') !== -1) return true
  if (/(^|[^a-z])kids?([^a-z]|$)/.test(n)) return true
  if (/(^|[^a-z0-9])(1[0-9])([^a-z0-9]|$)/.test(n)) return true
  if (/[a-z](1[0-9])$/.test(n)) return true
  if (/^(1[0-9])/.test(n)) return true
  return false
}

function directoryNamesFromHtml(html) {
  const names = []
  const seen = {}
  const re = /data-external-link="https?:\/\/(?:www\.)?reddit\.com\/r\/([^"/?#]+)\/?"/gi
  let match
  while ((match = re.exec(html))) {
    const name = match[1]
    if (!name || seen[name] || minorNamed(name)) continue
    if (!/^[A-Za-z0-9_]+$/.test(name)) continue
    seen[name] = true
    names.push(name)
  }
  return names
}

const argument = typeof $argument === 'string' ? $argument : ''
const appUrl = argument.indexOf('http') === 0 ? argument : $request && $request.url
if (argument.indexOf('http') !== 0 && !fromAllowedSource()) {
  $done({})
} else if (!isDiscover(appUrl)) {
  $done({})
} else {
  httpGet(DIRECTORY_URL, { Accept: 'text/html' })
    .then((res) => {
      if (fetchFailed(res)) {
        console.log('discover failed ' + (res && res.status))
        jsonResponse(502, JSON.stringify({ error: true }))
        return
      }
      const names = directoryNamesFromHtml(res.text)
      if (!names.length) {
        console.log('discover empty')
        jsonResponse(502, JSON.stringify({ error: true }))
        return
      }
      console.log('discover ' + names.length + ' first ' + names[0])
      jsonResponse(200, JSON.stringify({ names: names }))
    })
    .catch((err) => {
      console.log('discover ' + err)
      jsonResponse(502, JSON.stringify({ error: true }))
    })
}
