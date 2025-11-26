import { db } from './firebase-config.js';
import { collection, addDoc, getDocs, query, where, doc, updateDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-firestore.js";

class RecurringBill {
    constructor(groupId, amount, increment, createdBy, description = '') {
        this.groupId = groupId;
        this.amount = amount;
        this.increment = increment; // 'weekly', '4weekly', 'monthly'
        this.createdBy = createdBy;
        this.description = description;
        this.createdAt = serverTimestamp();
        this.lastProcessed = new Date();
        this.nextDueDate = this.calculateNextDueDate(new Date());
    }

    calculateNextDueDate(startDate) {
        const date = new Date(startDate);
        switch (this.increment) {
            case 'weekly':
                date.setDate(date.getDate() + 7);
                break;
            case '4weekly':
                date.setDate(date.getDate() + 28);
                break;
            case 'monthly':
                const d = date.getDate();
                date.setMonth(date.getMonth() + 1);
                if (date.getDate() !== d) {
                    date.setDate(0);
                }
                break;
        }
        return date;
    }
}

async function processRecurringBills(userId) {
    if (!userId) return;
    const now = new Date();
    const recurringBillsRef = collection(db, 'recurringBills');
    const q = query(recurringBillsRef, 
                        where('createdBy', '==', userId), 
                        where('nextDueDate', '<=', now));

    try {
        const querySnapshot = await getDocs(q);
        for (const billDoc of querySnapshot.docs) {
            const recurringBill = billDoc.data();
            const lastProcessed = recurringBill.lastProcessed.toDate();
            let nextDueDate = recurringBill.nextDueDate.toDate();

            while (nextDueDate <= now) {
                // Create a new bill instance
                await addDoc(collection(db, 'bills'), {
                    groupId: recurringBill.groupId,
                    amount: recurringBill.amount,
                    createdAt: serverTimestamp(),
                    createdBy: recurringBill.createdBy,
                    description: recurringBill.description || `Recurring Bill - ${new Date().toLocaleDateString()}`,
                    isRecurring: true
                });

                // Calculate the next due date from the *previous* nextDueDate
                const newNextDueDate = new RecurringBill(
                    recurringBill.groupId,
                    recurringBill.amount,
                    recurringBill.increment,
                    recurringBill.createdBy,
                    recurringBill.description
                ).calculateNextDueDate(nextDueDate);

                nextDueDate = newNextDueDate;
            }

            // Update the recurring bill with the new next due date and last processed date
            await updateDoc(doc(db, 'recurringBills', billDoc.id), {
                nextDueDate: nextDueDate,
                lastProcessed: now
            });
        }
    } catch (error) {
        console.error("Error processing recurring bills: ", error);
    }
}

export { RecurringBill, processRecurringBills };