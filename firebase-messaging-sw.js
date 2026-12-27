/* Penerima FCM. Cache PWA kekal dalam service-worker.js. */
importScripts("https://www.gstatic.com/firebasejs/12.0.0/firebase-app-compat.js",
  "https://www.gstatic.com/firebasejs/12.0.0/firebase-messaging-compat.js");
firebase.initializeApp({

    apiKey: "AIzaSyC2sxKr8MaTkUbnx884-A51FStR3H0ScGg",

    authDomain: "egerak-ptiskbb.firebaseapp.com",

    projectId: "egerak-ptiskbb",

    storageBucket: "egerak-ptiskbb.firebasestorage.app",

    messagingSenderId: "169403078334",

    appId: "1:169403078334:web:b9838e091da5a3d1aef0ef"

});
firebase.messaging();
