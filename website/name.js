const form = document.getElementById('greet-form');
const nameInput = document.getElementById('visitor-name');
const greeting = document.getElementById('greeting');

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const name = nameInput.value.trim();
  greeting.textContent = name ? 'Hello ' + name : 'Hello';
});
