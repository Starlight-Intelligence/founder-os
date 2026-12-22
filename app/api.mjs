export async function api(method, path, body) {
  let response
  try {
    response = await fetch(`/api/${path}`, { method, ...(body && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) })
  } catch {
    throw Object.assign(new Error('The app is not running. Start it again with npm start.'), { cost: null })
  }
  const answer = await response.json()
  if (!response.ok) throw Object.assign(new Error(answer.error), { cost: answer.cost ?? null })
  return answer
}
