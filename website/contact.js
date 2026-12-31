// The demo has no server, so the form checks the answers but sends nothing.
const form = document.getElementById('contact-form')
const result = document.getElementById('contact-result')

form.addEventListener('submit', (event) => {
  event.preventDefault()
  result.textContent = 'Your message is complete, but this is a demo website, so it was not sent.'
})
