const form = document.querySelector('form')
const field = document.querySelector('#password')
const button = document.querySelector('button')
const message = document.querySelector('#message')

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  button.disabled = true
  message.textContent = ''

  try {
    const response = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: field.value }),
    })
    if (response.ok) {
      location.replace('/')
      return
    }

    const body = await response.json().catch(() => null)
    message.textContent = body?.error?.message ?? 'Something went wrong in Sona.'
  } catch {
    message.textContent = 'Sona cannot reach the server. Check that it is running.'
  }

  button.disabled = false
  field.select()
})
