const t = process.env.GH_TOKEN
const repo = 'shuixing14/dsh-session-manager'
const h = { authorization: 'Bearer ' + t, accept: 'application/vnd.github+json' }
for (let i = 0; i < 25; i++) {
  const r = await fetch('https://api.github.com/repos/' + repo + '/pages/builds?per_page=1', { headers: h })
  const b = (await r.json())[0]
  console.log(i, b.status, b.commit.slice(0, 7))
  if (b.status === 'built' || b.status === 'errored') break
  await new Promise((r) => setTimeout(r, 6000))
}
