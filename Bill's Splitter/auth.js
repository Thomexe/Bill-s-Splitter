import { initializeApp } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-auth.js";
import { getFirestore, doc, setDoc } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-firestore.js";
import { firebaseConfig } from './firebase-config.js';

document.addEventListener('DOMContentLoaded', () => {
  // Initialize Firebase
  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);

  const btnShowRegister = document.getElementById('btnShowRegister');
  const btnShowLogin = document.getElementById('btnShowLogin');
  const registerForm = document.getElementById('registerForm');
  const loginForm = document.getElementById('loginForm');

  if (btnShowRegister && btnShowLogin && registerForm && loginForm) {
    btnShowRegister.addEventListener('click', () => {
      registerForm.style.display = 'block';
      loginForm.style.display = 'none';
      btnShowRegister.classList.add('active');
      btnShowLogin.classList.remove('active');
    });

    btnShowLogin.addEventListener('click', () => {
      registerForm.style.display = 'none';
      loginForm.style.display = 'block';
      btnShowLogin.classList.add('active');
      btnShowRegister.classList.remove('active');
    });

    registerForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = registerForm.elements.registerFullName.value;
      const username = registerForm.elements.registerUsername.value;
      const email = registerForm.elements.registerEmail.value;
      const password = registerForm.elements.registerPassword.value;
      const confirmPassword = registerForm.elements.registerConfirmPassword.value;

      if (password !== confirmPassword) {
        alert("Passwords do not match.");
        return;
      }

      createUserWithEmailAndPassword(auth, email, password)
        .then((userCredential) => {
          const user = userCredential.user;
          return setDoc(doc(db, "users", user.uid), {
            name: name,
            username: username,
            email: email
          });
        })
        .then(() => {
          window.location.href = 'groups.html';
        })
        .catch((error) => {
          console.error('Registration Error:', error);
          alert(`Error: ${error.message}`);
        });
    });

    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = loginForm.elements.loginEmail.value;
      const password = loginForm.elements.loginPassword.value;

      signInWithEmailAndPassword(auth, email, password)
        .then((userCredential) => {
          const user = userCredential.user;
          window.location.href = 'groups.html';
        })
        .catch((error) => {
          console.error('Login Error:', error);
          alert(`Error: ${error.message}`);
        });
    });
  } else {
    console.error('One or more authentication elements were not found.');
  }
});
