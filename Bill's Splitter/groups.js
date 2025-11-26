import { initializeApp } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-auth.js";
import { getFirestore, collection, query, where, getDocs, doc, getDoc, addDoc, updateDoc, arrayRemove, arrayUnion, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-firestore.js";
import { firebaseConfig } from './firebase-config.js';
import { setupNotificationPanel, setupOtherNotificationsListener } from './shared-ui.js';

document.addEventListener('DOMContentLoaded', () => {

    const app = initializeApp(firebaseConfig);
    const auth = getAuth();
    const db = getFirestore(app);

    let currentUser = null;
    let currentOpenGroup = null;

    const logo = document.getElementById('logo');
    const groupsList = document.getElementById('groupsList');
    const newGroupBtn = document.getElementById('newGroupBtn');
    const createGroupFormContainer = document.getElementById('createGroupFormContainer');
    const createGroupForm = document.getElementById('createGroupForm');
    const cancelGroupCreation = document.getElementById('cancelGroupCreation');
    const friendSearchInput = document.getElementById('friendSearchInput');
    const friendSearchResults = document.getElementById('friendSearchResults');
    const selectedFriends = document.getElementById('selectedFriends');
    const groupImagePreview = document.getElementById('groupImagePreview');
    const groupImageInput = document.getElementById('groupImageInput');
    const captureImageBtn = document.getElementById('captureImageBtn');


    const notificationsPanel = document.getElementById('notificationsPanel');
    const closeNotifications = document.getElementById('closeNotifications');
    const overlay = document.getElementById('overlay');

    const groupDetailsModal = document.getElementById('groupDetailsModal');
    const modalGroupName = document.getElementById('modalGroupName');
    const modalMemberList = document.getElementById('modalMemberList');
    const leaveGroupBtn = document.getElementById('leaveGroupBtn');
    const closeButton = document.querySelector('.modal .close-button');
    const addMemberBtn = document.getElementById('addMemberBtn');
    const addMemberSection = document.getElementById('addMemberSection');
    const modalMemberSearchInput = document.getElementById('modalMemberSearchInput');
    const modalMemberSearchResults = document.getElementById('modalMemberSearchResults');
    const modalSelectedMembers = document.getElementById('modalSelectedMembers');
    const confirmAddMembersBtn = document.getElementById('confirmAddMembersBtn');

    let newGroupMemberIds = [];
    let modalNewMemberIds = [];
    let newGroupImageDataURL = null;

    function setupPage() {
        onAuthStateChanged(auth, user => {
            if (user) {
                currentUser = user;
                loadUserGroups(user.uid);
                setupGlobalEventListeners();
                setupNotificationPanel(user.uid);
                setupOtherNotificationsListener(user.uid);
            } else {
                window.location.href = 'index.html';
            }
        });

        if (newGroupBtn) {
            newGroupBtn.addEventListener('click', () => {
                createGroupFormContainer.style.display = 'block';
                newGroupBtn.style.display = 'none';
            });
        }

        if (cancelGroupCreation) {
            cancelGroupCreation.addEventListener('click', () => {
                createGroupFormContainer.style.display = 'none';
                newGroupBtn.style.display = 'block';
                createGroupForm.reset();
                newGroupMemberIds = [];
                selectedFriends.innerHTML = '';
                groupImagePreview.src = 'images/default-group.png';
                newGroupImageDataURL = null;
            });
        }
        if (captureImageBtn) {
            captureImageBtn.addEventListener('click', () => {
                groupImageInput.click();
            });
        }

        if (groupImageInput) {
            groupImageInput.addEventListener('change', (e) => {
                if (e.target.files && e.target.files[0]) {
                    const reader = new FileReader();
                    reader.onload = (event) => {
                        newGroupImageDataURL = event.target.result;
                        groupImagePreview.src = newGroupImageDataURL;
                    }
                    reader.readAsDataURL(e.target.files[0]);
                }
            });
        }

        if (friendSearchInput) friendSearchInput.addEventListener('input', (e) => handleMemberSearch(e, newGroupMemberIds, friendSearchResults, (user) => selectMemberForNewGroup(user)));
        if (createGroupForm) createGroupForm.addEventListener('submit', handleCreateGroup);
        if (closeButton) closeButton.addEventListener('click', closeGroupModal);
        window.addEventListener('click', (event) => { if (event.target == groupDetailsModal) closeGroupModal(); });
        if (addMemberBtn) addMemberBtn.addEventListener('click', () => { addMemberSection.style.display = 'block'; });
        if (modalMemberSearchInput) modalMemberSearchInput.addEventListener('input', (e) => handleMemberSearch(e, modalNewMemberIds, modalMemberSearchResults, (user) => selectMemberForModal(user)));
        if (confirmAddMembersBtn) confirmAddMembersBtn.addEventListener('click', handleConfirmAddMembers);
    }

    function setupGlobalEventListeners() {
        if (logo) {
            logo.addEventListener('click', () => {
                notificationsPanel.classList.add('open');
                overlay.classList.add('visible');
            });
        }
        const closePanel = () => { notificationsPanel.classList.remove('open'); overlay.classList.remove('visible'); };
        if (closeNotifications) closeNotifications.addEventListener('click', closePanel);
        if (overlay) overlay.addEventListener('click', closePanel);
    }

    async function loadUserGroups(userId) {
        if (!groupsList) return;
        const q = query(collection(db, "groups"), where("members", "array-contains", userId));
        const querySnapshot = await getDocs(q);
        groupsList.innerHTML = '';
        querySnapshot.forEach((doc) => {
            const group = { id: doc.id, ...doc.data() };
            const li = document.createElement('li');
            li.className = 'group-item';
            li.innerHTML = `
                <img src="${group.photoURL || 'images/default-group.png'}" alt="${group.name}" class="group-photo">
                <span>${group.name}</span>
            `;
            li.addEventListener('click', () => openGroupModal(group));
            groupsList.appendChild(li);
        });
    }

    async function openGroupModal(group) {
        currentOpenGroup = group;
        modalGroupName.textContent = group.name;
        modalMemberList.innerHTML = '';
        const memberPromises = group.members.map(uid => getDoc(doc(db, 'users', uid)));
        const memberDocs = await Promise.all(memberPromises);
        memberDocs.forEach(memberDoc => {
            if (memberDoc.exists()) {
                const member = memberDoc.data();
                const li = document.createElement('li');
                li.textContent = member.username;
                modalMemberList.appendChild(li);
            }
        });
        leaveGroupBtn.onclick = () => handleLeaveGroup(group.id);
        groupDetailsModal.style.display = 'block';
    }

    function closeGroupModal() {
        groupDetailsModal.style.display = 'none';
        addMemberSection.style.display = 'none';
        modalMemberSearchInput.value = '';
        modalMemberSearchResults.innerHTML = '';
        modalSelectedMembers.innerHTML = '';
        modalNewMemberIds = [];
        currentOpenGroup = null;
    }

    async function handleCreateGroup(e) {
        e.preventDefault();
        const groupName = document.getElementById('groupName').value;
        if (!groupName) {
            alert('Please enter a group name.');
            return;
        }

        try {
            const photoURL = newGroupImageDataURL || 'images/default-group.png';
            
            const allMembers = [currentUser.uid, ...newGroupMemberIds];
            await addDoc(collection(db, 'groups'), {
                name: groupName,
                photoURL: photoURL,
                members: allMembers,
                createdBy: currentUser.uid,
                createdAt: serverTimestamp()
            });

            createGroupForm.reset();
            newGroupMemberIds = [];
            selectedFriends.innerHTML = '';
            groupImagePreview.src = 'images/default-group.png';
            newGroupImageDataURL = null;
            createGroupFormContainer.style.display = 'none';
            newGroupBtn.style.display = 'block';
            loadUserGroups(currentUser.uid);
        } catch (error) {
            console.error("Error creating group: ", error);
            alert('Failed to create group. Please try again.');
        }
    }

    async function handleLeaveGroup(groupId) {
        if (!currentUser) return;
        if (confirm('Are you sure you want to leave this group?')) {
            const groupRef = doc(db, 'groups', groupId);
            try {
                await updateDoc(groupRef, { members: arrayRemove(currentUser.uid) });
                closeGroupModal();
                loadUserGroups(currentUser.uid);
            } catch (error) {
                console.error("Error leaving group: ", error);
                alert('Failed to leave group. Please try again.');
            }
        }
    }

    async function handleConfirmAddMembers() {
        if (modalNewMemberIds.length === 0 || !currentOpenGroup) {
            alert("No new members selected or group not found.");
            return;
        }

        const groupRef = doc(db, 'groups', currentOpenGroup.id);

        try {
            await updateDoc(groupRef, {
                members: arrayUnion(...modalNewMemberIds)
            });

            const updatedGroupDoc = await getDoc(groupRef);
            if (updatedGroupDoc.exists()){
                const updatedGroup = { id: updatedGroupDoc.id, ...updatedGroupDoc.data() };
                closeGroupModal(); 
                openGroupModal(updatedGroup);
                alert("Members added successfully!");
            } else {
                 closeGroupModal();
                 loadUserGroups(currentUser.uid);
            }
        } catch (error) {
            console.error("Error adding members: ", error);
            alert("Failed to add members. Please try again.");
        }
    }

    async function handleMemberSearch(e, selectedIds, resultsContainer, onSelect) {
        const searchTerm = e.target.value.trim().toLowerCase();
        resultsContainer.innerHTML = '';
        if (searchTerm.length < 2) return;
        const q = query(collection(db, "users"), where('username', '>=', searchTerm), where('username', '<=', searchTerm + '\uf8ff'));
        const snapshot = await getDocs(q);
        snapshot.forEach(doc => {
            const user = { id: doc.id, ...doc.data() };
            const alreadyInGroup = currentOpenGroup ? currentOpenGroup.members.includes(user.id) : false;
            if (user.id !== currentUser.uid && !selectedIds.includes(user.id) && !alreadyInGroup) {
                const resultItem = document.createElement('div');
                resultItem.textContent = user.username;
                resultItem.classList.add('user-search-result');
                resultItem.addEventListener('click', () => onSelect(user));
                resultsContainer.appendChild(resultItem);
            }
        });
    }

    function selectMemberForNewGroup(user) {
        if (!newGroupMemberIds.includes(user.id)) {
            newGroupMemberIds.push(user.id);
            renderSelectedMembers(selectedFriends, newGroupMemberIds, removeMemberFromNewGroup);
        }
        friendSearchInput.value = '';
        friendSearchResults.innerHTML = '';
    }

    function removeMemberFromNewGroup(userId) {
        newGroupMemberIds = newGroupMemberIds.filter(id => id !== userId);
        renderSelectedMembers(selectedFriends, newGroupMemberIds, removeMemberFromNewGroup);
    }

    function selectMemberForModal(user) {
        if (!modalNewMemberIds.includes(user.id)) {
            modalNewMemberIds.push(user.id);
            renderSelectedMembers(modalSelectedMembers, modalNewMemberIds, removeMemberFromModal);
        }
        modalMemberSearchInput.value = '';
        modalMemberSearchResults.innerHTML = '';
    }

    function removeMemberFromModal(userId) {
        modalNewMemberIds = modalNewMemberIds.filter(id => id !== userId);
        renderSelectedMembers(modalSelectedMembers, modalNewMemberIds, removeMemberFromModal);
    }

    async function renderSelectedMembers(container, memberIds, onRemove) {
        container.innerHTML = '';
        for (const userId of memberIds) {
            const userDoc = await getDoc(doc(db, 'users', userId));
            if (userDoc.exists()) {
                const user = userDoc.data();
                const memberTag = document.createElement('span');
                memberTag.className = 'member-tag';
                memberTag.textContent = user.username;
                const removeBtn = document.createElement('button');
                removeBtn.textContent = 'x';
                removeBtn.onclick = () => onRemove(userId);
                memberTag.appendChild(removeBtn);
                container.appendChild(memberTag);
            }
        }
    }

    setupPage();
});
