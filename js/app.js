// CONFIGURATION - LitVM LiteForge
const CONFIG = {
    rpcUrl: 'https://liteforge.rpc.caldera.xyz/http',
    explorerUrl: 'https://liteforge.explorer.caldera.xyz',
    chainId: 4441,
    symbol: 'zkLTC',
    refreshInterval: 15000, 
    contracts: {
        wzkLTC: '0xdf474006aa807598b616500d146fff661d644138',
        router: '0xef334fcaa42a17cf8f76627408ee0ce91ebae6e4',
        factory: '0x8537b988f57f5c760467144e3906a6b57112001e'
    }
};

const ERC20_ABI = ["function totalSupply() view returns (uint256)", "function balanceOf(address) view returns (uint256)"];

// APP STATE
let provider;
let isTabActive = true;
let monitoredWallet = "";

// DOM ELEMENTS
const el = {
    status: document.getElementById('connection-status'),
    supply: document.getElementById('total-supply'),
    block: document.getElementById('latest-block'),
    gas: document.getElementById('gas-price'),
    txBody: document.getElementById('transactions-body'),
    addrBody: document.getElementById('addresses-body'),
    toast: document.getElementById('toast-container'),
    lastUpdate: document.getElementById('last-update'),
    walletInput: document.getElementById('wallet-input')
};

// INITIALIZATION
async function init() {
    try {
        provider = new ethers.JsonRpcProvider(CONFIG.rpcUrl);
        updateStatus(true);
        renderMonitoredAddresses();
        startPolling();
        
        document.addEventListener('visibilitychange', () => {
            isTabActive = !document.hidden;
            if (isTabActive) fetchData();
        });
    } catch (error) {
        console.error("Init Error:", error);
        updateStatus(false);
    }
}

function updateStatus(online) {
    if (!el.status) return;
    el.status.innerText = online ? '● CONNECTED: LITEFORGE' : '● DISCONNECTED';
    el.status.className = online 
        ? 'px-4 py-1.5 rounded-full text-xs font-bold bg-green-900/20 text-green-400 border border-green-800/50'
        : 'px-4 py-1.5 rounded-full text-xs font-bold bg-red-900/20 text-red-400 border border-red-800/50';
}

async function fetchData() {
    if (!isTabActive) return;

    try {
        const [blockNum, feeData] = await Promise.all([
            provider.getBlockNumber(),
            provider.getFeeData()
        ]);
        
        el.block.innerText = `#${blockNum}`;
        const gasPrice = feeData.gasPrice ? ethers.formatUnits(feeData.gasPrice, 'gwei') : "0.0001";
        el.gas.innerText = `${parseFloat(gasPrice).toFixed(4)} Gwei`;

        // Total Supply
        const contract = new ethers.Contract(CONFIG.contracts.wzkLTC, ERC20_ABI, provider);
        const supply = await contract.totalSupply();
        el.supply.innerText = `${parseFloat(ethers.formatEther(supply)).toLocaleString()} ${CONFIG.symbol}`;

        // Se tiver carteira, logamos o "evento" de consulta no console e atualizamos o toast
        if (monitoredWallet) {
            const balance = await provider.getBalance(monitoredWallet);
            showToast(`Saldo: ${parseFloat(ethers.formatEther(balance)).toFixed(4)} zkLTC`, "info");
        }

        const block = await provider.getBlock(blockNum, true);
        renderTransactions(block.transactions.slice(0, 10));

        el.lastUpdate.innerText = `SYNCED: ${new Date().toLocaleTimeString()}`;
        updateStatus(true);
    } catch (error) {
        console.error("Fetch Error:", error);
        updateStatus(false);
    }
}

function renderMonitoredAddresses() {
    el.addrBody.innerHTML = Object.entries(CONFIG.contracts).map(([key, addr]) => `
        <div class="glass-card p-4 rounded-xl flex justify-between items-center border border-gray-800">
            <div>
                <p class="text-[10px] text-indigo-400 font-bold uppercase">${key}</p>
                <p class="text-xs font-mono text-gray-300">${addr.substring(0, 12)}...${addr.substring(38)}</p>
            </div>
            <button onclick="copyToClipboard('${addr}')" class="text-gray-500 hover:text-white transition-colors">📋</button>
        </div>
    `).join('');
}

function renderTransactions(txs) {
    if (!txs || txs.length === 0) return;
    el.txBody.innerHTML = txs.map(tx => `
        <tr class="hover:bg-indigo-500/5 transition-colors border-b border-gray-800/50">
            <td class="p-4 text-indigo-400 font-bold">
                <a href="${CONFIG.explorerUrl}/tx/${tx.hash}" target="_blank">${tx.hash.substring(0, 14)}...</a>
            </td>
            <td class="p-4">
                <div class="flex flex-col gap-1">
                    <span class="text-gray-500 text-[10px]">FROM: ${tx.from.substring(0, 10)}...</span>
                    <span class="text-gray-400 text-[10px]">TO: ${tx.to ? tx.to.substring(0, 10) : 'CONTRACT'}...</span>
                </div>
            </td>
            <td class="p-4 text-right font-bold text-gray-200">
                ${parseFloat(ethers.formatEther(tx.value)).toFixed(4)}
            </td>
            <td class="p-4 text-center">
                <span class="bg-green-500/10 text-green-500 px-2 py-0.5 rounded text-[10px] font-bold">OK</span>
            </td>
        </tr>
    `).join('');
}

// Global functions para os botões do HTML
window.updateMonitoredWallet = () => {
    const val = el.walletInput.value.trim();
    if (ethers.isAddress(val)) {
        monitoredWallet = val;
        showToast("Monitorando: " + val.substring(0,6) + "...");
        fetchData();
    } else {
        showToast("Endereço Inválido", "error");
    }
};

window.copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    showToast("Copiado para a área de transferência!");
};

function showToast(msg, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `px-6 py-3 rounded-xl shadow-2xl text-xs font-bold tracking-wide animate-bounce ${type === 'error' ? 'bg-red-600' : 'bg-indigo-600'}`;
    toast.innerText = msg;
    el.toast.appendChild(toast);
    setTimeout(() => toast.remove(), 4000);
}

function startPolling() {
    fetchData();
    setInterval(fetchData, CONFIG.refreshInterval);
}

init();
