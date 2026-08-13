(() => {
  "use strict";

  const DEFAULT_MODE = "abid";

  chrome.storage.sync.get({ notationMode: DEFAULT_MODE }, ({ notationMode }) => {
    const input = document.querySelector(`input[name="notation"][value="${notationMode}"]`);
    (input || document.querySelector(`input[name="notation"][value="${DEFAULT_MODE}"]`)).checked = true;
  });

  document.addEventListener("change", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.name !== "notation") return;
    chrome.storage.sync.set({ notationMode: target.value });
  });
})();
