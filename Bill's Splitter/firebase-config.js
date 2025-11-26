
      import { initializeApp } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-app.js";
      import { getAuth } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-auth.js";
      import { getFirestore } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-firestore.js";

      // Your web app's Firebase configuration
      const firebaseConfig = {
        apiKey: "insert api key",
        authDomain: "bill-s-splitter.firebaseapp.com",
        projectId: "bill-s-splitter",
        messagingSenderId: "764461664283",
        appId: "1:764461664283:web:72d3a9f7949c31c2f590be"
      };

      // Initialize Firebase
      const app = initializeApp(firebaseConfig);
      const auth = getAuth(app);
      const db = getFirestore(app);

      export { app, auth, db, firebaseConfig };
