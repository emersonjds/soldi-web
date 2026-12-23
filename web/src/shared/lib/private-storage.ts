export const SIMULATIONS_PREFIX = "soldi:simulations:";
export const LAST_CATEGORY_PREFIX = "soldi:last-category:";

const PRIVATE_PREFIXES = [SIMULATIONS_PREFIX, LAST_CATEGORY_PREFIX];

/** What a person leaves in this browser, for every account. Storage throws when the browser blocks site data. */
export const clearPrivateStorage = () => {
  try {
    for (const key of Object.keys(localStorage))
      if (PRIVATE_PREFIXES.some((prefix) => key.startsWith(prefix))) localStorage.removeItem(key);
  } catch {
    return;
  }
};
