// src/App.jsx
// ─────────────────────────────────────────────────────────────
//  MushChain PH — React + ethers.js Frontend
//  Reads and writes to the real deployed MushChainPH.sol contract
//  via MetaMask connected to a local Hardhat node (localhost:8545)
// ─────────────────────────────────────────────────────────────

import { useState, useEffect, useCallback } from "react";
import {
  useContract, shortAddr, fmtTime, parseContractError,
  ROLE_NAMES, VARIETY_NAMES, STATUS_NAMES, CONDITION_NAMES,
  Role, BatchStatus,
} from "./hooks/useContract";

// ── Hardhat's 20 pre-funded accounts (printed by `npx hardhat node`)
// Replace these with the actual addresses from your terminal output.
const HARDHAT_ACCOUNTS = [
  "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266", // Account[0] Admin/Deployer
  "0x70997970C51812dc3A010C7d01b50e0d17dc79C8", // Account[1] Farmer
  "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC", // Account[2] Trader
  "0x90F79bf6EB2c4f870365E785982E1f101E93b906", // Account[3] Transporter
  "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65", // Account[4] Vendor
];

// ─────────────────────────────────────────────────────────────
//  STYLES
// ─────────────────────────────────────────────────────────────
const S = {
  app: { fontFamily: "'DM Sans','Segoe UI',sans-serif", minHeight:"100vh", background:"var(--color-background-tertiary)" },
  header: { background:"#04342C", padding:"18px 32px", display:"flex", alignItems:"center", gap:14, borderBottom:"1px solid #085041", position:"sticky", top:0, zIndex:10 },
  loginChip: { position:"fixed", top:16, right:20, zIndex:25, display:"flex", alignItems:"center", gap:10, padding:"10px 14px", borderRadius:14, background:"#ffffff", border:"1px solid #DCEEE7", boxShadow:"0 8px 24px rgba(4,52,44,0.12)" },
  logo: { width:38,height:38,background:"#1D9E75",borderRadius:10,display:"flex",alignItems:"center",justifyContent:"center",fontSize:20,flexShrink:0 },
  headerTitle: { color:"#9FE1CB",fontSize:20,fontWeight:600,margin:0,letterSpacing:"-0.3px" },
  headerSub: { color:"#5DCAA5",fontSize:12,margin:0,marginTop:2 },
  chainBadge: { fontSize:11,padding:"3px 10px",borderRadius:20,background:"#085041",color:"#5DCAA5",border:"1px solid #0F6E56" },
  connectBtn: { padding:"8px 18px",borderRadius:8,background:"#1D9E75",color:"#fff",border:"none",fontWeight:500,fontSize:13,cursor:"pointer" },
  body: { display:"grid",gridTemplateColumns:"272px 1fr",minHeight:"calc(100vh - 74px)" },
  sidebar: { background:"var(--color-background-primary)",borderRight:"0.5px solid var(--color-border-tertiary)",padding:"20px 0",display:"flex",flexDirection:"column",gap:4 },
  sideSection: { padding:"6px 20px 2px",fontSize:11,fontWeight:500,color:"var(--color-text-tertiary)",textTransform:"uppercase",letterSpacing:"0.08em",marginTop:12 },
  navBtn: (active) => ({ display:"flex",alignItems:"center",gap:10,padding:"9px 20px",cursor:"pointer",border:"none",background:active?"#E1F5EE":"transparent",color:active?"#0F6E56":"var(--color-text-secondary)",fontWeight:active?500:400,fontSize:14,textAlign:"left",borderLeft:active?"2px solid #1D9E75":"2px solid transparent",width:"100%" }),
  main: { padding:"28px 32px",display:"flex",flexDirection:"column",gap:20,overflow:"auto" },
  h1: { fontSize:22,fontWeight:500,margin:0,color:"var(--color-text-primary)" },
  sub: { fontSize:13,color:"var(--color-text-secondary)",margin:"4px 0 0" },
  card: { background:"var(--color-background-primary)",border:"0.5px solid var(--color-border-tertiary)",borderRadius:12,padding:"20px 24px" },
  cardTitle: { fontSize:14,fontWeight:500,margin:"0 0 16px",color:"var(--color-text-primary)" },
  grid2: { display:"grid",gridTemplateColumns:"1fr 1fr",gap:12 },
  grid3: { display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:12 },
  label: { display:"block",fontSize:12,fontWeight:500,color:"var(--color-text-secondary)",marginBottom:6 },
  input: { width:"100%",boxSizing:"border-box",padding:"10px 12px",borderRadius:"8px",border:"1px solid var(--color-border-tertiary)",background:"var(--color-background-primary)",color:"var(--color-text-primary)",fontSize:"14px",outline:"none",transition:"border-color 0.2s", "&:focus": { borderColor:"#1D9E75" } },
  select: { width:"100%",boxSizing:"border-box",padding:"10px 12px",borderRadius:"8px",border:"1px solid var(--color-border-tertiary)",background:"var(--color-background-primary)",color:"var(--color-text-primary)",fontSize:"14px",outline:"none",cursor:"pointer",transition:"border-color 0.2s", "&:focus": { borderColor:"#1D9E75" } },
  btn: (v="primary") => ({ padding:"10px 20px",borderRadius:"8px",border:v==="primary"?"none":"1px solid var(--color-border-tertiary)",background:v==="primary"?"#1D9E75":"transparent",color:v==="primary"?"#fff":"var(--color-text-primary)",fontWeight:500,fontSize:"14px",cursor:"pointer",transition:"all 0.2s", "&:hover": { opacity: 0.9 } }),
  badge: (c="green") => { const m={green:{bg:"#E1F5EE",c:"#085041"},amber:{bg:"#FAEEDA",c:"#633806"},blue:{bg:"#E6F1FB",c:"#042C53"},teal:{bg:"#E1F5EE",c:"#04342C"},gray:{bg:"var(--color-background-secondary)",c:"var(--color-text-secondary)"},red:{bg:"#FCEBEB",c:"#501313"},purple:{bg:"#EEEDFE",c:"#26215C"}}; const x=m[c]||m.gray; return {display:"inline-block",fontSize:11,fontWeight:500,padding:"4px 10px",borderRadius:"12px",background:x.bg,color:x.c}; },
  alert: (t="success") => ({ padding:"12px 16px",borderRadius:"10px",fontSize:"13px",background:t==="success"?"#E1F5EE":t==="error"?"#FCEBEB":"#FAEEDA",color:t==="success"?"#04342C":t==="error"?"#501313":"#412402",border:`1px solid ${t==="success"?"#5DCAA5":t==="error"?"#F09595":"#FAC775"}` }),
  metric: { background:"var(--color-background-secondary)",borderRadius:"10px",padding:"16px 18px" },
  divider: { border:"none",borderTop:"0.5px solid var(--color-border-tertiary)",margin:"14px 0" },
  txDot: (type) => { const m={BATCH_REGISTERED:"#1D9E75",OWNERSHIP_TRANSFERRED:"#BA7517",SHIPMENT_LOGGED:"#378ADD",DELIVERY_CONFIRMED:"#0F6E56",PARTICIPANT_REGISTERED:"#534AB7"}; return {width:8,height:8,borderRadius:"50%",marginTop:6,flexShrink:0,background:m[type]||"#888780"}; },
  userCard: { background:"var(--color-background-secondary)",borderRadius:"10px",padding:"16px",margin:"16px 20px 0" },
  userCardHeader: { display:"flex",alignItems:"center",gap:"12px",marginBottom:"10px" },
  userAvatar: { width:"40px",height:"40px",borderRadius:"10px",background:"#E1F5EE",display:"flex",alignItems:"center",justifyContent:"center",fontSize:"18px",color:"#0F6E56",fontWeight:"600" },
  userInfoText: { margin:"0",color:"var(--color-text-primary)",fontSize:"14px",fontWeight:"500" },
  userInfoSub: { margin:"2px 0 0 0",color:"var(--color-text-secondary)",fontSize:"11px" },
};

function roleColor(role) {
  const colors = {
    [Role.Admin]: "teal",
    [Role.Farmer]: "green",
    [Role.Trader]: "amber",
    [Role.Transporter]: "blue",
    [Role.Vendor]: "purple",
  };
  return colors[role] || "gray";
}

function statusColor(status) {
  const colors = {
    [BatchStatus.Registered]: "green",
    [BatchStatus.TransferredToTrader]: "amber",
    [BatchStatus.InTransit]: "blue",
    [BatchStatus.Delivered]: "teal",
  };
  return colors[status] || "gray";
}

function InfoRow({label,value,mono}) {
  return (
    <div style={{display:"flex",justifyContent:"space-between",padding:"5px 0",borderBottom:"0.5px solid var(--color-border-tertiary)"}}>
      <span style={{fontSize:12,color:"var(--color-text-secondary)"}}>{label}</span>
      <span style={{fontSize:12,color:"var(--color-text-primary)",fontFamily:mono?"monospace":"inherit",maxWidth:"62%",textAlign:"right",wordBreak:"break-all"}}>{value}</span>
    </div>
  );
}

function RoleGuard({required}) {
  return (
    <div style={{...S.card,textAlign:"center",padding:"40px 24px"}}>
      <div style={{fontSize:28,marginBottom:12}}>🔒</div>
      <p style={{margin:"0 0 6px",fontWeight:500}}>Role required: {required}</p>
      <p style={{fontSize:13,color:"var(--color-text-secondary)",margin:0}}>Switch to a {required} account in MetaMask.</p>
    </div>
  );
}

function StepIndicator({current}) {
  const steps=["Register Batch","Transfer to Trader","Log Shipment","Confirm Delivery"];
  return (
    <div style={{display:"flex",alignItems:"center",gap:0}}>
      {steps.map((s,i)=>(
        <div key={i} style={{display:"flex",alignItems:"center",flex:i<steps.length-1?1:"none"}}>
          <div style={{display:"flex",flexDirection:"column",alignItems:"center"}}>
            <div style={{width:28,height:28,borderRadius:"50%",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:500,background:i<current?"#1D9E75":i===current?"#E1F5EE":"var(--color-background-secondary)",color:i<current?"#fff":i===current?"#0F6E56":"var(--color-text-tertiary)",border:i===current&&i>=current?"1.5px solid #1D9E75":"none"}}>{i+1}</div>
            <span style={{fontSize:10,marginTop:4,color:i===current?"#0F6E56":"var(--color-text-tertiary)",fontWeight:i===current?500:400,whiteSpace:"nowrap"}}>{s}</span>
          </div>
          {i<steps.length-1&&<div style={{flex:1,height:1.5,background:i<current?"#1D9E75":"var(--color-border-tertiary)",margin:"-14px 6px 0"}}/>}
        </div>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
//  MAIN APP
// ─────────────────────────────────────────────────────────────
export default function App() {
  const chain = useContract();
  const { account, connected, loading, error, participant, connect } = chain;

  const [page,    setPage]    = useState("dashboard");
  const [flash,   setFlash]   = useState(null);
  const [batches, setBatches] = useState([]);
  const [participants, setParticipants] = useState([]);

  const showFlash = useCallback((msg, type="success") => {
    setFlash({msg,type});
    setTimeout(()=>setFlash(null),4000);
  },[]);

  // Load all batches whenever chain state refreshes
  useEffect(()=>{
    if (!connected) return;
    chain.getAllBatches().then(setBatches).catch(()=>{});
  },[connected, chain.refreshKey]);

  // Load registered participants from known Hardhat accounts
  useEffect(()=>{
    if (!connected) return;
    chain.getAllRegisteredParticipants(HARDHAT_ACCOUNTS).then(setParticipants).catch(()=>{});
  },[connected, chain.refreshKey]);

  const currentRole = participant?.role ?? Role.None;
  const roleName    = ROLE_NAMES[currentRole] || "Unregistered";
  const displayRoleName = participant?.isActive===false ? "Inactive" : roleName;
  const displayUserName = participant?.fullName || shortAddr(account);

  const navItems = [
    {id:"dashboard",  label:"Dashboard",          icon:"ti-layout-dashboard"},
    {id:"participants",label:"Participants",       icon:"ti-users",    adminOnly:true},
    {id:"register",    label:"Register Batch",     icon:"ti-plant-2",  roleOnly:Role.Farmer},
    {id:"transfer",    label:"Transfer to Trader", icon:"ti-transfer", roleOnly:Role.Farmer},
    {id:"shipment",    label:"Log Shipment",       icon:"ti-truck",    roleOnly:Role.Transporter},
    {id:"delivery",    label:"Confirm Delivery",   icon:"ti-package",  roleOnly:Role.Vendor},
    {id:"batches",     label:"All Batches",        icon:"ti-list"},
    {id:"audit",       label:"Audit Trail",        icon:"ti-shield-check"},
  ];

  if (!connected) {
    return (
      <div style={{...S.app,display:"flex",alignItems:"center",justifyContent:"center"}}>
        <div style={{...S.card,maxWidth:440,textAlign:"center",padding:"40px 32px"}}>
          <div style={{fontSize:48,marginBottom:16}}>🍄</div>
          <h1 style={{...S.h1,marginBottom:8}}>MushChain PH</h1>
          <p style={{...S.sub,marginBottom:24}}>Farm-to-Market Blockchain Traceability<br/>Connect MetaMask to localhost:8545 (Chain ID 31337)</p>
          {error && <div style={{...S.alert("error"),marginBottom:16,textAlign:"left"}}>{error}</div>}
          <button style={{...S.btn("primary"),width:"100%",padding:"12px"}} onClick={connect} disabled={loading}>
            {loading ? "Connecting..." : "Connect MetaMask"}
          </button>
          <p style={{fontSize:11,color:"var(--color-text-tertiary)",marginTop:16}}>
            Make sure Hardhat node is running: <code style={{fontFamily:"monospace"}}>npx hardhat node</code>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div style={S.app}>
      {/* <div style={S.loginChip}>
        <div>
          <p style={{margin:0,fontSize:10,fontWeight:600,color:"#6B7C76",letterSpacing:"0.04em",textTransform:"uppercase"}}>Logged in as</p>
          <p style={{margin:"2px 0 0",fontSize:13,fontWeight:600,color:"#04342C"}}>{displayUserName}</p>
        </div>
        <span style={{...S.badge(roleColor(currentRole)),fontSize:12}}>
          {displayRoleName}
        </span>
      </div> */}

      <header style={S.header}>
        <div style={S.logo}>🍄</div>
        <div style={{flex:1}}>
          <p style={S.headerTitle}>MushChain PH</p>
          <p style={S.headerSub}>Farm-to-Market Traceability · Live Contract</p>
        </div>
        <div style={{display:"flex",alignItems:"center", justifyContent:"flex-between",gap:20}}>
          <span style={S.chainBadge}>Chain ID 31337</span>
          <span style={{fontSize:12,color:"#5DCAA5",fontFamily:"monospace"}}>{shortAddr(account)}</span>
          <span style={{...S.badge(roleColor(currentRole)),fontSize:11}}>
            {displayRoleName}
          </span>
        </div>
      </header>

      <div style={S.body}>
        {/* ── SIDEBAR ── */}
        <nav style={S.sidebar}>
          <div style={{padding:"0 20px 12px",borderBottom:"0.5px solid var(--color-border-tertiary)"}}>
            <p style={{fontSize:12,color:"var(--color-text-tertiary)",margin:0}}>Connected account</p>
            <p style={{fontSize:10,color:"var(--color-text-tertiary)",margin:"2px 0 0",fontFamily:"monospace",wordBreak:"break-all"}}>{account}</p>
          </div>

          <p style={S.sideSection}>Overview</p>
          {navItems.slice(0,2).map(n=>{
            if(n.adminOnly && currentRole!==Role.Admin) return null;
            return <button key={n.id} style={S.navBtn(page===n.id)} onClick={()=>setPage(n.id)}><i className={`ti ${n.icon}`} style={{fontSize:16}} aria-hidden/>{n.label}</button>;
          })}

          <p style={S.sideSection}>Supply Chain</p>
          {navItems.slice(2,6).map(n=>{
            const ok = !n.roleOnly || currentRole===n.roleOnly;
            return <button key={n.id} style={{...S.navBtn(page===n.id),opacity:ok?1:0.35}} onClick={()=>ok&&setPage(n.id)} title={!ok?`Only ${ROLE_NAMES[n.roleOnly]} role`:undefined}><i className={`ti ${n.icon}`} style={{fontSize:16}} aria-hidden/>{n.label}</button>;
          })}

          <p style={S.sideSection}>Records</p>
          {navItems.slice(6).map(n=>(
            <button key={n.id} style={S.navBtn(page===n.id)} onClick={()=>setPage(n.id)}><i className={`ti ${n.icon}`} style={{fontSize:16}} aria-hidden/>{n.label}</button>
          ))}

          {participant && (
            <div style={S.userCard}>
              <div style={S.userCardHeader}>
                <div style={S.userAvatar}>{(participant.fullName || "?")[0]}</div>
                <div>
                  <p style={S.userInfoText}>{participant.fullName || shortAddr(account)}</p>
                  <p style={S.userInfoSub}>{ROLE_NAMES[participant.role]}</p>
                </div>
              </div>
              <div style={{display:"flex",flexDirection:"column",gap:"6px"}}>
                {participant.organization && <div style={{display:"flex",justifyContent:"space-between"}}><span style={{fontSize:"11px",color:"var(--color-text-tertiary)"}}>Organization</span><span style={{fontSize:"11px",color:"var(--color-text-primary)"}}>{participant.organization}</span></div>}
                {participant.barangay && <div style={{display:"flex",justifyContent:"space-between"}}><span style={{fontSize:"11px",color:"var(--color-text-tertiary)"}}>Barangay</span><span style={{fontSize:"11px",color:"var(--color-text-primary)"}}>{participant.barangay}</span></div>}
                {participant.municipality && <div style={{display:"flex",justifyContent:"space-between"}}><span style={{fontSize:"11px",color:"var(--color-text-tertiary)"}}>Municipality</span><span style={{fontSize:"11px",color:"var(--color-text-primary)"}}>{participant.municipality}</span></div>}
                <div style={{display:"flex",justifyContent:"space-between"}}><span style={{fontSize:"11px",color:"var(--color-text-tertiary)"}}>Status</span><span style={{...S.badge(participant.isActive?"green":"red"),fontSize:"10px"}}>{participant.isActive?"Active":"Inactive"}</span></div>
              </div>
            </div>
          )}

          <div style={{marginTop:"auto",padding:"16px 20px 0",borderTop:"0.5px solid var(--color-border-tertiary)"}}>
            <p style={{fontSize:11,color:"var(--color-text-tertiary)",margin:0}}>Batches on chain: {batches.length}</p>
            <p style={{fontSize:11,color:"var(--color-text-tertiary)",margin:"2px 0 0"}}>Participants: {participants.length}</p>
          </div>
        </nav>

        {/* ── MAIN ── */}
        <main style={S.main}>
          {flash && <div style={S.alert(flash.type)}>{flash.type==="success"?"✓ ":"✗ "}{flash.msg}</div>}
          {error && <div style={S.alert("error")}>⚠ {error}</div>}

          {page==="dashboard" &&
            <DashboardPage batches={batches} participants={participants} account={account} />}
          {page==="participants" &&
            <ParticipantsPage chain={chain} participants={participants} currentRole={currentRole} showFlash={showFlash} accounts={HARDHAT_ACCOUNTS}/>}
          {page==="register" &&
            <RegisterBatchPage chain={chain} currentRole={currentRole} showFlash={showFlash}/>}
          {page==="transfer" &&
            <TransferPage chain={chain} batches={batches} participants={participants} currentRole={currentRole} account={account} showFlash={showFlash}/>}
          {page==="shipment" &&
            <ShipmentPage chain={chain} batches={batches} currentRole={currentRole} showFlash={showFlash}/>}
          {page==="delivery" &&
            <DeliveryPage chain={chain} batches={batches} currentRole={currentRole} showFlash={showFlash}/>}
          {page==="batches" &&
            <BatchesPage chain={chain} batches={batches}/>}
          {page==="audit" &&
            <AuditPage chain={chain} batches={batches}/>}
        </main>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
//  DASHBOARD
// ─────────────────────────────────────────────────────────────
function DashboardPage({batches, participants, account}) {
  const delivered   = batches.filter(b=>b.status===BatchStatus.Delivered).length;
  const inTransit   = batches.filter(b=>b.status===BatchStatus.InTransit).length;
  const registered  = batches.filter(b=>b.status===BatchStatus.Registered).length;

  const steps=[
    {label:"Register Batch",    icon:"ti-plant-2", role:"Farmer"},
    {label:"Transfer to Trader",icon:"ti-transfer",role:"Farmer"},
    {label:"Log Shipment",      icon:"ti-truck",   role:"Transporter"},
    {label:"Confirm Delivery",  icon:"ti-package", role:"Vendor"},
  ];

  return (
    <>
      <div><h1 style={S.h1}>Dashboard</h1><p style={S.sub}>Live contract state — MushChain PH on localhost:8545</p></div>

      <div style={S.grid3}>
        {[
          {label:"Total batches",  value:batches.length},
          {label:"Delivered",      value:delivered},
          {label:"In transit",     value:inTransit},
          {label:"At farm",        value:registered},
          {label:"Participants",   value:participants.length},
          {label:"With trader",    value:batches.filter(b=>b.status===BatchStatus.TransferredToTrader).length},
        ].map((m,i)=>(
          <div key={i} style={S.metric}>
            <p style={{fontSize:12,color:"var(--color-text-secondary)",margin:0}}>{m.label}</p>
            <p style={{fontSize:26,fontWeight:500,margin:"4px 0 0",color:"var(--color-text-primary)"}}>{m.value}</p>
          </div>
        ))}
      </div>

      <div style={S.card}>
        <p style={S.cardTitle}>Supply chain workflow</p>
        <div style={{display:"flex",alignItems:"flex-start",gap:0}}>
          {steps.map((s,i)=>(
            <div key={i} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center"}}>
              <div style={{display:"flex",alignItems:"center",width:"100%"}}>
                {i>0&&<div style={{flex:1,height:1.5,background:"#9FE1CB"}}/>}
                <div style={{width:44,height:44,borderRadius:"50%",background:"#E1F5EE",display:"flex",alignItems:"center",justifyContent:"center",border:"1.5px solid #1D9E75",flexShrink:0}}>
                  <i className={`ti ${s.icon}`} style={{fontSize:20,color:"#0F6E56"}} aria-hidden/>
                </div>
                {i<steps.length-1&&<div style={{flex:1,height:1.5,background:"#9FE1CB"}}/>}
              </div>
              <p style={{fontSize:12,fontWeight:500,margin:"8px 0 2px",textAlign:"center"}}>{s.label}</p>
              <span style={{...S.badge("green"),fontSize:10}}>{s.role}</span>
            </div>
          ))}
        </div>
      </div>

      {batches.length>0&&(
        <div style={S.card}>
          <p style={S.cardTitle}>Recent batches</p>
          {[...batches].reverse().slice(0,5).map((b,i)=>(
            <div key={b.batchId} style={{display:"flex",alignItems:"center",gap:12,padding:"8px 0",borderBottom:i<4?"0.5px solid var(--color-border-tertiary)":"none"}}>
              <span style={{fontSize:18}}>🍄</span>
              <div style={{flex:1}}>
                <div style={{display:"flex",gap:8,alignItems:"center"}}>
                  <span style={{fontSize:13,fontWeight:500}}>{b.batchCode}</span>
                  <span style={S.badge(statusColor(b.status))}>{STATUS_NAMES[b.status]}</span>
                </div>
                <p style={{fontSize:11,color:"var(--color-text-secondary)",margin:"1px 0 0"}}>{VARIETY_NAMES[b.variety]} · {b.quantityKg} kg · {b.farmName}</p>
              </div>
              <span style={{fontSize:11,color:"var(--color-text-tertiary)"}}>{fmtTime(b.mintedAt)}</span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

// ─────────────────────────────────────────────────────────────
//  PARTICIPANTS
// ─────────────────────────────────────────────────────────────
function ParticipantsPage({chain, participants, currentRole, showFlash, accounts}) {
  const [form, setForm] = useState({wallet:accounts[1],fullName:"",role:"2",organization:"",barangay:"",municipality:""});
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    try {
      setBusy(true);
      await chain.registerParticipant(form.wallet, form.fullName, Number(form.role), form.organization, form.barangay, form.municipality);
      showFlash(`${form.fullName} registered as ${ROLE_NAMES[form.role]}.`);
      setForm(f=>({...f,fullName:"",organization:"",barangay:"",municipality:""}));
    } catch(e) { showFlash(parseContractError(e),"error"); }
    finally { setBusy(false); }
  };

  const roleColors={1:"teal",2:"green",3:"amber",4:"blue",5:"gray"};

  return (
    <>
      <div><h1 style={S.h1}>Participants</h1><p style={S.sub}>Admin function — register supply chain actors on the real blockchain</p></div>

      {currentRole===Role.Admin?(
        <div style={S.card}>
          <p style={S.cardTitle}>Register new participant</p>
          <div style={{display:"flex",flexDirection:"column",gap:14}}>
            <div>
              <label style={S.label}>Wallet address</label>
              <select value={form.wallet} onChange={e=>setForm(f=>({...f,wallet:e.target.value}))} style={S.select}>
                {accounts.slice(1).map(a=>(<option key={a} value={a}>{a}</option>))}
              </select>
            </div>
            <div style={S.grid2}>
              <div><label style={S.label}>Full name</label><input style={S.input} value={form.fullName} onChange={e=>setForm(f=>({...f,fullName:e.target.value}))} placeholder="e.g. Juan dela Cruz"/></div>
              <div>
                <label style={S.label}>Role</label>
                <select value={form.role} onChange={e=>setForm(f=>({...f,role:e.target.value}))} style={S.select}>
                  {/* <option value="1">1 — Admin</option> */}
                  <option value="2">2 — Farmer</option>
                  <option value="3">3 — Trader</option>
                  <option value="4">4 — Transporter</option>
                  <option value="5">5 — Vendor</option>
                </select>
              </div>
            </div>
            <div><label style={S.label}>Organization</label><input style={S.input} value={form.organization} onChange={e=>setForm(f=>({...f,organization:e.target.value}))} placeholder="e.g. PMGA Bulacan Chapter"/></div>
            <div style={S.grid2}>
              <div><label style={S.label}>Barangay</label><input style={S.input} value={form.barangay} onChange={e=>setForm(f=>({...f,barangay:e.target.value}))} placeholder="e.g. Lolomboy"/></div>
              <div><label style={S.label}>Municipality</label><input style={S.input} value={form.municipality} onChange={e=>setForm(f=>({...f,municipality:e.target.value}))} placeholder="e.g. Bocaue Bulacan"/></div>
            </div>
            <button style={S.btn("primary")} onClick={submit} disabled={busy}>{busy?"Sending tx...":"Register on blockchain"}</button>
          </div>
        </div>
      ):<RoleGuard required="Admin"/>}

      <div style={S.card}>
        <p style={S.cardTitle}>Registered participants ({participants.length})</p>
        {participants.length===0&&<p style={{fontSize:13,color:"var(--color-text-tertiary)"}}>No participants registered yet.</p>}
        {participants.map((p,i)=>(
          <div key={p.wallet} style={{display:"flex",gap:12,padding:"10px 0",borderBottom:i<participants.length-1?"0.5px solid var(--color-border-tertiary)":"none",alignItems:"flex-start"}}>
            <div style={{width:36,height:36,borderRadius:"50%",background:"#E1F5EE",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:500,color:"#0F6E56",flexShrink:0}}>{(p.fullName||"?")[0]}</div>
            <div style={{flex:1}}>
              <div style={{display:"flex",gap:8,alignItems:"center"}}>
                <span style={{fontSize:13,fontWeight:500}}>{p.fullName}</span>
                <span style={S.badge(roleColors[p.role]||"gray")}>{p.roleName}</span>
                {!p.isActive&&<span style={S.badge("red")}>Inactive</span>}
              </div>
              <p style={{fontSize:11,color:"var(--color-text-secondary)",margin:"2px 0 0"}}>{p.organization} · {p.barangay} {p.municipality}</p>
              <p style={{fontSize:10,color:"var(--color-text-tertiary)",margin:"1px 0 0",fontFamily:"monospace"}}>{p.wallet}</p>
            </div>
            <span style={{fontSize:11,color:"var(--color-text-tertiary)"}}>{fmtTime(p.registeredAt)}</span>
          </div>
        ))}
      </div>
    </>
  );
}

// ─────────────────────────────────────────────────────────────
//  REGISTER BATCH
// ─────────────────────────────────────────────────────────────
function RegisterBatchPage({chain, currentRole, showFlash}) {
  const [form,setForm]=useState({variety:"0",quantityKg:"",farmName:"",barangay:"",municipality:"",growingNotes:""});
  const [busy,setBusy]=useState(false);
  const [lastBatch,setLastBatch]=useState(null);

  if(currentRole!==Role.Farmer) return <RoleGuard required="Farmer"/>;

  const submit = async ()=>{
    try {
      setBusy(true);
      const batchId = await chain.registerBatch(Number(form.variety),Number(form.quantityKg),form.farmName,form.barangay,form.municipality,form.growingNotes);
      setLastBatch(batchId);
      showFlash(`Batch minted on-chain! Batch ID: ${batchId}`);
      setForm({variety:"0",quantityKg:"",farmName:"",barangay:"",municipality:"",growingNotes:""});
    } catch(e) { showFlash(parseContractError(e),"error"); }
    finally { setBusy(false); }
  };

  return (
    <>
      <div><h1 style={S.h1}>Register batch</h1><p style={S.sub}>Step 1 of 4 — Farmer mints a new mushroom batch token on the real blockchain</p></div>
      <StepIndicator current={0}/>

      {lastBatch&&(
        <div style={S.alert("success")}>
          ✓ Batch FTPH-2026-{String(lastBatch).padStart(5,"0")} minted on chain. Real transaction confirmed.
        </div>
      )}

      <div style={S.card}>
        <p style={S.cardTitle}>Harvest batch details</p>
        <div style={{display:"flex",flexDirection:"column",gap:14}}>
          <div style={S.grid2}>
            <div>
              <label style={S.label}>Mushroom variety</label>
              <select value={form.variety} onChange={e=>setForm(f=>({...f,variety:e.target.value}))} style={S.select}>
                {Object.entries(VARIETY_NAMES).map(([k,v])=><option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div><label style={S.label}>Quantity (kg)</label><input type="number" style={S.input} value={form.quantityKg} onChange={e=>setForm(f=>({...f,quantityKg:e.target.value}))} placeholder="e.g. 50" min="1"/></div>
          </div>
          <div><label style={S.label}>Farm name</label><input style={S.input} value={form.farmName} onChange={e=>setForm(f=>({...f,farmName:e.target.value}))} placeholder="e.g. Dela Cruz Mushroom Farm"/></div>
          <div style={S.grid2}>
            <div><label style={S.label}>Barangay</label><input style={S.input} value={form.barangay} onChange={e=>setForm(f=>({...f,barangay:e.target.value}))} placeholder="e.g. Lolomboy"/></div>
            <div><label style={S.label}>Municipality</label><input style={S.input} value={form.municipality} onChange={e=>setForm(f=>({...f,municipality:e.target.value}))} placeholder="e.g. Bocaue Bulacan"/></div>
          </div>
          <div><label style={S.label}>Growing notes (optional)</label><input style={S.input} value={form.growingNotes} onChange={e=>setForm(f=>({...f,growingNotes:e.target.value}))} placeholder="e.g. Grown on rice straw. No pesticides."/></div>
          <button style={S.btn("primary")} onClick={submit} disabled={busy}>{busy?"Waiting for tx confirmation...":"Mint batch token on blockchain"}</button>
        </div>
      </div>
    </>
  );
}

// ─────────────────────────────────────────────────────────────
//  TRANSFER TO TRADER
// ─────────────────────────────────────────────────────────────
function TransferPage({chain, batches, participants, currentRole, account, showFlash}) {
  const [form,setForm]=useState({batchId:"",traderAddr:"",pricePerKg:"",notes:""});
  const [busy,setBusy]=useState(false);

  if(currentRole!==Role.Farmer) return <RoleGuard required="Farmer"/>;

  const eligible = batches.filter(b=>b.currentOwner?.toLowerCase()===account?.toLowerCase()&&b.status===BatchStatus.Registered);
  const traders  = participants.filter(p=>p.role===Role.Trader&&p.isActive);

  const submit = async ()=>{
    try {
      setBusy(true);
      await chain.transferToTrader(Number(form.batchId),form.traderAddr,Number(form.pricePerKg),form.notes);
      showFlash("Ownership transferred on-chain. Transaction confirmed.");
      setForm({batchId:"",traderAddr:"",pricePerKg:"",notes:""});
    } catch(e) { showFlash(parseContractError(e),"error"); }
    finally { setBusy(false); }
  };

  return (
    <>
      <div><h1 style={S.h1}>Transfer to trader</h1><p style={S.sub}>Step 2 of 4 — Farmer records sale and transfers ownership on-chain</p></div>
      <StepIndicator current={1}/>
      <div style={S.card}>
        <p style={S.cardTitle}>Ownership transfer</p>
        <div style={{display:"flex",flexDirection:"column",gap:14}}>
          <div>
            <label style={S.label}>Batch to transfer</label>
            <select value={form.batchId} onChange={e=>setForm(f=>({...f,batchId:e.target.value}))} style={S.select}>
              <option value="">— Select a registered batch —</option>
              {eligible.map(b=><option key={b.batchId} value={b.batchId}>{b.batchCode} · {VARIETY_NAMES[b.variety]} · {b.quantityKg} kg</option>)}
            </select>
            {eligible.length===0&&<p style={{fontSize:12,color:"var(--color-text-tertiary)",margin:"4px 0 0"}}>No registered batches owned by this account.</p>}
          </div>
          <div>
            <label style={S.label}>Registered trader</label>
            <select value={form.traderAddr} onChange={e=>setForm(f=>({...f,traderAddr:e.target.value}))} style={S.select}>
              <option value="">— Select registered trader —</option>
              {traders.map(t=><option key={t.wallet} value={t.wallet}>{t.fullName} · {t.wallet}</option>)}
            </select>
          </div>
          <div><label style={S.label}>Agreed price per kg (₱ symbolic)</label><input type="number" style={S.input} value={form.pricePerKg} onChange={e=>setForm(f=>({...f,pricePerKg:e.target.value}))} placeholder="e.g. 85" min="1"/></div>
          <div><label style={S.label}>Notes</label><input style={S.input} value={form.notes} onChange={e=>setForm(f=>({...f,notes:e.target.value}))} placeholder="e.g. Agreed at harvest-day market rate"/></div>
          <button style={S.btn("primary")} onClick={submit} disabled={busy}>{busy?"Waiting for tx...":"Record transfer on blockchain"}</button>
        </div>
      </div>
    </>
  );
}

// ─────────────────────────────────────────────────────────────
//  SHIPMENT
// ─────────────────────────────────────────────────────────────
function ShipmentPage({chain, batches, currentRole, showFlash}) {
  const [form,setForm]=useState({batchId:"",vehiclePlate:"",departurePoint:"",destination:"",estimatedHours:"",conditionNotes:""});
  const [busy,setBusy]=useState(false);

  if(currentRole!==Role.Transporter) return <RoleGuard required="Transporter"/>;

  const eligible = batches.filter(b=>b.status===BatchStatus.TransferredToTrader);

  const submit = async ()=>{
    try {
      setBusy(true);
      await chain.logShipment(Number(form.batchId),form.vehiclePlate,form.departurePoint,form.destination,Number(form.estimatedHours),form.conditionNotes);
      showFlash("Shipment record appended on-chain.");
      setForm({batchId:"",vehiclePlate:"",departurePoint:"",destination:"",estimatedHours:"",conditionNotes:""});
    } catch(e) { showFlash(parseContractError(e),"error"); }
    finally { setBusy(false); }
  };

  return (
    <>
      <div><h1 style={S.h1}>Log shipment</h1><p style={S.sub}>Step 3 of 4 — Transporter records pickup and route on-chain</p></div>
      <StepIndicator current={2}/>
      <div style={S.card}>
        <p style={S.cardTitle}>Shipment record</p>
        <div style={{display:"flex",flexDirection:"column",gap:14}}>
          <div>
            <label style={S.label}>Batch to ship</label>
            <select value={form.batchId} onChange={e=>setForm(f=>({...f,batchId:e.target.value}))} style={S.select}>
              <option value="">— Select a batch ready to ship —</option>
              {eligible.map(b=><option key={b.batchId} value={b.batchId}>{b.batchCode} · {VARIETY_NAMES[b.variety]} · {b.quantityKg} kg</option>)}
            </select>
          </div>
          <div style={S.grid2}>
            <div><label style={S.label}>Vehicle plate</label><input style={S.input} value={form.vehiclePlate} onChange={e=>setForm(f=>({...f,vehiclePlate:e.target.value}))} placeholder="e.g. ABC-1234"/></div>
            <div><label style={S.label}>Estimated travel (hours)</label><input type="number" style={S.input} value={form.estimatedHours} onChange={e=>setForm(f=>({...f,estimatedHours:e.target.value}))} placeholder="e.g. 4" min="1"/></div>
          </div>
          <div style={S.grid2}>
            <div><label style={S.label}>Departure point</label><input style={S.input} value={form.departurePoint} onChange={e=>setForm(f=>({...f,departurePoint:e.target.value}))} placeholder="e.g. Lolomboy Bocaue"/></div>
            <div><label style={S.label}>Destination</label><input style={S.input} value={form.destination} onChange={e=>setForm(f=>({...f,destination:e.target.value}))} placeholder="e.g. Divisoria Market Manila"/></div>
          </div>
          <div><label style={S.label}>Condition at pickup</label><input style={S.input} value={form.conditionNotes} onChange={e=>setForm(f=>({...f,conditionNotes:e.target.value}))} placeholder="e.g. Ventilated crates. Temp ~24C."/></div>
          <button style={S.btn("primary")} onClick={submit} disabled={busy}>{busy?"Waiting for tx...":"Append shipment record on blockchain"}</button>
        </div>
      </div>
    </>
  );
}

// ─────────────────────────────────────────────────────────────
//  DELIVERY CONFIRMATION
// ─────────────────────────────────────────────────────────────
function DeliveryPage({chain, batches, currentRole, showFlash}) {
  const [form,setForm]=useState({batchId:"",quantityReceived:"",condition:"1",discrepancyNotes:""});
  const [busy,setBusy]=useState(false);

  if(currentRole!==Role.Vendor) return <RoleGuard required="Vendor"/>;

  const eligible = batches.filter(b=>b.status===BatchStatus.InTransit);

  const submit = async ()=>{
    try {
      setBusy(true);
      await chain.confirmDelivery(Number(form.batchId),Number(form.quantityReceived),Number(form.condition),form.discrepancyNotes);
      showFlash("Delivery confirmed on-chain. Chain of custody permanently closed.");
      setForm({batchId:"",quantityReceived:"",condition:"1",discrepancyNotes:""});
    } catch(e) { showFlash(parseContractError(e),"error"); }
    finally { setBusy(false); }
  };

  return (
    <>
      <div><h1 style={S.h1}>Confirm delivery</h1><p style={S.sub}>Step 4 of 4 — Vendor closes the chain of custody permanently on-chain</p></div>
      <StepIndicator current={3}/>
      <div style={S.card}>
        <p style={S.cardTitle}>Delivery confirmation</p>
        <div style={{display:"flex",flexDirection:"column",gap:14}}>
          <div>
            <label style={S.label}>Batch in transit</label>
            <select value={form.batchId} onChange={e=>setForm(f=>({...f,batchId:e.target.value}))} style={S.select}>
              <option value="">— Select a batch in transit —</option>
              {eligible.map(b=><option key={b.batchId} value={b.batchId}>{b.batchCode} · {VARIETY_NAMES[b.variety]} · {b.quantityKg} kg</option>)}
            </select>
          </div>
          <div style={S.grid2}>
            <div><label style={S.label}>Quantity received (kg)</label><input type="number" style={S.input} value={form.quantityReceived} onChange={e=>setForm(f=>({...f,quantityReceived:e.target.value}))} placeholder="e.g. 49" min="1"/></div>
            <div>
              <label style={S.label}>Condition at arrival</label>
              <select value={form.condition} onChange={e=>setForm(f=>({...f,condition:e.target.value}))} style={S.select}>
                {Object.entries(CONDITION_NAMES).map(([k,v])=><option key={k} value={k}>{v}</option>)}
              </select>
            </div>
          </div>
          <div><label style={S.label}>Discrepancy notes</label><input style={S.input} value={form.discrepancyNotes} onChange={e=>setForm(f=>({...f,discrepancyNotes:e.target.value}))} placeholder="e.g. 1 kg short. Quality acceptable."/></div>
          <button style={S.btn("primary")} onClick={submit} disabled={busy}>{busy?"Waiting for tx...":"Confirm delivery and close chain of custody"}</button>
        </div>
      </div>
    </>
  );
}

// ─────────────────────────────────────────────────────────────
//  ALL BATCHES + PROVENANCE DETAIL
// ─────────────────────────────────────────────────────────────
function BatchesPage({chain, batches}) {
  const [selected,setSelected]=useState(null);
  const [detail,setDetail]=useState(null);
  const [loadingDetail,setLoadingDetail]=useState(false);

  useEffect(()=>{
    if(!selected) { setDetail(null); return; }
    setLoadingDetail(true);
    Promise.all([
      chain.getProvenance(selected),
      chain.getTransferRecord(selected),
      chain.getShipmentRecord(selected),
      chain.getDeliveryRecord(selected),
    ]).then(([prov,transfer,shipment,delivery])=>{
      setDetail({prov,transfer,shipment,delivery});
      setLoadingDetail(false);
    }).catch(()=>setLoadingDetail(false));
  },[selected, chain.refreshKey]);

  return (
    <>
      <div><h1 style={S.h1}>All batches</h1><p style={S.sub}>Full provenance records read live from the blockchain</p></div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:20,alignItems:"start"}}>
        <div style={S.card}>
          <p style={S.cardTitle}>Batch list ({batches.length})</p>
          {batches.length===0&&<p style={{fontSize:13,color:"var(--color-text-tertiary)"}}>No batches yet.</p>}
          {[...batches].reverse().map(b=>(
            <button key={b.batchId} onClick={()=>setSelected(b.batchId===selected?null:b.batchId)}
              style={{display:"flex",alignItems:"center",gap:12,padding:"10px 12px",width:"100%",border:selected===b.batchId?"1.5px solid #1D9E75":"0.5px solid var(--color-border-tertiary)",borderRadius:8,background:selected===b.batchId?"#E1F5EE":"transparent",cursor:"pointer",marginBottom:8}}>
              <span style={{fontSize:20}}>🍄</span>
              <div style={{flex:1,textAlign:"left"}}>
                <p style={{margin:0,fontSize:13,fontWeight:500}}>{b.batchCode}</p>
                <p style={{margin:"1px 0 0",fontSize:11,color:"var(--color-text-secondary)"}}>{VARIETY_NAMES[b.variety]} · {b.quantityKg} kg</p>
              </div>
              <span style={S.badge(statusColor(b.status))}>{STATUS_NAMES[b.status]}</span>
            </button>
          ))}
        </div>

        {selected&&(
          <div style={{display:"flex",flexDirection:"column",gap:14}}>
            {loadingDetail?<div style={{...S.card,textAlign:"center",padding:24}}><p style={{color:"var(--color-text-secondary)"}}>Loading from chain…</p></div>:detail&&(
              <>
                <div style={S.card}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:12}}>
                    <div>
                      <p style={{margin:0,fontSize:18,fontWeight:500}}>{detail.prov?.batchCode}</p>
                      <p style={{margin:"2px 0 0",fontSize:12,color:"var(--color-text-secondary)"}}>{detail.prov?.variety}</p>
                    </div>
                    <span style={S.badge(statusColor(batches.find(b=>b.batchId===selected)?.status??0))}>
                      {detail.prov?.statusLabel}
                    </span>
                  </div>
                  <hr style={S.divider}/>
                  <InfoRow label="Farm" value={detail.prov?.farmName}/>
                  <InfoRow label="Location" value={detail.prov?.location}/>
                  <InfoRow label="Quantity" value={`${detail.prov?.quantityKg} kg`}/>
                  <InfoRow label="Farmer" value={shortAddr(detail.prov?.farmer)} mono/>
                  <InfoRow label="Current owner" value={shortAddr(detail.prov?.currentOwner)} mono/>
                  <InfoRow label="Harvest time" value={fmtTime(detail.prov?.harvestTimestamp)}/>
                </div>

                {detail.transfer&&(
                  <div style={S.card}>
                    <p style={{...S.cardTitle,color:"#633806"}}>Ownership transfer (on-chain)</p>
                    <InfoRow label="From" value={shortAddr(detail.transfer.fromParticipant)} mono/>
                    <InfoRow label="To" value={shortAddr(detail.transfer.toParticipant)} mono/>
                    <InfoRow label="Price/kg" value={`₱${detail.transfer.agreedPricePerKg} symbolic`}/>
                    <InfoRow label="Qty" value={`${detail.transfer.quantityKg} kg`}/>
                    <InfoRow label="Date" value={fmtTime(detail.transfer.transferredAt)}/>
                    {detail.transfer.notes&&<InfoRow label="Notes" value={detail.transfer.notes}/>}
                  </div>
                )}

                {detail.shipment&&(
                  <div style={S.card}>
                    <p style={{...S.cardTitle,color:"#042C53"}}>Shipment record (on-chain)</p>
                    <InfoRow label="Transporter" value={shortAddr(detail.shipment.transporter)} mono/>
                    <InfoRow label="Vehicle" value={detail.shipment.vehiclePlate}/>
                    <InfoRow label="From" value={detail.shipment.departurePoint}/>
                    <InfoRow label="To" value={detail.shipment.destination}/>
                    <InfoRow label="Departed" value={fmtTime(detail.shipment.departureTime)}/>
                    <InfoRow label="Est. arrival" value={fmtTime(detail.shipment.estimatedArrival)}/>
                    <InfoRow label="Condition" value={detail.shipment.conditionNotes}/>
                    <InfoRow label="Delivered" value={detail.shipment.isDelivered?"Yes — confirmed":"Pending"}/>
                  </div>
                )}

                {detail.delivery&&(
                  <div style={S.card}>
                    <p style={{...S.cardTitle,color:"#04342C"}}>Delivery confirmation (on-chain)</p>
                    <InfoRow label="Vendor" value={shortAddr(detail.delivery.vendor)} mono/>
                    <InfoRow label="Qty received" value={`${detail.delivery.quantityReceived} kg`}/>
                    <InfoRow label="Condition" value={detail.delivery.condition}/>
                    <InfoRow label="Discrepancy" value={detail.delivery.discrepancyNotes||"None"}/>
                    <InfoRow label="Confirmed" value={fmtTime(detail.delivery.confirmedAt)}/>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
}

// ─────────────────────────────────────────────────────────────
//  AUDIT TRAIL
// ─────────────────────────────────────────────────────────────
function AuditPage({chain, batches}) {
  const [selectedBatch,setSelectedBatch]=useState("");
  const [entries,setEntries]=useState([]);
  const [loading,setLoading]=useState(false);
  const [report,setReport]=useState("");
  const [showReport,setShowReport]=useState(false);

  useEffect(()=>{
    if(!selectedBatch) { setEntries([]); setReport(""); return; }
    setLoading(true);
    chain.getBatchAuditTrail(Number(selectedBatch)).then(e=>{
      setEntries(e);
      setLoading(false);
    }).catch(()=>setLoading(false));
  },[selectedBatch, chain.refreshKey]);

  const loadReport = async ()=>{
    const r = await chain.getAuditReport(Number(selectedBatch));
    setReport(r);
    setShowReport(true);
  };

  const actionColor={BATCH_REGISTERED:"green",OWNERSHIP_TRANSFERRED:"amber",SHIPMENT_LOGGED:"blue",DELIVERY_CONFIRMED:"teal",PARTICIPANT_REGISTERED:"purple"};

  return (
    <>
      <div><h1 style={S.h1}>Audit trail</h1><p style={S.sub}>Immutable on-chain event log — read live from the blockchain</p></div>

      <div style={{display:"flex",gap:12,alignItems:"center"}}>
        <label style={{...S.label,margin:0}}>Select batch:</label>
        <select value={selectedBatch} onChange={e=>setSelectedBatch(e.target.value)} style={{...S.select,width:"auto",minWidth:220}}>
          <option value="">— Choose a batch —</option>
          {batches.map(b=><option key={b.batchId} value={b.batchId}>{b.batchCode} · {STATUS_NAMES[b.status]}</option>)}
        </select>
        {selectedBatch&&<button style={S.btn("secondary")} onClick={loadReport}>Get audit report</button>}
      </div>

      {selectedBatch&&showReport&&report&&(
        <div style={{...S.card,background:"var(--color-background-secondary)"}}>
          <div style={{display:"flex",justifyContent:"space-between",marginBottom:8}}>
            <p style={S.cardTitle}>Audit report — from getAuditReport() on chain</p>
            <button style={{...S.btn("secondary"),padding:"4px 10px",fontSize:11}} onClick={()=>setShowReport(false)}>Close</button>
          </div>
          <pre style={{fontSize:11,fontFamily:"monospace",whiteSpace:"pre-wrap",color:"var(--color-text-secondary)",margin:0,lineHeight:1.6}}>{report}</pre>
        </div>
      )}

      <div style={S.card}>
        <p style={S.cardTitle}>
          {selectedBatch?`Audit entries for ${batches.find(b=>b.batchId===Number(selectedBatch))?.batchCode} (${entries.length} events)`:"Select a batch above"}
        </p>
        {loading&&<p style={{fontSize:13,color:"var(--color-text-tertiary)"}}>Loading from chain…</p>}
        {!loading&&selectedBatch&&entries.length===0&&<p style={{fontSize:13,color:"var(--color-text-tertiary)"}}>No entries found.</p>}
        {entries.map((e,i)=>(
          <div key={e.entryId} style={{display:"flex",gap:16,padding:"14px 0",borderBottom:i<entries.length-1?"0.5px solid var(--color-border-tertiary)":"none"}}>
            <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:0}}>
              <div style={{width:28,height:28,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:500,background:{BATCH_REGISTERED:"#1D9E75",OWNERSHIP_TRANSFERRED:"#BA7517",SHIPMENT_LOGGED:"#378ADD",DELIVERY_CONFIRMED:"#0F6E56",PARTICIPANT_REGISTERED:"#534AB7"}[e.action]||"#888780",color:"#fff"}}>
                {e.entryId}
              </div>
              {i<entries.length-1&&<div style={{width:1,flex:1,minHeight:20,background:"var(--color-border-tertiary)",marginTop:4}}/>}
            </div>
            <div style={{flex:1}}>
              <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
                <span style={{fontSize:13,fontWeight:500}}>{e.action.replace(/_/g," ")}</span>
                <span style={S.badge(actionColor[e.action]||"gray")}>{e.actorRole}</span>
              </div>
              <p style={{fontSize:12,color:"var(--color-text-secondary)",margin:"4px 0 0",lineHeight:1.5}}>{e.details}</p>
              <p style={{fontSize:10,color:"var(--color-text-tertiary)",margin:"3px 0 0",fontFamily:"monospace"}}>
                Actor: {e.actor} · {fmtTime(e.timestamp)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}


