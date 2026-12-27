import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

const firebaseConfig = {
    apiKey: "AIzaSyBMqYqOGMOnClB9fMeDl6l8G2NMBjl95IE",
    authDomain: "apollo1202.firebaseapp.com",
    databaseURL: "https://apollo1202-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "apollo1202",
    storageBucket: "apollo1202.firebasestorage.app",
    messagingSenderId: "148230148273",
    appId: "1:148230148273:web:077a0899d8e72c852e1290"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const auth = getAuth(app);

const ADMIN_UID = "guNVKHvMyNgR4l7BBt1bUjNlvRJ3";

export { app, db, auth, ADMIN_UID };

console.log("Apollo1202 Firebase initialized!");
