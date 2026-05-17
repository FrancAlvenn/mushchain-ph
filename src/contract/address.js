// src/contract/address.js
// The deploy script writes address.json automatically.
// If you prefer env vars, set VITE_CONTRACT_ADDRESS in .env
import addressJson from "./address.json";

export const ADDRESS =
  import.meta.env.VITE_CONTRACT_ADDRESS || addressJson.address;
