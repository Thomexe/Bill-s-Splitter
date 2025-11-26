import { app, auth, db } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-auth.js";
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  getDoc,
  writeBatch,
  serverTimestamp,
  onSnapshot,
  addDoc,
  updateDoc,
} from "https://www.gstatic.com/firebasejs/10.9.0/firebase-firestore.js";

document.addEventListener("DOMContentLoaded", () => {
  let currentUser = null;

  // --- DOM Elements ---
  const debtsOwedList = document.getElementById("debtsOwedList");
  const debtsToYouList = document.getElementById("debtsToYouList");
  const recentPaymentsList = document.getElementById("recentPaymentsList");
  const totalReceivedAmount = document.getElementById("totalReceivedAmount");
  const otherNotificationsList = document.getElementById(
    "otherNotificationsList",
  );

  function setupPage() {
    onAuthStateChanged(auth, (user) => {
      if (user) {
        currentUser = user;
        setupNotificationListeners(user.uid);
      } else {
        window.location.href = "index.html";
      }
    });
  }

  async function handleMarkAsPaid(e) {
    if (!e.target.classList.contains("btn-settle")) return;

    const debtId = e.target.dataset.id;
    const payerId = e.target.dataset.payer;
    const debtorId = e.target.dataset.debtor;

    if (!debtId || !payerId || !debtorId) {
      console.error("Missing data for marking debt as paid.");
      alert("Could not update payment status. Please try again.");
      return;
    }

    const debtRef = doc(db, "debts", debtId);
    const notificationRef = collection(db, "notifications");

    try {
      // Use a batch write to ensure atomicity
      const batch = writeBatch(db);

      // Mark the debt as paid
      batch.update(debtRef, { isPaid: true });

      // Create a notification for the user who paid
      batch.set(doc(notificationRef), {
        userId: debtorId,
        message: `Your payment to ${currentUser.displayName || "your friend"} has been confirmed.`,
        timestamp: serverTimestamp(),
      });
      
      await batch.commit();

      // Remove the item from the UI
      e.target.closest("li").remove();
      
      // We don't show an alert here because the UI update and notification is sufficient

    } catch (error) {
      console.error("Error marking debt as paid:", error);
      alert("There was an error while updating the payment status.");
    }
  }

  function setupNotificationListeners(userId) {
    // --- Debts YOU OWE ---
    const debtsOwedQuery = query(
      collection(db, "debts"),
      where("debtorId", "==", userId),
      where("isPaid", "==", false),
    );
    onSnapshot(debtsOwedQuery, async (snapshot) => {
      const debtsOwed = [];
      for (const debtDoc of snapshot.docs) {
        const debt = { id: debtDoc.id, ...debtDoc.data() };
        const billSnap = await getDoc(doc(db, "bills", debt.billId));
        const payerSnap = await getDoc(doc(db, "users", debt.payerId));

        if (payerSnap.exists()) {
          const payer = payerSnap.data();
          const bill = billSnap.data();
          debtsOwed.push({ ...debt, payer, bill });
        }
      }
      renderDebts(debtsOwed, "owed");
    });

    // --- Debts OWED TO YOU ---
    const debtsToYouQuery = query(
      collection(db, "debts"),
      where("payerId", "==", userId),
      where("isPaid", "==", false),
    );
    onSnapshot(debtsToYouQuery, async (snapshot) => {
      const debtsToYou = [];
      for (const debtDoc of snapshot.docs) {
        const debt = { id: debtDoc.id, ...debtDoc.data() };
        const billSnap = await getDoc(doc(db, "bills", debt.billId));
        const debtorSnap = await getDoc(doc(db, "users", debt.debtorId));

        if (debtorSnap.exists()) {
          const debtor = debtorSnap.data();
          const bill = billSnap.data();
          debtsToYou.push({ ...debt, debtor, bill });
        }
      }
      renderDebts(debtsToYou, "to_you");
    });

    // --- Payments RECEIVED ---
    const paymentsReceivedQuery = query(
      collection(db, "debts"),
      where("payerId", "==", userId),
      where("isPaid", "==", true),
    );
    onSnapshot(paymentsReceivedQuery, async (snapshot) => {
      let totalReceived = 0;
      const payments = [];
      for (const debtDoc of snapshot.docs) {
        const debt = { id: debtDoc.id, ...debtDoc.data() };
        const userSnap = await getDoc(doc(db, "users", debt.debtorId));
        const user = userSnap.exists() ? userSnap.data() : { name: "Unknown" };
        totalReceived += debt.amount;
        payments.push({ ...debt, user });
      }
      renderPaymentsReceived(payments, totalReceived);
    });

    // --- Other Notifications ---
    const notificationsQuery = query(
      collection(db, "notifications"),
      where("userId", "==", userId),
    );
    onSnapshot(notificationsQuery, (snapshot) => {
      const notifications = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      renderOtherNotifications(notifications);
    });
    
    // Add event listeners for the new buttons
    if (debtsOwedList) {
        debtsOwedList.addEventListener('click', handleMarkAsPaid);
    }
  }

  function renderDebts(debts, type) {
    const listElement = type === "owed" ? debtsOwedList : debtsToYouList;
    if (!listElement) return;

    listElement.innerHTML = "";
    if (debts.length === 0) {
      listElement.innerHTML = `<li>No current debts ${type === 'owed' ? 'owed.' : 'to you.'}</li>`;
      return;
    }

    debts.sort((a, b) => b.createdAt.seconds - a.createdAt.seconds);

    debts.forEach((debt) => {
      const li = document.createElement("li");
      const description = debt.bill?.description ? ` for "${debt.bill.description}"` : '';
      
      if (type === "owed") {
        li.innerHTML = `You owe <strong>${debt.payer.name || debt.payer.username}</strong> £${debt.amount.toFixed(2)}${description} <button class="btn-settle" data-id="${debt.id}" data-payer="${debt.payerId}" data-debtor="${debt.debtorId}">Mark as Paid</button>`;
      } else { // 'to_you'
        li.innerHTML = `<strong>${debt.debtor.name || debt.debtor.username}</strong> owes you £${debt.amount.toFixed(2)}${description}`;
      }
      
      listElement.appendChild(li);
    });
  }

  function renderPaymentsReceived(payments, total) {
    if (!recentPaymentsList || !totalReceivedAmount) return;

    recentPaymentsList.innerHTML = "";
    if (payments.length === 0) {
      recentPaymentsList.innerHTML = "<li>No payments received yet.</li>";
    } else {
      payments.sort((a, b) => b.createdAt.seconds - a.createdAt.seconds);
      payments.forEach((payment) => {
        const li = document.createElement("li");
        li.innerHTML = `<strong>${payment.user.name || payment.user.username}</strong> paid you £${payment.amount.toFixed(2)}`;
        recentPaymentsList.appendChild(li);
      });
    }
    totalReceivedAmount.textContent = `£${total.toFixed(2)}`;
  }

  function renderOtherNotifications(notifications) {
    if (!otherNotificationsList) return;
    otherNotificationsList.innerHTML = "";
    if (notifications.length === 0) {
      otherNotificationsList.innerHTML = "<li>No new notifications.</li>";
    } else {
      notifications.sort((a, b) => b.timestamp.seconds - a.timestamp.seconds);
      notifications.forEach((n) => {
        const li = document.createElement("li");
        li.textContent = n.message;
        otherNotificationsList.appendChild(li);
      });
    }
  }

  setupPage();
});
