// Acceso seguro a localStorage y sessionStorage (evita crashes en Safari Privado, iframes o políticas estrictas)

export function safeLocalGet(key, fallback = null) {
  try {
    const val = window.localStorage.getItem(key);
    return val !== null ? val : fallback;
  } catch {
    return fallback;
  }
}

export function safeLocalSet(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
    return true;
  } catch {
    return false;
  }
}

export function safeSessionGet(key, fallback = null) {
  try {
    const val = window.sessionStorage.getItem(key);
    return val !== null ? val : fallback;
  } catch {
    return fallback;
  }
}

export function safeSessionSet(key, value) {
  try {
    window.sessionStorage.setItem(key, String(value));
    return true;
  } catch {
    return false;
  }
}
