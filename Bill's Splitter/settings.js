import { initializeApp } from "https://www.gstatic.com/firebasejs/9.6.7/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/9.6.7/firebase-auth.js";
import { getFirestore, doc, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/9.6.7/firebase-firestore.js";
import { firebaseConfig } from './firebase-config.js';
import { setupNotificationPanel, setupOtherNotificationsListener } from './shared-ui.js';

document.addEventListener('DOMContentLoaded', () => {

    const app = initializeApp(firebaseConfig);
    const auth = getAuth();
    const db = getFirestore(app);

    let currentUser = null;

    // --- DOM Elements ---
    const logo = document.getElementById('logo');
    const profileForm = document.getElementById('profile-form');
    const displayNameInput = document.getElementById('displayName');
    const userUsernameInput = document.getElementById('userUsername');
    const userEmail = document.getElementById('userEmail');
    const logoutBtn = document.getElementById('logoutBtn');
    
    const notificationsPanel = document.getElementById('notificationsPanel');
    const closeNotifications = document.getElementById('closeNotifications');
    const overlay = document.getElementById('overlay');

    function setupPage() {
        onAuthStateChanged(auth, async (user) => {
            if (user) {
                currentUser = user;
                loadUserProfile(user);
                setupNotificationPanel(user.uid);
                setupOtherNotificationsListener(user.uid);
            } else {
                window.location.href = 'index.html';
            }
        });

        if (logoutBtn) {
            logoutBtn.addEventListener('click', handleLogout);
        }

        if (profileForm) {
            profileForm.addEventListener('submit', handleProfileUpdate);
        }
    }

    async function loadUserProfile(user) {
        if (!displayNameInput || !userUsernameInput || !userEmail) return;
        userEmail.textContent = user.email || 'N/A';
        const userRef = doc(db, "users", user.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
            const userData = userSnap.data();
            displayNameInput.value = userData.name || '';
            userUsernameInput.value = userData.username || '';
        } else {
            displayNameInput.value = '';
            userUsernameInput.value = '';
        }
    }

    async function handleProfileUpdate(e) {
        e.preventDefault();
        if (!currentUser || !displayNameInput || !userUsernameInput) return;

        const userRef = doc(db, "users", currentUser.uid);
        try {
            await updateDoc(userRef, {
                name: displayNameInput.value,
                username: userUsernameInput.value
            });
            alert('Profile updated successfully!');
        } catch (error) {
            console.error("Error updating profile: ", error);
            alert('Failed to update profile. Please try again.');
        }
    }

    function handleLogout() {
        signOut(auth).then(() => {
            window.location.href = 'index.html';
        }).catch((error) => {
            console.error('Logout Error', error);
        });
    }

    // --- Run Setup ---
    setupPage();

}); // End of DOMContentLoaded
