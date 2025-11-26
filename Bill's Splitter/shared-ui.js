import { collection, query, where, onSnapshot, getDoc, doc } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-firestore.js";
import { db } from './firebase-config.js';

document.addEventListener('DOMContentLoaded', () => {
    const logo = document.getElementById('logo');
    const notificationsPanel = document.getElementById('notificationsPanel');
    const closeNotifications = document.getElementById('closeNotifications');
    const overlay = document.getElementById('overlay');

    const openPanel = () => {
        if (notificationsPanel && overlay) {
            notificationsPanel.classList.add('open');
            overlay.classList.add('visible');
        }
    };

    const closePanel = () => {
        if (notificationsPanel && overlay) {
            notificationsPanel.classList.remove('open');
            overlay.classList.remove('visible');
        }
    };

    if (logo) {
        logo.addEventListener('click', openPanel);
    }

    if (closeNotifications) {
        closeNotifications.addEventListener('click', closePanel);
    }

    if (overlay) {
        overlay.addEventListener('click', closePanel);
    }
});

export function setupNotificationPanel(userId) {
    const recentPaymentsList = document.getElementById('recentPaymentsList');
    const totalReceivedAmount = document.getElementById('totalReceivedAmount');
    if (!recentPaymentsList || !totalReceivedAmount) return;
    const paymentsReceivedQuery = query(collection(db, "debts"), where("payerId", "==", userId), where("isPaid", "==", true));
    onSnapshot(paymentsReceivedQuery, async (snapshot) => {
        let totalReceived = 0;
        const payments = [];
        for (const debtDoc of snapshot.docs) {
            const debt = { id: debtDoc.id, ...debtDoc.data() };
            const userSnap = await getDoc(doc(db, 'users', debt.debtorId));
            if (userSnap.exists()) {
                const user = userSnap.data();
                totalReceived += debt.amount;
                payments.push({ ...debt, user });
            }
        }
        renderPaymentsReceived(payments, totalReceived);
    });
}

function renderPaymentsReceived(payments, total) {
    const recentPaymentsList = document.getElementById('recentPaymentsList');
    const totalReceivedAmount = document.getElementById('totalReceivedAmount');
    if (!recentPaymentsList || !totalReceivedAmount) return;
    recentPaymentsList.innerHTML = '';
    if (payments.length === 0) {
        recentPaymentsList.innerHTML = '<li>No payments received yet.</li>';
    } else {
        payments.sort((a, b) => b.createdAt.seconds - a.createdAt.seconds);
        payments.forEach(payment => {
            const li = document.createElement('li');
            li.innerHTML = `<strong>${payment.user.name || payment.user.username}</strong> paid you £${payment.amount.toFixed(2)}`;
            recentPaymentsList.appendChild(li);
        });
    }
    totalReceivedAmount.textContent = `£${total.toFixed(2)}`;
}

export function setupOtherNotificationsListener(userId) {
    const otherNotificationsList = document.getElementById('otherNotificationsList');
    if (!otherNotificationsList) return;
    const notificationsQuery = query(collection(db, "notifications"), where("userId", "==", userId));
    onSnapshot(notificationsQuery, (snapshot) => {
        const notifications = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        renderOtherNotifications(notifications);
    });
}

function renderOtherNotifications(notifications) {
    const otherNotificationsList = document.getElementById('otherNotificationsList');
    if (!otherNotificationsList) return;
    otherNotificationsList.innerHTML = '';
    if (notifications.length === 0) {
        otherNotificationsList.innerHTML = '<li>No new notifications.</li>';
    } else {
        notifications.sort((a, b) => b.timestamp.seconds - a.timestamp.seconds);
        notifications.forEach(n => {
            const li = document.createElement('li');
            li.textContent = n.message;
            otherNotificationsList.appendChild(li);
        });
    }
}
