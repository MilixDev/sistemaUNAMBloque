/**
 * firebase-config.js — Configuración de Firebase
 * IMPORTANTE: Reemplaza los valores con los de tu proyecto.
 * ControlBloque · UNAM
 */

const firebaseConfig = {
  apiKey:            "REEMPLAZA_CON_TU_API_KEY",
  authDomain:        "REEMPLAZA_CON_TU_PROJECT_ID.firebaseapp.com",
  projectId:         "REEMPLAZA_CON_TU_PROJECT_ID",
  storageBucket:     "REEMPLAZA_CON_TU_PROJECT_ID.appspot.com",
  messagingSenderId: "REEMPLAZA_CON_TU_SENDER_ID",
  appId:             "REEMPLAZA_CON_TU_APP_ID"
};

// Validar que está configurado
if (firebaseConfig.apiKey.startsWith('REEMPLAZA')) {
  console.warn(
    '[Firebase] ⚠ Configuración pendiente.\n' +
    'Edita js/firebase-config.js con los datos de tu proyecto Firebase.\n' +
    'Sigue las instrucciones en INSTRUCCIONES_FIREBASE.md'
  );
}

firebase.initializeApp(firebaseConfig);
