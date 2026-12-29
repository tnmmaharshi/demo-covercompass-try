document.getElementById('greet-form').addEventListener('submit', function (event) {
  event.preventDefault();

  const nameInput = document.getElementById('visitor-name');
  const greeting = document.getElementById('greeting');
  const name = nameInput.value.trim();

  if (name) {
    const properName = name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
    greeting.textContent = 'Hello ' + properName + '.';
    nameInput.value = '';
    nameInput.focus();
  } else {
    greeting.textContent = 'Please type your name.';
    nameInput.focus();
  }
});
