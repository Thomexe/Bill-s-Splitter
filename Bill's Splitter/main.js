import { initializeApp } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-auth.js";
import { getFirestore, doc, setDoc } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const authForm = document.getElementById('authForm');

authForm.addEventListener('submit', (event) => {
  // Prevent the default form submission behavior (page refresh)
  event.preventDefault();

  // Get the form data
  const name = document.getElementById('name').value;
  const username = document.getElementById('username').value;
  const email = document.getElementById('email').value;
  const password = document.getElementById('password').value;
  const confirmPassword = document.getElementById('confirm').value;

  // Basic validation: Check if passwords match
  if (password !== confirmPassword) {
    alert("Passwords do not match!");
    return;
  }

  // Create user with email and password
  createUserWithEmailAndPassword(auth, email, password)
    .then((userCredential) => {
      // Signed in 
      const user = userCredential.user;

      // Now, let's save the user's data to Firestore
      const userDocRef = doc(db, "users", user.uid);
      return setDoc(userDocRef, {
        name: name,
        username: username,
        email: email
      });
    })
    .then(() => {
      console.log("User data saved to Firestore");
      alert("Account created successfully and data saved!");
      // You can redirect to another page here, e.g., location.href = 'add-bill.html';
    })
    .catch((error) => {
      const errorCode = error.code;
      const errorMessage = error.message;
      console.error("Error:", errorCode, errorMessage);
      alert(`Error: ${errorMessage}`);
    });
});
