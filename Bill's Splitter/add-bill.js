import { app, auth, db } from './firebase-config.js';
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-auth.js";
import { collection, query, where, getDocs, doc, getDoc, writeBatch, serverTimestamp, onSnapshot, addDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-firestore.js";
import { RecurringBill, processRecurringBills } from './recurring-bills.js';
import { setupNotificationPanel, setupOtherNotificationsListener } from './shared-ui.js';

document.addEventListener('DOMContentLoaded', () => {

    let currentUser = null;

    // --- DOM Elements ---
    const logo = document.getElementById('logo');
    const billTypeSelection = document.getElementById('billTypeSelection');
    const oneTimeBillForm = document.getElementById('oneTimeBillForm');
    const groupBillForm = document.getElementById('groupBillForm');
    const recurringBillForm = document.getElementById('recurringBillForm');
    const backToSelectionBtn = document.getElementById('backToSelectionBtn');
    const backToSelectionBtnGroup = document.getElementById('backToSelectionBtnGroup');
    const backToSelectionBtnRecurring = document.getElementById('backToSelectionBtnRecurring');
    const friendSearchInput = document.getElementById('friendSearchInput');
    const friendSearchResults = document.getElementById('friendSearchResults');
    const selectedFriends = document.getElementById('selectedFriends');
    const billAmountInput = document.getElementById('billAmount');
    const groupSelect = document.getElementById('groupSelect');
    const recurringGroupSelect = document.getElementById('recurringGroupSelect');
    const groupBillAmountInput = document.getElementById('groupBillAmount');
    const recurringGroupBillAmountInput = document.getElementById('recurringGroupBillAmount');
    const recurringIncrementInput = document.getElementById('recurringIncrement');
    const debtsOwedList = document.getElementById('debtsOwedList');
    const splitEvenlyBtn = document.getElementById('split-evenly-btn');
    const splitUnevenlyBtn = document.getElementById('split-unevenly-btn');
    const unevenSplitDetails = document.getElementById('uneven-split-details');
    const oneTimeBillReferenceInput = document.getElementById('oneTimeBillReference');
    const groupBillReferenceInput = document.getElementById('groupBillReference');
    const recurringBillReferenceInput = document.getElementById('recurringBillReference');
    
    const notificationsPanel = document.getElementById('notificationsPanel');
    const closeNotifications = document.getElementById('closeNotifications');
    const overlay = document.getElementById('overlay');

    let selectedFriendIds = [];
    let splitMode = 'evenly';

    function setupPage() {
        onAuthStateChanged(auth, user => {
            if (user) {
                currentUser = user;
                loadUserGroups(user.uid);
                loadDebtsOwed(user.uid);
                setupNotificationPanel(user.uid);
                setupOtherNotificationsListener(user.uid);
                processRecurringBills(user.uid); // Pass user ID
            } else {
                window.location.href = 'index.html';
            }
        });

        if (billTypeSelection) {
            const oneTimeBillBtn = document.getElementById('oneTimeBillBtn');
            if(oneTimeBillBtn) oneTimeBillBtn.addEventListener('click', () => showForm(oneTimeBillForm));
            
            const groupBillBtn = document.getElementById('groupBillBtn');
            if(groupBillBtn) groupBillBtn.addEventListener('click', () => showForm(groupBillForm));

            const recurringBillBtn = document.getElementById('recurringBillBtn');
            if(recurringBillBtn) recurringBillBtn.addEventListener('click', () => showForm(recurringBillForm));
        }
        if (backToSelectionBtn) {
            backToSelectionBtn.addEventListener('click', showSelection);
        }
        if (backToSelectionBtnGroup) {
            backToSelectionBtnGroup.addEventListener('click', showSelection);
        }
        if (backToSelectionBtnRecurring) {
            backToSelectionBtnRecurring.addEventListener('click', showSelection);
        }
        if (friendSearchInput) {
            friendSearchInput.addEventListener('input', handleFriendSearch);
        }
        if (oneTimeBillForm) {
            oneTimeBillForm.addEventListener('submit', handleOneTimeBillSubmit);
        }
        if (groupBillForm) {
            groupBillForm.addEventListener('submit', handleGroupBillSubmit);
        }
        if (recurringBillForm) {
            recurringBillForm.addEventListener('submit', handleRecurringBillSubmit);
        }
        if (splitEvenlyBtn) {
            splitEvenlyBtn.addEventListener('click', () => toggleSplitMode('evenly'));
        }
        if (splitUnevenlyBtn) {
            splitUnevenlyBtn.addEventListener('click', () => toggleSplitMode('unevenly'));
        }
        if(billAmountInput){
            billAmountInput.addEventListener('input', updateRemainingAmount);
        }
        if(unevenSplitDetails){
            unevenSplitDetails.addEventListener('input', (e) => {
                if(e.target.classList.contains('uneven-amount')){
                    updateRemainingAmount();
                }
            });
        }
    }

    async function loadDebtsOwed(userId) {
        if (!debtsOwedList) return;
        const q = query(collection(db, "bills"), where("debtors", "array-contains", userId));
        const querySnapshot = await getDocs(q);

        debtsOwedList.innerHTML = '';
        let debtsFound = false;

        querySnapshot.forEach(doc => {
            const bill = { id: doc.id, ...doc.data() };
            const userDebt = bill.debts[userId];

            if (userDebt && !userDebt.isSettled) {
                debtsFound = true;
                const li = document.createElement('li');
                li.innerHTML = `You owe <strong>${bill.payerName || 'Someone'}</strong> $${userDebt.amountOwed.toFixed(2)} for \"${bill.description}\"`;
                li.setAttribute('data-bill-id', bill.id);

                const settleButton = document.createElement('button');
                settleButton.textContent = 'Settle';
                settleButton.className = 'btn-settle';
                settleButton.onclick = () => handleSettleDebt(bill.id, userId, li);

                li.appendChild(settleButton);
                debtsOwedList.appendChild(li);
            }
        });

        if (!debtsFound) {
            debtsOwedList.innerHTML = '<li>You have no outstanding debts.</li>';
        }
    }

    function showForm(formElement) {
        if (billTypeSelection) billTypeSelection.style.display = 'none';
        if (formElement) formElement.style.display = 'block';
    }

    function showSelection() {
        if (oneTimeBillForm) oneTimeBillForm.style.display = 'none';
        if (groupBillForm) groupBillForm.style.display = 'none';
        if (recurringBillForm) recurringBillForm.style.display = 'none';
        if (billTypeSelection) billTypeSelection.style.display = 'block';
    }

    function toggleSplitMode(mode) {
        splitMode = mode;
        if (mode === 'evenly') {
            if (splitEvenlyBtn) splitEvenlyBtn.classList.add('active');
            if (splitUnevenlyBtn) splitUnevenlyBtn.classList.remove('active');
            if (unevenSplitDetails) unevenSplitDetails.style.display = 'none';
        } else { // 'unevenly'
            if (splitEvenlyBtn) splitEvenlyBtn.classList.remove('active');
            if (splitUnevenlyBtn) splitUnevenlyBtn.classList.add('active');
            if (unevenSplitDetails) unevenSplitDetails.style.display = 'block';
            renderUnevenSplitDetails();
        }
    }

    async function renderUnevenSplitDetails() {
        if (!unevenSplitDetails || !currentUser) return;
        unevenSplitDetails.innerHTML = '';

        // Add input for the user's own share
        const selfContainer = document.createElement('div');
        selfContainer.className = 'uneven-split-item';
        selfContainer.innerHTML = `<label>Your share:</label><input type="number" class="uneven-amount" data-userid="${currentUser.uid}" placeholder="0.00">`;
        unevenSplitDetails.appendChild(selfContainer);

        for (const userId of selectedFriendIds) {
            const userDoc = await getDoc(doc(db, 'users', userId));
            if (userDoc.exists()) {
                const user = userDoc.data();
                const container = document.createElement('div');
                container.className = 'uneven-split-item';
                container.innerHTML = `<label>${user.username}'s share:</label><input type="number" class="uneven-amount" data-userid="${userId}" placeholder="0.00">`;
                unevenSplitDetails.appendChild(container);
            }
        }
        const remainingAmountEl = document.createElement('p');
        remainingAmountEl.id = 'remaining-amount';
        unevenSplitDetails.appendChild(remainingAmountEl);
        updateRemainingAmount();
    }

    function updateRemainingAmount() {
        const totalAmount = parseFloat(billAmountInput.value) || 0;
        const unevenAmountInputs = document.querySelectorAll('.uneven-amount');
        let currentTotal = 0;
        unevenAmountInputs.forEach(input => {
            currentTotal += parseFloat(input.value) || 0;
        });
        const remaining = totalAmount - currentTotal;
        const remainingEl = document.getElementById('remaining-amount');
        if (remainingEl) {
             remainingEl.textContent = `Remaining: £${remaining.toFixed(2)}`;
             if (remaining < 0) {
                remainingEl.style.color = 'red';
             } else {
                remainingEl.style.color = 'green';
             }
        }
    }

    async function handleFriendSearch(e) {
        const searchTerm = e.target.value.trim().toLowerCase();
        if (friendSearchResults) friendSearchResults.innerHTML = '';
        if (searchTerm.length < 2) return;

        const q = query(collection(db, "users"), where('username', '>=', searchTerm), where('username', '<=', searchTerm + '\uf8ff'));
        const snapshot = await getDocs(q);
        snapshot.forEach(doc => {
            const user = { id: doc.id, ...doc.data() };
            if (user.id !== currentUser.uid && !selectedFriendIds.includes(user.id)) {
                const resultItem = document.createElement('div');
                resultItem.textContent = user.username;
                resultItem.classList.add('user-search-result');
                resultItem.addEventListener('click', () => selectFriend(user));
                if (friendSearchResults) friendSearchResults.appendChild(resultItem);
            }
        });
    }

    function selectFriend(user) {
        if (!selectedFriendIds.includes(user.id)) {
            selectedFriendIds.push(user.id);
            renderSelectedFriends();
            if (splitMode === 'unevenly') {
                renderUnevenSplitDetails();
            }
        }
        if (friendSearchInput) friendSearchInput.value = '';
        if (friendSearchResults) friendSearchResults.innerHTML = '';
    }

    async function renderSelectedFriends() {
        if (!selectedFriends) return;
        selectedFriends.innerHTML = '';
        for (const userId of selectedFriendIds) {
            const userDoc = await getDoc(doc(db, 'users', userId));
            if (userDoc.exists()) {
                const user = userDoc.data();
                const friendTag = document.createElement('span');
                friendTag.className = 'member-tag';
                friendTag.textContent = user.username;
                const removeBtn = document.createElement('button');
                removeBtn.textContent = 'x';
                removeBtn.onclick = () => removeFriend(userId);
                friendTag.appendChild(removeBtn);
                selectedFriends.appendChild(friendTag);
            }
        }
    }

    function removeFriend(userId) {
        selectedFriendIds = selectedFriendIds.filter(id => id !== userId);
        renderSelectedFriends();
        if (splitMode === 'unevenly') {
            renderUnevenSplitDetails();
        }
    }

    async function handleOneTimeBillSubmit(e) {
        e.preventDefault();
        if (!billAmountInput || !currentUser) return;
        const totalAmount = parseFloat(billAmountInput.value);
        const description = oneTimeBillReferenceInput.value.trim();

        if (isNaN(totalAmount) || totalAmount <= 0) {
            alert('Please enter a valid total amount.');
            return;
        }

        const batch = writeBatch(db);
        const billRef = doc(collection(db, 'bills'));
        batch.set(billRef, {
            amount: totalAmount,
            createdBy: currentUser.uid,
            createdAt: serverTimestamp(),
            type: 'one-time',
            description: description,
            payerName: currentUser.displayName || 'A user'
        });

        if (splitMode === 'evenly') {
            if (selectedFriendIds.length === 0) {
                alert('Please select at least one friend to split with.');
                return;
            }
            const amountPerPerson = totalAmount / (selectedFriendIds.length + 1);

            selectedFriendIds.forEach(friendId => {
                const debtRef = doc(collection(db, 'debts'));
                batch.set(debtRef, {
                    billId: billRef.id,
                    debtorId: friendId,
                    payerId: currentUser.uid,
                    amount: amountPerPerson,
                    isPaid: false,
                    createdAt: serverTimestamp()
                });
            });

             try {
                await batch.commit();
                alert(`Bill added! Each of the ${selectedFriendIds.length} friends owes you £${amountPerPerson.toFixed(2)}.`);
             } catch (error) {
                 console.error("Error creating even split bill: ", error);
                 alert("Failed to create bill. Please try again.");
             }

        } else { // Uneven split
            const unevenAmountInputs = document.querySelectorAll('.uneven-amount');
            let debts = {};
            let sumOfShares = 0;
            let debtors = [];
            
            unevenAmountInputs.forEach(input => {
                const amount = parseFloat(input.value) || 0;
                const userId = input.dataset.userid;
                if (amount > 0) {
                    sumOfShares += amount;
                    if(userId !== currentUser.uid) {
                        debtors.push(userId);
                        debts[userId] = { amountOwed: amount, isSettled: false };
                    }
                }
            });
            
            if (Math.abs(sumOfShares - totalAmount) > 0.01) {
                alert(`The sum of shares (£${sumOfShares.toFixed(2)}) does not match the total bill amount (£${totalAmount.toFixed(2)}).`);
                return;
            }

            if (debtors.length === 0) {
                alert('Please assign a share to at least one other person.');
                return;
            }

            batch.update(billRef, { debts: debts, debtors: debtors });
            
            try {
                await batch.commit();
                alert(`Uneven bill added successfully!`);
            } catch (error) {
                console.error("Error creating uneven split bill: ", error);
                alert("Failed to create bill. Please try again.");
            }
        }
        
        if (oneTimeBillForm) oneTimeBillForm.reset();
        selectedFriendIds = [];
        renderSelectedFriends();
        toggleSplitMode('evenly');
        showSelection();
    }

    async function loadUserGroups(userId) {
        if (!groupSelect || !recurringGroupSelect) return;
        const q = query(collection(db, "groups"), where("members", "array-contains", userId));
        const querySnapshot = await getDocs(q);
        groupSelect.innerHTML = '<option value="">Select a Group</option>';
        recurringGroupSelect.innerHTML = '<option value="">Select a Group</option>';

        querySnapshot.forEach((doc) => {
            const group = { id: doc.id, ...doc.data() };
            const option = document.createElement('option');
            option.value = group.id;
            option.textContent = group.name;
            option.dataset.memberCount = group.members.length;

            groupSelect.appendChild(option.cloneNode(true));
            recurringGroupSelect.appendChild(option);
        });
    }

    async function handleGroupBillSubmit(e) {
        e.preventDefault();
        if (!groupSelect || !groupBillAmountInput || !currentUser) return;

        const groupId = groupSelect.value;
        const totalAmount = parseFloat(groupBillAmountInput.value);
        const description = groupBillReferenceInput.value.trim();
        const selectedOption = groupSelect.options[groupSelect.selectedIndex];
        const memberCount = selectedOption ? parseInt(selectedOption.dataset.memberCount) : 0;

        if (!groupId || isNaN(totalAmount) || totalAmount <= 0) {
            alert('Please select a group and enter a valid amount.');
            return;
        }

        const amountPerPerson = totalAmount / memberCount;
        const groupRef = doc(db, "groups", groupId);
        const groupSnap = await getDoc(groupRef);

        if (!groupSnap.exists()) {
            alert("Selected group not found!");
            return;
        }

        const groupData = groupSnap.data();
        const batch = writeBatch(db);

        const billRef = doc(collection(db, 'bills'));
        let debts = {};
        let debtors = [];
        groupData.members.forEach(memberId => {
            if (memberId !== currentUser.uid) {
                debtors.push(memberId);
                debts[memberId] = { amountOwed: amountPerPerson, isSettled: false };
            }
        });

        batch.set(billRef, {
            amount: totalAmount,
            createdBy: currentUser.uid,
            createdAt: serverTimestamp(),
            type: 'group',
            groupId: groupId,
            description: description,
            payerName: currentUser.displayName || 'A user',
            debts: debts,
            debtors: debtors,
        });

        try {
            await batch.commit();
            alert(`Group bill added! Each of the ${memberCount - 1} other members owes you £${amountPerPerson.toFixed(2)}.`);
            if(groupBillForm) groupBillForm.reset();
            showSelection();
        } catch (error) {
            console.error("Error creating group bill: ", error);
            alert("Failed to create group bill. Please try again.");
        }
    }

    async function handleRecurringBillSubmit(e) {
        e.preventDefault();
        if (!recurringGroupSelect || !recurringGroupBillAmountInput || !recurringIncrementInput || !currentUser) return;

        const groupId = recurringGroupSelect.value;
        const totalAmount = parseFloat(recurringGroupBillAmountInput.value);
        const increment = recurringIncrementInput.value;
        const description = recurringBillReferenceInput.value.trim();

        if (!groupId || isNaN(totalAmount) || totalAmount <= 0) {
            alert('Please select a group and enter a valid amount.');
            return;
        }

        const recurringBill = new RecurringBill(groupId, totalAmount, increment, currentUser.uid, description);

        try {
            await addDoc(collection(db, 'recurringBills'), {
                ...Object.fromEntries(Object.entries(recurringBill))
            });
            alert('Recurring bill created successfully!');
            if (recurringBillForm) recurringBillForm.reset();
            showSelection();
        } catch (error) {
            console.error("Error creating recurring bill: ", error);
            alert("Failed to create recurring bill. Please try again.");
        }
    }
    
    async function handleSettleDebt(billId, userId, listItemElement) {
        const billRef = doc(db, 'bills', billId);
        try {
            const updatePath = `debts.${userId}.isSettled`;
            await updateDoc(billRef, {
                [updatePath]: true
            });

            alert('A notification has been sent to the user to confirm payment.');
            listItemElement.remove();

            const billDoc = await getDoc(billRef);
            if (billDoc.exists()) {
                const billData = billDoc.data();
                const allSettled = Object.values(billData.debts).every(debt => debt.isSettled);
                if (allSettled) {
                    await updateDoc(billRef, {
                        status: 'completed'
                    });
                }
            }

        } catch (error) {
            console.error("Error settling debt: ", error);
            alert('Failed to settle debt. Please try again.');
        }
    }

    setupPage();
});