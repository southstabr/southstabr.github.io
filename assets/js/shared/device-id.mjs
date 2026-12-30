const DEVICE_ID_STORAGE_KEY = "southstabr.device-id";

export function getOrCreateBrowserDeviceId(storage, cryptoApi) {
  try {
    const targetStorage=storage||(typeof window!=="undefined"?window.localStorage:null);
    const targetCrypto=cryptoApi||(typeof window!=="undefined"?window.crypto:null);
    if(!targetStorage||typeof targetCrypto?.getRandomValues!=="function")return "";
    let identifier=targetStorage.getItem(DEVICE_ID_STORAGE_KEY)||"";
    if(!/^[a-f0-9]{64}$/.test(identifier)){
      const bytes=new Uint8Array(32);
      targetCrypto.getRandomValues(bytes);
      identifier=Array.from(bytes,value=>value.toString(16).padStart(2,"0")).join("");
      targetStorage.setItem(DEVICE_ID_STORAGE_KEY,identifier);
    }
    return identifier;
  } catch {
    return "";
  }
}
