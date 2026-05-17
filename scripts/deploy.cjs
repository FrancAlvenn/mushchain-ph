// scripts/deploy.cjs
// ─────────────────────────────────────────────────────────────
//  MushChain PH — Hardhat Deploy Script
//  Run: npx hardhat run scripts/deploy.cjs --network localhost
// ─────────────────────────────────────────────────────────────

const hre = require("hardhat");
const fs  = require("fs");
const path = require("path");

async function main() {
  const [deployer] = await hre.ethers.getSigners();

  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("  MushChain PH — Deploying contract");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("  Deployer (Admin):", deployer.address);

  const MushChain = await hre.ethers.getContractFactory("MushChainPH");
  const contract  = await MushChain.deploy();
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log("  Contract deployed at:", address);

  // ── Write contract address + ABI to src/contract/ so the React
  //    app can import them without manual copy-paste ─────────────
  const outDir = path.join(__dirname, "..", "src", "contract");
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  // Address file
  fs.writeFileSync(
    path.join(outDir, "address.json"),
    JSON.stringify({ address }, null, 2)
  );

  // ABI — pulled from Hardhat's compilation artifacts
  const artifact = hre.artifacts.readArtifactSync("MushChainPH");
  fs.writeFileSync(
    path.join(outDir, "abi.json"),
    JSON.stringify(artifact.abi, null, 2)
  );

  console.log("  ABI + address written to src/contract/");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("");
  console.log("  NEXT STEPS:");
  console.log("  1. Keep this terminal open (Hardhat node must stay running)");
  console.log("  2. Add these test accounts to MetaMask:");
  console.log("     Network: localhost:8545  |  Chain ID: 31337");
  console.log("");
  console.log("  Account[0] Admin       — already the deployer above");
  console.log("  Account[1] Farmer      — import private key from `npx hardhat node` output");
  console.log("  Account[2] Trader      — import private key from `npx hardhat node` output");
  console.log("  Account[3] Transporter — import private key from `npx hardhat node` output");
  console.log("  Account[4] Vendor      — import private key from `npx hardhat node` output");
  console.log("");
  console.log("  3. cd frontend && npm run dev");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
