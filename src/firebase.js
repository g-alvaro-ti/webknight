import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyB2vf5FZMi6lg2FdwSy4gUk2rKceV4zWeo",
    authDomain: "webknight.firebaseapp.com",
    projectId: "webknight",
    storageBucket: "webknight.firebasestorage.app",
    messagingSenderId: "782317252421",
    appId: "1:782317252421:web:c242e6bdabfb7bc50d982c",
    measurementId: "G-V48WRFPVM7"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);