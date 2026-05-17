// src/hooks/useContract.js
// ─────────────────────────────────────────────────────────────
//  MushChain PH — ethers.js contract hook
//  Every read/write to the blockchain goes through here.
//  The React UI never calls ethers directly — it calls this hook.
// ─────────────────────────────────────────────────────────────

import { useState, useEffect, useCallback, useRef } from "react";
import { BrowserProvider, Contract } from "ethers";
import ABI from "../contract/abi.json";
import { ADDRESS } from "../contract/address";

// ── Enum mirrors (must match MushChainPH.sol exactly) ────────
export const Role        = { None:0, Admin:1, Farmer:2, Trader:3, Transporter:4, Vendor:5 };
export const BatchStatus = { Registered:0, TransferredToTrader:1, InTransit:2, Delivered:3 };
export const Variety     = { Oyster:0, Shiitake:1, Button:2, Reishi:3, LionsMane:4 };
export const Condition   = { Fresh:0, Good:1, Fair:2, Damaged:3 };

export const ROLE_NAMES      = { 0:"None", 1:"Admin", 2:"Farmer", 3:"Trader", 4:"Transporter", 5:"Vendor" };
export const VARIETY_NAMES   = { 0:"Oyster (Pleurotus ostreatus)", 1:"Shiitake (Lentinula edodes)", 2:"Button (Agaricus bisporus)", 3:"Reishi", 4:"Lion's Mane" };
export const STATUS_NAMES    = { 0:"Registered (At Farm)", 1:"Transferred to Trader", 2:"In Transit", 3:"Delivered — Chain of Custody Closed" };
export const CONDITION_NAMES = { 0:"Fresh", 1:"Good", 2:"Fair", 3:"Damaged" };

// Frontend-only fallback map for known MetaMask / Hardhat accounts.
// If a connected wallet matches one of these addresses, the UI can still
// show the expected role even when on-chain participant data is missing.
const STATIC_ACCOUNT_PROFILES = {
  "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266": {
    fullName: "Admin",
    role: Role.Admin,
    roleName: "Admin",
    organization: "MushChain PH / PAMSG",
    barangay: "Bocaue",
    municipality: "Bocaue, Bulacan",
    isActive: true,
  },
  // "0x70997970c51812dc3a010c7d01b50e0d17dc79c8": {
  //   fullName: "Farmer Account",
  //   role: Role.Farmer,
  //   roleName: "Farmer",
  //   organization: "",
  //   barangay: "",
  //   municipality: "",
  //   isActive: true,
  // },
  // "0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc": {
  //   fullName: "Trader Account",
  //   role: Role.Trader,
  //   roleName: "Trader",
  //   organization: "",
  //   barangay: "",
  //   municipality: "",
  //   isActive: true,
  // },
  // "0x90f79bf6eb2c4f870365e785982e1f101e93b906": {
  //   fullName: "Transporter Account",
  //   role: Role.Transporter,
  //   roleName: "Transporter",
  //   organization: "",
  //   barangay: "",
  //   municipality: "",
  //   isActive: true,
  // },
  // "0x15d34aaf54267db7d7c367839aaf71a00a2c6a65": {
  //   fullName: "Vendor Account",
  //   role: Role.Vendor,
  //   roleName: "Vendor",
  //   organization: "",
  //   barangay: "",
  //   municipality: "",
  //   isActive: true,
  // },
};

// ─────────────────────────────────────────────────────────────
//  Main hook
// ─────────────────────────────────────────────────────────────
export function useContract() {
  const [provider,    setProvider]    = useState(null);
  const [signer,      setSigner]      = useState(null);
  const [contract,    setContract]    = useState(null);    // write-enabled instance
  const [readContract,setReadContract]= useState(null);    // read-only instance (no signer needed)
  const [account,     setAccount]     = useState(null);
  const [chainId,     setChainId]     = useState(null);
  const [connected,   setConnected]   = useState(false);
  const [loading,     setLoading]     = useState(false);
  const [error,       setError]       = useState(null);
  const [participant, setParticipant] = useState(null);    // current wallet's on-chain profile
  const listenerRef = useRef(null);

  // ── Refresh trigger (bumps a counter → components re-query) ─
  const [refreshKey, setRefreshKey] = useState(0);
  const triggerRefresh = useCallback(() => setRefreshKey(k => k + 1), []);

  // ── Connect / sync MetaMask ──────────────────────────────
  const syncWallet = useCallback(async (requestAccess = false, selectedAccount = null) => {
    if (!window.ethereum) {
      setError("MetaMask not found. Install MetaMask and connect to localhost:8545 (Chain ID 31337).");
      return;
    }
    try {
      setLoading(true);
      setError(null);

      const _provider = new BrowserProvider(window.ethereum);
      const accounts = requestAccess
        ? await _provider.send("eth_requestAccounts", [])
        : await _provider.send("eth_accounts", []);
      const _account = selectedAccount || accounts?.[0] || null;

      if (!_account) {
        listenerRef.current?.removeAllListeners();
        setProvider(_provider);
        setSigner(null);
        setContract(null);
        setReadContract(null);
        setAccount(null);
        setParticipant(null);
        setConnected(false);
        setChainId(null);
        setLoading(false);
        return;
      }

      const _signer  = await _provider.getSigner(_account);
      const _network = await _provider.getNetwork();

      const _contract     = new Contract(ADDRESS, ABI, _signer);
      const _readContract = new Contract(ADDRESS, ABI, _provider);

      listenerRef.current?.removeAllListeners();
      setProvider(_provider);
      setSigner(_signer);
      setContract(_contract);
      setReadContract(_readContract);
      setAccount(_account);
      setChainId(Number(_network.chainId));
      setConnected(true);

      // Subscribe to all contract events — UI re-fetches on any event
      _contract.on("BatchMinted",          () => triggerRefresh());
      _contract.on("OwnershipTransferred", () => triggerRefresh());
      _contract.on("ShipmentLogged",       () => triggerRefresh());
      _contract.on("DeliveryConfirmed",    () => triggerRefresh());
      _contract.on("ParticipantRegistered",() => triggerRefresh());
      _contract.on("AuditEntryAdded",      () => triggerRefresh());

      listenerRef.current = _contract;
      setLoading(false);
    } catch (e) {
      setError(e.message || "Connection failed.");
      setLoading(false);
    }
  }, [triggerRefresh]);

  const connect = useCallback(() => syncWallet(true), [syncWallet]);

  // Re-sync on account/chain change
  useEffect(() => {
    if (!window.ethereum) return;
    const onAccountsChange = (accounts) => syncWallet(false, accounts?.[0] || null);
    const onChainChange    = () => window.location.reload();
    window.ethereum.on("accountsChanged", onAccountsChange);
    window.ethereum.on("chainChanged",    onChainChange);
    return () => {
      window.ethereum.removeListener("accountsChanged", onAccountsChange);
      window.ethereum.removeListener("chainChanged",    onChainChange);
      listenerRef.current?.removeAllListeners();
    };
  }, [syncWallet]);

  // ── Fetch current wallet's participant profile ────────────
  useEffect(() => {
    if (!readContract || !account) return;
    readContract.getParticipant(account)
      .then(p => setParticipant(resolveParticipantProfile(account, {
        fullName:     p[0],
        role:         Number(p[1]) || resolveRoleFromName(p[1]),
        roleName:     p[1],
        organization: p[2],
        barangay:     p[3],
        municipality: p[4],
        isActive:     p[5],
        registeredAt: Number(p[6]),
      })))
      .catch(() => setParticipant(null));
  }, [readContract, account, refreshKey]);

  // ─────────────────────────────────────────────────────────
  //  WRITE FUNCTIONS
  //  Each wraps the ethers call: waits for tx, then triggers
  //  a UI refresh. Errors are surfaced as thrown strings so
  //  the UI can display them in a flash notification.
  // ─────────────────────────────────────────────────────────

  const registerParticipant = useCallback(async (wallet, fullName, role, organization, barangay, municipality) => {
    const tx = await contract.registerParticipant(wallet, fullName, role, organization, barangay, municipality);
    await tx.wait();
    triggerRefresh();
  }, [contract, triggerRefresh]);

  const registerBatch = useCallback(async (variety, quantityKg, farmName, barangay, municipality, growingNotes) => {
    const tx = await contract.registerBatch(variety, quantityKg, farmName, barangay, municipality, growingNotes);
    const receipt = await tx.wait();
    triggerRefresh();
    // Parse the BatchMinted event to return the new batchId
    const iface = contract.interface;
    for (const log of receipt.logs) {
      try {
        const parsed = iface.parseLog(log);
        if (parsed?.name === "BatchMinted") return Number(parsed.args.batchId);
      } catch {}
    }
    return null;
  }, [contract, triggerRefresh]);

  const transferToTrader = useCallback(async (batchId, trader, pricePerKg, notes) => {
    const tx = await contract.transferToTrader(batchId, trader, pricePerKg, notes);
    await tx.wait();
    triggerRefresh();
  }, [contract, triggerRefresh]);

  const logShipment = useCallback(async (batchId, vehiclePlate, departurePoint, destination, estimatedHours, conditionNotes) => {
    const tx = await contract.logShipment(batchId, vehiclePlate, departurePoint, destination, estimatedHours, conditionNotes);
    await tx.wait();
    triggerRefresh();
  }, [contract, triggerRefresh]);

  const confirmDelivery = useCallback(async (batchId, quantityReceived, condition, discrepancyNotes) => {
    const tx = await contract.confirmDelivery(batchId, quantityReceived, condition, discrepancyNotes);
    await tx.wait();
    triggerRefresh();
  }, [contract, triggerRefresh]);

  const deactivateParticipant = useCallback(async (wallet) => {
    const tx = await contract.deactivateParticipant(wallet);
    await tx.wait();
    triggerRefresh();
  }, [contract, triggerRefresh]);

  // ─────────────────────────────────────────────────────────
  //  READ FUNCTIONS
  //  These call the contract's view functions directly.
  //  Returns plain JS objects, not BigInt-heavy ethers tuples.
  // ─────────────────────────────────────────────────────────

  const getAllBatches = useCallback(async () => {
    if (!readContract) return [];
    const ids = await readContract.getAllBatches();
    const batches = await Promise.all(ids.map(async (id) => {
      const b = await readContract.batches(id);
      return {
        batchId:          Number(b.batchId),
        batchCode:        b.batchCode,
        variety:          Number(b.variety),
        quantityKg:       Number(b.quantityKg),
        harvestTimestamp: Number(b.harvestTimestamp),
        farmer:           b.farmer,
        farmName:         b.farmName,
        barangay:         b.barangay,
        municipality:     b.municipality,
        growingNotes:     b.growingNotes,
        status:           Number(b.status),
        currentOwner:     b.currentOwner,
        mintedAt:         Number(b.mintedAt),
      };
    }));
    return batches;
  }, [readContract, refreshKey]);

  const getProvenance = useCallback(async (batchId) => {
    if (!readContract) return null;
    const p = await readContract.getProvenance(batchId);
    return {
      batchCode:       p[0],
      variety:         p[1],
      quantityKg:      Number(p[2]),
      farmName:        p[3],
      location:        p[4],
      statusLabel:     p[5],
      farmer:          p[6],
      currentOwner:    p[7],
      harvestTimestamp:Number(p[8]),
      mintedAt:        Number(p[9]),
    };
  }, [readContract]);

  const getTransferRecord = useCallback(async (batchId) => {
    if (!readContract) return null;
    try {
      const t = await readContract.getTransferRecord(batchId);
      return {
        fromParticipant:  t[0],
        toParticipant:    t[1],
        agreedPricePerKg: Number(t[2]),
        quantityKg:       Number(t[3]),
        transferredAt:    Number(t[4]),
        notes:            t[5],
      };
    } catch { return null; }
  }, [readContract]);

  const getShipmentRecord = useCallback(async (batchId) => {
    if (!readContract) return null;
    try {
      const s = await readContract.getShipmentRecord(batchId);
      return {
        transporter:      s[0],
        vehiclePlate:     s[1],
        departurePoint:   s[2],
        destination:      s[3],
        departureTime:    Number(s[4]),
        estimatedArrival: Number(s[5]),
        conditionNotes:   s[6],
        isDelivered:      s[7],
      };
    } catch { return null; }
  }, [readContract]);

  const getDeliveryRecord = useCallback(async (batchId) => {
    if (!readContract) return null;
    try {
      const d = await readContract.getDeliveryRecord(batchId);
      return {
        vendor:           d[0],
        quantityReceived: Number(d[1]),
        condition:        d[2],
        discrepancyNotes: d[3],
        confirmedAt:      Number(d[4]),
      };
    } catch { return null; }
  }, [readContract]);

  const getBatchAuditTrail = useCallback(async (batchId) => {
    if (!readContract) return [];
    try {
      const result = await readContract.getBatchAuditTrail(batchId);
      // Returns 6 parallel arrays: entryIds, actions, actors, actorRoles, details, timestamps
      const [entryIds, actions, actors, actorRoles, details, timestamps] = result;
      return entryIds.map((id, i) => ({
        entryId:   Number(id),
        action:    actions[i],
        actor:     actors[i],
        actorRole: actorRoles[i],
        details:   details[i],
        timestamp: Number(timestamps[i]),
      }));
    } catch { return []; }
  }, [readContract]);

  const getAuditReport = useCallback(async (batchId) => {
    if (!readContract) return "";
    try { return await readContract.getAuditReport(batchId); }
    catch { return ""; }
  }, [readContract]);

  const getParticipant = useCallback(async (wallet) => {
    if (!readContract) return null;
    try {
      const p = await readContract.getParticipant(wallet);
      return resolveParticipantProfile(wallet, {
        fullName:     p[0],
        role:         resolveRoleFromName(p[1]),
        roleName:     p[1],
        organization: p[2],
        barangay:     p[3],
        municipality: p[4],
        isActive:     p[5],
        registeredAt: Number(p[6]),
      });
    } catch { return null; }
  }, [readContract]);

  const getAllRegisteredParticipants = useCallback(async (knownAddresses) => {
    if (!readContract || !knownAddresses?.length) return [];
    const results = await Promise.all(
      knownAddresses.map(addr => getParticipant(addr).then(p => p ? { ...p, wallet: addr } : null))
    );
    return results.filter(Boolean).filter(p => p.role !== 0);
  }, [readContract, getParticipant]);

  const getBatchStatus = useCallback(async (batchId) => {
    if (!readContract) return "";
    try { return await readContract.getBatchStatus(batchId); }
    catch { return ""; }
  }, [readContract]);

  return {
    // State
    account, chainId, connected, loading, error, participant, refreshKey,
    // Connection
    connect,
    // Write
    registerParticipant, registerBatch, transferToTrader,
    logShipment, confirmDelivery, deactivateParticipant,
    // Read
    getAllBatches, getProvenance, getTransferRecord, getShipmentRecord,
    getDeliveryRecord, getBatchAuditTrail, getAuditReport,
    getParticipant, getAllRegisteredParticipants, getBatchStatus,
    // Refresh
    triggerRefresh,
  };
}

// ── Helpers ───────────────────────────────────────────────────
function resolveRoleFromName(nameOrNumber) {
  if (typeof nameOrNumber === "number") return nameOrNumber;
  const map = { None:0, Admin:1, Farmer:2, Trader:3, Transporter:4, Vendor:5 };
  return map[nameOrNumber] ?? 0;
}

function resolveParticipantProfile(wallet, onChainProfile = null) {
  const staticProfile = wallet ? STATIC_ACCOUNT_PROFILES[wallet.toLowerCase()] : null;

  if (!onChainProfile) return staticProfile ?? null;
  if (!staticProfile) return onChainProfile;

  return {
    ...onChainProfile,
    fullName: onChainProfile.fullName || staticProfile.fullName,
    role: onChainProfile.role === Role.None ? staticProfile.role : onChainProfile.role,
    roleName: onChainProfile.roleName === "None" ? staticProfile.roleName : (onChainProfile.roleName || staticProfile.roleName),
    organization: onChainProfile.organization || staticProfile.organization,
    barangay: onChainProfile.barangay || staticProfile.barangay,
    municipality: onChainProfile.municipality || staticProfile.municipality,
    isActive: onChainProfile.role === Role.None ? staticProfile.isActive : onChainProfile.isActive,
  };
}

export function shortAddr(addr) {
  if (!addr) return "";
  return addr.slice(0, 6) + "..." + addr.slice(-4);
}

export function fmtTime(ts) {
  if (!ts) return "—";
  return new Date(ts * 1000).toLocaleString("en-PH", {
    year:"numeric", month:"short", day:"numeric",
    hour:"2-digit", minute:"2-digit", second:"2-digit"
  });
}

export function parseContractError(e) {
  // Extracts the revert reason from ethers error objects
  const msg = e?.reason || e?.data?.message || e?.message || "Transaction failed";
  // Strip ethers boilerplate prefix
  return msg.replace(/execution reverted: /i, "").replace(/^Error: /, "");
}
