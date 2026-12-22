const fs = require("node:fs");
const path = require("node:path");
const { setTimeout: wait } = require("node:timers/promises");
const solc = require("solc");

const SEPOLIA = 11155111;
const SOURCIFY = "https://sourcify.dev/server/v2";

// Reuse the source names and contents from the build. Even removing Truffle's
// "project:" prefix would change the Solidity metadata embedded in the bytecode.
function buildInput(directory, artifact) {
  const metadata = JSON.parse(artifact.metadata);
  const { compilationTarget, ...settings } = metadata.settings;
  const [file] = Object.keys(compilationTarget);
  const sources = {};
  for (const filename of fs.readdirSync(directory)) {
    if (!filename.endsWith(".json")) continue;
    const part = JSON.parse(fs.readFileSync(path.join(directory, filename), "utf8"));
    const sourceName = part.ast?.absolutePath;
    if (Object.hasOwn(metadata.sources, sourceName)) {
      sources[sourceName] = { content: part.source };
    }
  }
  if (Object.keys(sources).length !== Object.keys(metadata.sources).length) {
    throw new Error("Missing source artifacts. Run truffle compile --all first.");
  }
  settings.outputSelection = { "*": { "*": ["evm.bytecode.object", "evm.deployedBytecode.object", "metadata"] } };
  const input = { language: "Solidity", sources, settings };
  const result = JSON.parse(solc.compile(JSON.stringify(input)));
  const compiled = result.contracts?.[file]?.[artifact.contractName];
  if (compiled?.metadata !== artifact.metadata ||
      "0x" + compiled.evm.bytecode.object !== artifact.bytecode ||
      "0x" + compiled.evm.deployedBytecode.object !== artifact.deployedBytecode) {
    throw new Error("Could not reproduce the compiled contract. Check the sources and solc version.");
  }
  return { input, identifier: file + ":" + artifact.contractName, version: metadata.compiler.version };
}

async function request(url, options = {}) {
  // Truffle exits as soon as the plugin resolves. Do not leave idle HTTP
  // connections for Node to close during Windows process shutdown.
  const res = await fetch(url, {
    ...options, headers: { ...options.headers, connection: "close" },
    redirect: "error", signal: AbortSignal.timeout(30000),
  });
  if (res.status === 404 && String(url).startsWith(SOURCIFY + "/contract/")) return null;
  if (!res.ok) throw new Error("HTTP " + res.status + " from " + new URL(url).hostname);
  return res.json();
}

async function poll(check) {
  for (let attempt = 0; attempt < 24; attempt++) {
    if (attempt) await wait(5000);
    if (await check()) return "verified";
  }
  return "pending";
}

async function etherscan({ root, address, name, input, identifier, version, args, license }) {
  const key = process.env.ETHERSCAN_API_KEY || fs.readFileSync(path.join(root, ".etherscan"), "utf8").trim();
  const url = (action, params) => "https://api.etherscan.io/v2/api?" +
    new URLSearchParams({ chainid: SEPOLIA, module: "contract", action, apikey: key, ...params });
  const existing = await request(url("getsourcecode", { address }));
  if (existing.status !== "1") throw new Error(existing.result);
  if (existing.result[0]?.ContractName === name && existing.result[0].SourceCode) return "verified";

  // A queued Etherscan submission can outlive a Truffle process.
  const cache = path.join(root, "build", "verification", SEPOLIA + "-" + address + ".txt");
  let guid;
  if (fs.existsSync(cache)) {
    guid = fs.readFileSync(cache, "utf8").trim();
  } else {
    // Etherscan splits "path:contract" at the colon. Remove Truffle's virtual
    // prefix from both the identifier and the source keys for this API only.
    const relative = s => s.replace(/^project:\//, "");
    const sources = Object.fromEntries(
      Object.entries(input.sources).map(([file, source]) => [relative(file), source])
    );
    const { optimizer, evmVersion } = input.settings;
    const body = new URLSearchParams({
      contractaddress: address, contractname: relative(identifier), compilerversion: "v" + version,
      codeformat: "solidity-standard-json-input", sourceCode: JSON.stringify({ ...input, sources }),
      optimizationUsed: optimizer.enabled ? "1" : "0", runs: optimizer.runs,
      evmVersion, constructorArguments: args,
    });
    if (license === "MIT") body.set("licenseType", "3");
    fs.mkdirSync(path.dirname(cache), { recursive: true });
    const submission = await request(url("verifysourcecode"), { method: "POST", body });
    if (submission.status !== "1") throw new Error(submission.result);
    guid = submission.result;
    fs.writeFileSync(cache, guid);
  }
  console.log("Etherscan job", guid);
  return poll(async () => {
    const status = await request(url("checkverifystatus", { guid }));
    if (/pending in queue/i.test(status.result)) return false;
    if (status.status !== "1") {
      if (/^fail/i.test(status.result)) fs.unlinkSync(cache);
      throw new Error(status.result);
    }
    return true;
  });
}

async function sourcify({ address, input, identifier, version, transactionHash }) {
  const target = SEPOLIA + "/" + address;
  const existing = await request(SOURCIFY + "/contract/" + target);
  if (existing?.match === "exact_match") return "verified (exact match)";
  const submission = await request(SOURCIFY + "/verify/" + target, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      stdJsonInput: input, compilerVersion: version, contractIdentifier: identifier,
      creationTransactionHash: transactionHash,
    }),
  });
  if (!submission.verificationId) throw new Error("Missing Sourcify verification ID.");
  console.log("Sourcify job", submission.verificationId);
  return poll(async () => {
    const job = await request(SOURCIFY + "/verify/" + submission.verificationId);
    if (!job.isJobCompleted) return false;
    if (job.contract?.match !== "exact_match") throw new Error(job.error?.message || "No exact Sourcify match.");
    return true;
  });
}

module.exports = async function verify(config) {
  const [command, name, ...extra] = config._;
  if (!name || extra.length || !/^[A-Za-z_$][\w$]*$/.test(name)) {
    throw new Error("Usage: truffle run verify Spacebear --network sepolia");
  }
  const services = { etherscan, sourcify };
  const selection = config.verifiers || (command === "etherscan" ? "etherscan" : "etherscan,sourcify");
  const selected = [...new Set(selection.split(",").map(s => s.trim()))];
  if (selected.some(s => !Object.hasOwn(services, s))) throw new Error("Use --verifiers=etherscan,sourcify");

  const directory = config.contracts_build_directory;
  const artifact = JSON.parse(fs.readFileSync(path.join(directory, name + ".json"), "utf8"));
  const deployment = artifact.networks[SEPOLIA];
  if (!deployment?.transactionHash) throw new Error("Missing Sepolia deployment for " + name);
  const { address, transactionHash } = deployment;
  const provider = config.provider;
  const rpc = (method, ...params) => new Promise((resolve, reject) => {
    provider.send({ jsonrpc: "2.0", id: Date.now(), method, params }, (err, reply) => {
      if (err || reply?.error) return reject(new Error("RPC failed for " + method));
      resolve(reply.result);
    });
  });
  let receipt, tx, code;
  try {
    if (Number(await rpc("eth_chainId")) !== SEPOLIA) throw new Error("Select Sepolia for verification.");
    receipt = await rpc("eth_getTransactionReceipt", transactionHash);
    tx = await rpc("eth_getTransactionByHash", transactionHash);
    code = await rpc("eth_getCode", address, "latest");
  } finally {
    // Stop HDWalletProvider's block polling while waiting for the explorers.
    provider.engine?.stop();
  }
  if (Number(receipt?.status) !== 1 || receipt.contractAddress?.toLowerCase() !== address.toLowerCase() ||
      !tx?.input.startsWith(artifact.bytecode) || code !== artifact.deployedBytecode) {
    throw new Error("The saved build does not match the Sepolia deployment. No source submitted.");
  }
  const data = {
    root: config.working_directory, address, transactionHash, name, license: artifact.ast.license,
    args: tx.input.slice(artifact.bytecode.length), ...buildInput(directory, artifact),
  };
  console.log(name, "matches the Sepolia deployment at", address);
  const results = await Promise.allSettled(selected.map(async service => {
    const status = await services[service](data);
    console.log(service + ": " + status);
    if (service === "etherscan" && status === "pending") {
      console.log("Run the same command later to resume the queued Etherscan job.");
    }
  }));
  const failures = [];
  results.forEach((result, i) => {
    if (result.status === "rejected") failures.push(selected[i] + ": " + result.reason.message);
  });
  if (failures.length) throw new Error(failures.join("\n"));
};
