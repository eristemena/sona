const form = document.querySelector('form')
const field = document.querySelector('#password')
const button = document.querySelector('button')
const message = document.querySelector('#message')

let isLoggingIn = false

function say(text, isWaiting = false) {
  message.textContent = text
  message.className = isWaiting ? 'wait' : ''
}

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (isLoggingIn) {
    return
  }

  isLoggingIn = true
  button.textContent = 'Logging in...'
  say('')
  const slow = setTimeout(() => say('This can take a few seconds.', true), 2000)

  let problem
  try {
    const response = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: field.value }),
    })
    if (response.ok) {
      clearTimeout(slow)
      // The server knows where to go now. It sends this address on to the right page.
      location.replace(location.pathname + location.search)
      return
    }

    const body = await response.json().catch(() => null)
    problem = body?.error?.message ?? 'Something went wrong in Sona.'
  } catch {
    problem = 'Sona cannot reach the server. Check that it is running.'
  }

  clearTimeout(slow)
  isLoggingIn = false
  button.textContent = 'Log in'
  say(problem)
  field.select()
})
